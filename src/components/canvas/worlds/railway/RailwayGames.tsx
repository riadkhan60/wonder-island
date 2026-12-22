"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { dampAngle, expDamp } from "@/game/core/math";
import { input } from "@/game/input/input";
import { driveFor, leversFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { activityEngine, DROP_OFF } from "@/game/logic/activities";
import { rivalAlong } from "@/game/logic/loopRace";
import { onTurntable } from "@/game/logic/railEngine";
import { RAILWAY_GROUND, RAILWAY_LINES } from "@/game/logic/railwaySite";
import { handsAt } from "@/game/logic/stationClock";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { OUTER_LOOP } from "@/game/world/railway/tracks";
import { carryInCabin, newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { isStandingGame, lineShot, newTrains, parcelSpot, platformWants, standingShot, stepTrains, STOPS, trainPast, trainSpot } from "./playKit";
import { spotOn } from "./rails";
import { railView, type DrawnEngine } from "./railView";
import { carryInCab, ENGINE_SHOT, ENGINE_SIZE, engineShot } from "./train";

/** Before Milo's controller and the physics step, so he is carried to where the engine is this very frame. */
const BEFORE_THE_CONTROLLER = -60;

/** Puts an engine somewhere on the rails, its wheels turning as fast as it goes. */
function run(engine: DrawnEngine, place: { x: number; z: number; yaw: number }, speed: number, dt: number, puffing = false): void {
  engine.shown = true;
  engine.x = place.x;
  engine.z = place.z;
  engine.yaw = place.yaw;
  engine.speed = speed;
  engine.turned += (speed * dt) / ENGINE_SIZE.wheel;
  engine.puffing = puffing;
}

/**
 * Runs Whistle Junction's games and its driving every frame. Between games
 * the engine is driven with the stick, the arrow keys and the buttons:
 * forward to go, back to brake and then back up, left and right for the
 * points, and the jump button for the whistle. While one of the railway's
 * six games is on it moves that game on, with the same levers from the cab or
 * with each key that has just gone down as a press of the game's own buttons.
 *
 * It tells Milo's controller where he is (at the levers of his engine, or
 * standing beside the line), tells the camera what to look at, and tells the
 * drawing where every engine and train is.
 */
export function RailwayGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    framed: "" as string,
    heading: 0,
    lead: 0,
    wobble: 0,
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      for (const engine of Object.values(railView.engines)) engine.shown = false;
      railView.trains = newTrains();
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? Math.min(rawDelta, 0.1) : 0;

    // --- Move on the game that is on, or drive the engine between the games. ---
    const on = game.activity;
    const levers = leversFor(input.keys, input.stick, input.jumpHeld);
    const milo = { x: runtime.player.x, z: runtime.player.z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = input.jumpHeld;
    if (on) {
      if (on.status === "playing" && playing) {
        const hands = activityEngine(on.game) ? levers : driveFor(input.keys, input.stick, input.jumpHeld, on.id);
        game.tickActivity(now, { ...hands, milo });
        for (const press of pressesFor(on.id, keys, before)) game.pressActivity(press);
      }
    } else {
      game.tickDrive(now, levers, milo);
    }
    game = useGameStore.getState();
    const session = game.activity;
    const played = session?.game;
    const { milo: green, marigold, bluebell } = railView.engines;
    const standing = session && isStandingGame(session.id) ? session.id : null;

    // --- Milo's engine, wherever the rules have it. It is out of the way while a game is played standing by the line. ---
    const kart = kartNow(game);
    const engine = played ? activityEngine(played) : (game.drive?.engine ?? null);
    green.shown = false;
    if (kart && !standing) {
      const burst = played?.id === "steaming" && played.state.burst > played.state.played;
      run(green, kart, kart.speed, dt, burst);
      // Too fast into a bend: it rocks from side to side until it has slowed down.
      h.wobble = expDamp(h.wobble, engine?.wobbling ? 1 : 0, engine?.wobbling ? 14 : 4, dt);
      green.sway = Math.sin(now * 13) * 0.07 * h.wobble;
      if (engine && onTurntable(engine, RAILWAY_LINES)) railView.table = kart.yaw;
    }

    // --- The cousins' engines: racing on the line outside, or pulling whatever train a game has. ---
    marigold.shown = false;
    bluebell.shown = false;
    if (played?.id === "steaming") {
      for (const rival of played.state.rivals) run(railView.engines[rival.id], spotOn(OUTER_LOOP, rivalAlong(rival)), rival.speed, dt);
    }
    if (played?.id === "routing") run(bluebell, parcelSpot(played.state), played.state.phase === "run" ? 9 : 0, dt);
    const wants = platformWants(played);
    if (wants && (played?.id === "coupling" || played?.id === "chiming")) {
      const { trains } = railView;
      stepTrains(trains, wants.here, wants.coaches, wants.trucks, dt, wants.waiting);
      for (const [train, leaving] of [[trains.here, false], [trains.going, true]] as const) {
        if (!train) continue;
        const { past, speed } = trainPast(train, leaving);
        run(railView.engines[train.id], trainSpot(STOPS[played.id], past), speed, dt, leaving && train.time < 3);
      }
    } else if (railView.trains.count > 0) {
      railView.trains = newTrains();
    }
    if (played?.id === "chiming") railView.clock = handsAt(played.state);

    // --- Milo at the levers or beside the line, and what the camera looks at. ---
    const aspect = three.size.width / three.size.height;
    const seated = kart !== null && atTheWheel(game);
    const view = seated ? (played?.id === "stopping" ? "line" : "cab") : (standing ?? "");
    const fresh = h.framed === "" || h.framed !== view;
    if (seated) {
      carryInCab(green, h.carry);
      h.heading = fresh ? kart.yaw : dampAngle(h.heading, kart.yaw, ENGINE_SHOT.turn, dt);
      if (view === "line") {
        h.lead = expDamp(h.lead, Math.max(-1, Math.min(1, kart.speed / 5)) * 3.5, 1.6, dt);
        lineShot(kart.x, h.lead, aspect, h.target);
      } else {
        engineShot(kart, h.heading, RAILWAY_GROUND, h.target);
      }
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, fresh);
      runtime.shotKeepsMilo = view === "cab";
    } else if (played && standing) {
      const spot = DROP_OFF[standing]!;
      carryInCabin({ x: spot.x, y: RAILWAY_GROUND.support(spot.x, spot.z), z: spot.z, facing: spot.yaw }, h.carry);
      standingShot(played, railView.trains, aspect, h.target);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, fresh);
      runtime.shotKeepsMilo = false;
    } else {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = view;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
