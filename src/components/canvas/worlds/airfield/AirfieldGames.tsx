"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { talking } from "@/game/audio/director";
import { clamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { hoverFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { asPlane, type Plane } from "@/game/logic/plane";
import { riderNamed, riderPose, type RingRaceState } from "@/game/logic/ringRace";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { AIRFIELD_FRIENDS } from "@/game/world/airfield/layout";
import { lessMotion } from "../../camera/CameraRig";
import { followHeading } from "../canyon/drive";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { airfieldView, type DrawnPlane } from "./airfieldView";
import type { Pilot } from "./emblems";
import { carryInPlane, clearOfRoofs, closingFlight, easeBearing, flyShot, newBearing, newWhirl, parkedPlace, planePlace, riderPlace, whirl } from "./planeRide";

/** Before Milo's controller and the physics step, so that he is carried to where his plane is this very frame. */
const BEFORE_THE_CONTROLLER = -60;
/** Further than this in one frame nobody flies: she has been put somewhere else. */
const FLIES = 4;

/** The plane kept for the `index`th place in the list of those to be drawn. */
function drawnPlane(index: number, pilot: Pilot): DrawnPlane {
  const drawn = (airfieldView.planes[index] ??= { pilot, place: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, spin: newWhirl(), flown: false, airborne: false, rolls: 0, loops: false, floats: false });
  drawn.pilot = pilot;
  return drawn;
}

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
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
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
      airfieldView.planes.length = 0;
      airfieldView.racing = false;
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
    const since = clamp(now - h.at, 0, 0.1);
    h.at = now;

    // --- Where the planes are: his, out of sight while a game is played standing up, and his friends'. ---
    const kart = kartNow(game);
    const seated = kart !== null && atTheWheel(game);
    const plane: Plane | null = kart && asPlane(kart);
    let count = 0;
    if (plane) {
      const mine = drawnPlane(count++, "milo");
      const { place } = mine;
      const put = Math.hypot(plane.x - place.x, plane.z - place.z) > FLIES;
      planePlace(plane, easeBearing(h.bearing, plane, now, dt, put), now, place);
      mine.flown = seated;
      mine.airborne = plane.airborne;
      mine.rolls = plane.airborne ? 0 : plane.speed;
      mine.loops = plane.loop > 0;
      mine.floats = !plane.airborne && (AIRFIELD_SKY.water?.(plane.x, plane.z) ?? false);
      whirl(mine.spin, plane.speed, seated || (game.drive?.alone !== undefined && !game.activity), since);
    }
    for (const id of AIRFIELD_FRIENDS) {
      const theirs = drawnPlane(count++, id);
      const rider = race ? riderNamed(race, id) : -1;
      if (race) riderPlace(riderPose(race, rider), theirs.place);
      else Object.assign(theirs.place, parkedPlace(id));
      theirs.flown = theirs.airborne = race !== null;
      whirl(theirs.spin, race ? race.riders[rider].speed : 0, race !== null, since);
    }
    airfieldView.planes.length = count;
    airfieldView.racing = race !== null;
    runtime.racing = runtime.foundRide = race !== null;

    // --- Milo in his seat, and the camera behind him; once a race is over it goes round to where his face is seen. ---
    const ending = race !== null && (race.phase === "finish" || race.phase === "done");
    h.homeAt = ending ? (h.homeAt ?? now) : null;
    if (plane && seated) {
      const aspect = three.size.width / three.size.height;
      runtime.carry = carryInPlane(airfieldView.planes[0].place, plane, h.carry);
      airfieldView.heading = h.framed ? followHeading(airfieldView.heading, plane.yaw, dt) : plane.yaw;
      clearOfRoofs(dampShot(h.shot, flyShot(plane, airfieldView.heading, aspect, h.target), dt, !h.framed), plane);
      runtime.shot = h.homeAt === null ? h.shot : clearOfRoofs(closingFlight(now - h.homeAt, h.shot, plane, airfieldView.heading, aspect, lessMotion?.matches ?? false, h.closing), plane);
      runtime.shotKeepsMilo = true;
    } else if (h.framed) {
      runtime.carry = null;
      runtime.shot = null;
    }
    h.framed = seated;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
