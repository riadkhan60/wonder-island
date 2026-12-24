"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { talking } from "@/game/audio/director";
import { clamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { hoverFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { asPlane, PLANE, type Plane } from "@/game/logic/plane";
import { riderNamed, riderPose, type RingRaceState } from "@/game/logic/ringRace";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { AIRFIELD_FRIENDS } from "@/game/world/airfield/layout";
import type { NpcId } from "@/game/world/types";
import { lessMotion } from "../../camera/CameraRig";
import { followHeading } from "../canyon/drive";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { airfieldView, type DrawnPlane } from "./airfieldView";
import type { Pilot } from "./emblems";
import { carryInPlane, clearOfRoofs, closingFlight, easeBearing, flyShot, newBearing, newWhirl, parkedPlace, planePlace, riderPlace, whirl } from "./planeRide";
import { isLow, LOW_SIZE, lowShot } from "./lowShots";
import { isStanding, MiloStands, standFor, standShot, waitFor } from "./standing";
import { SkyShown } from "./waiting";

/** Before Milo's controller and the physics step, so that he is carried to where his plane is this very frame. */
const BEFORE_THE_CONTROLLER = -60;
/** Further than this in one frame nobody flies: she has been put somewhere else. */
const FLIES = 4;

const NOBODY: readonly NpcId[] = [];
const newPlane = (pilot: Pilot): DrawnPlane => ({ pilot, place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, size: 1, spin: newWhirl(), flown: false, airborne: false, rolls: 0, loops: false, floats: false });

/**
 * Runs Skylark Airfield's games and its flying every frame. Between games it
 * flies Milo's plane with the stick, the arrow keys and the buttons, and flies
 * her home when he has jumped out. While one of the six games is on it moves
 * that game on, also behind the card that tells how a round came out, for
 * nothing can stand still in the air. It tells Milo's controller where he sits,
 * the drawing where every plane is, and the camera what to look at.
 */
export function AirfieldGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    closing: newShot(),
    bearing: newBearing(),
    /** What the camera was told to look at last frame, if anything; the first frame of a view starts right on it. */
    framed: null as "flight" | "map" | "stand" | null,
    /** Where Milo stands in a game that he does not fly in. */
    stands: null as MiloStands | null,
    /** Everybody's plane, kept from frame to frame, whether it is to be seen just now or not. */
    drawn: {} as Partial<Record<Pilot, DrawnPlane>>,
    /** When Milo came home from the race whose end is being looked at, by the clock of the scenery. */
    homeAt: null as number | null,
    /** The scenery's clock when the propellers last turned: they stand still while the game is paused. */
    at: 0,
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.racing = false;
      runtime.foundRide = false;
      runtime.waitAt = null;
      runtime.away = NOBODY;
      airfieldView.planes.length = 0;
      airfieldView.racing = airfieldView.aboard = false;
      airfieldView.sky = null;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? clamp(rawDelta, 0, 0.1) : 0;

    // --- Move on the game that is on, with the presses of its buttons; or fly, between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const hands = hoverFor(input.keys, input.stick, jump);
    const { x, y, z } = runtime.player;
    const milo = { x, y, z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = jump;
    if (on) {
      if (playing) {
        game.tickActivity(now, { ...hands, milo, talking: talking() });
        if (on.status === "playing") for (const press of pressesFor(on.id, keys, before)) game.pressActivity(press);
      }
    } else {
      game.tickDrive(now, hands, milo);
    }
    game = useGameStore.getState();
    const played = game.activity?.game;
    const race: RingRaceState | null = played?.id === "zooming" ? played.state : null;
    const low = played && isLow(played) ? played : null;
    const since = clamp(now - h.at, 0, 0.1);
    h.at = now;

    // --- Where the planes are: his, out of sight while a game is played standing up, and his friends'. ---
    const kart = kartNow(game);
    const seated = kart !== null && atTheWheel(game);
    const plane: Plane | null = kart && asPlane(kart);
    let count = 0;
    /** Puts somebody's plane in the list of those to be drawn. */
    const drawnPlane = (pilot: Pilot): DrawnPlane => (airfieldView.planes[count++] = h.drawn[pilot] ??= newPlane(pilot));
    if (plane) {
      const mine = drawnPlane("milo");
      const { place } = mine;
      const put = Math.hypot(plane.x - place.x, plane.z - place.z) > FLIES;
      planePlace(plane, easeBearing(h.bearing, plane, now, dt, put), now, place);
      mine.size = low ? LOW_SIZE : 1;
      mine.flown = seated;
      mine.airborne = plane.airborne;
      mine.rolls = plane.airborne ? 0 : plane.speed;
      mine.loops = plane.loop > 0;
      mine.floats = !plane.airborne && (AIRFIELD_SKY.water?.(plane.x, plane.z) ?? false);
      whirl(mine.spin, plane.speed, seated || (game.drive?.alone !== undefined && !game.activity), since);
    }
    if (played?.id !== "landing") airfieldView.sky = null;
    else (airfieldView.sky ??= new SkyShown()).show(played.state, dt, lessMotion?.matches ?? false);
    const { sky } = airfieldView;
    for (const id of AIRFIELD_FRIENDS) {
      const column = sky ? sky.planes.findIndex(({ pilot }) => pilot === id) : -1;
      // Whoever waits in a cloud is not to be seen at all.
      if (sky && column >= 0 && !sky.planes[column].out) continue;
      const theirs = drawnPlane(id);
      const rider = race ? riderNamed(race, id) : -1;
      if (race) riderPlace(riderPose(race, rider), theirs.place);
      else if (sky && column >= 0) sky.placeOf(column, theirs.place);
      else Object.assign(theirs.place, parkedPlace(id));
      theirs.flown = race !== null || column >= 0;
      theirs.airborne = theirs.flown && !sky?.planes[column].down;
      whirl(theirs.spin, race ? race.riders[rider].speed : PLANE.fly, theirs.airborne, since);
    }
    airfieldView.planes.length = count;
    runtime.away = sky ? sky.planes.map(({ pilot }) => pilot) : NOBODY;
    airfieldView.racing = race !== null;
    airfieldView.aboard = low !== null;
    runtime.racing = race !== null;
    runtime.foundRide = race !== null || low !== null;

    // --- Milo in his seat, and the camera behind him, or high over him as over a map; once a race is over it goes round to where his face is seen. ---
    const ending = race !== null && (race.phase === "finish" || race.phase === "done");
    h.homeAt = ending ? (h.homeAt ?? now) : null;
    const { width, height } = three.size;
    if (plane && seated) runtime.carry = carryInPlane(airfieldView.planes[0].place, plane, h.carry, airfieldView.planes[0].size);
    if (low) {
      runtime.shot = dampShot(h.shot, lowShot(low, width, height, h.target), dt, h.framed !== "map");
      runtime.shotKeepsMilo = false;
      h.framed = "map";
    } else if (plane && seated) {
      const aspect = width / height;
      const follows = h.framed === "flight";
      airfieldView.heading = follows ? followHeading(airfieldView.heading, plane.yaw, dt) : plane.yaw;
      clearOfRoofs(dampShot(h.shot, flyShot(plane, airfieldView.heading, aspect, h.target), dt, !follows), plane);
      runtime.shot = h.homeAt === null ? h.shot : clearOfRoofs(closingFlight(now - h.homeAt, h.shot, plane, airfieldView.heading, aspect, lessMotion?.matches ?? false, h.closing), plane);
      runtime.shotKeepsMilo = true;
      h.framed = "flight";
    } else if (played && isStanding(played)) {
      h.stands ??= new MiloStands();
      h.stands.go(standFor(played), dt);
      runtime.carry = h.stands.carry(h.carry);
      runtime.waitAt = waitFor(played);
      runtime.shot = dampShot(h.shot, standShot(played, width, height, h.target), dt, h.framed !== "stand");
      runtime.shotKeepsMilo = false;
      h.framed = "stand";
    } else if (h.framed) {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      h.framed = null;
    }
    if (h.framed !== "stand" && h.stands) {
      h.stands = null;
      runtime.waitAt = null;
    }
  }, BEFORE_THE_CONTROLLER);

  return null;
}
