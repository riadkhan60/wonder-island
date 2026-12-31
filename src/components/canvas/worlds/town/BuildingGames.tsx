"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { dampAngle, expDamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { TOWN_BRIDGE, TOWN_DIG, TOWN_ROADS } from "@/game/logic/townSite";
import { gameEvents } from "@/game/state/events";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { spawnBurst } from "../../effects/particleBus";
import { followHeading, kartPlace } from "../canyon/drive";
import { newCarry } from "../peaks/carry";
import type { Place } from "../peaks/rides";
import { dampShot, newShot } from "../peaks/shots";
import { armPose, carryInDigger, diggerShot } from "./digger";
import { atWork, carryAtControls, ditchShot, machineShot, sandInBucket, slewFor, sprayOn, waterReach, workHeading, workSide, type MachineGame } from "./playKit";
import { SANDS } from "./palette";
import { townView } from "./townView";

/** How quickly the digger's tip and lean settle after the ground under its tracks, and its house swings round to what it scoops or tips into, as rates per second. */
const SETTLE = { tilt: 10, slew: 6 } as const;

/** What falls out of the bucket when it is tipped between the games. */
const EARTH = [SANDS.shade, SANDS.light, SANDS.shade] as const;

/** Before Milo's controller and the physics step, so he is carried to where the digger is this very frame. */
const BEFORE_THE_CONTROLLER = -60;

/** The games played standing at a machine's controls. */
const MACHINES: readonly string[] = ["stacking", "weighing", "rolling", "piping"] satisfies readonly MachineGame[];

function isMachine(id: string): id is MachineGame {
  return MACHINES.includes(id);
}

const aimed: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };

/**
 * Runs Builder's Town's games and its driving every frame. Between games it
 * drives the digger with the stick, the arrow keys and the buttons (forward
 * to go, back to brake and back up, left and right to
 * steer). While one of the town's six games is on it moves that game on,
 * and turns each key that has just gone down into a press of the game's
 * own buttons: the digger's Scoop, the crane's levers, a brick more or
 * less, the ramp higher or lower and its barrel let go, the pipe yard's
 * arrows and its turn. Between the games Scoop is the digger's too: one press
 * is one scoop, down, up and tipped out again.
 *
 * It tells Milo's controller where he is: in the digger's cab, a paw on
 * each lever, turned with its house as the arm swings round to the sand or
 * the truck; or standing at a machine's controls. It tells the camera what
 * to look at: the digger from behind and above, or from one side of its arm
 * while that works; a ditch from over the
 * digger while it is measured and bridged; or a machine and everything its
 * round is played with, drawn back to the fountain once the pipes are
 * joined. And every frame it tells the drawing where the digger is, how its
 * arm is posed and whether its bucket is full, and how far the water has
 * run through the pipes.
 */
export function BuildingGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
    /** The way the chase camera looks, turning after the digger's. */
    heading: 0,
    /** Which side of the arm the camera looks from while the digger is at work in Digger Dig: chosen as the work begins and kept until it is over; 0 between whiles. */
    side: 0 as -1 | 0 | 1,
    /** Whether the digger was drawn last frame: one drawn afresh starts tipped just as the ground under it is. */
    drawn: false,
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
    /** The wheel, the pedals and Scoop between the games. */
    hands: { steer: 0, throttle: 0, brake: 0, scoop: false, whistle: false, hop: false },
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      townView.digger.shown = false;
      townView.digger.sand = false;
      townView.spray = false;
    },
    [],
  );

  // A scoop between the games is tipped out where it was taken: a little earth falls.
  useEffect(
    () =>
      gameEvents.on("free-dig", ({ does, x, z }) => {
        if (does === "pour") spawnBurst({ x, y: townView.digger.place.y + 1.5, z, count: 16, colors: EARTH, speed: 0.8, lift: 0.4, gravity: 8, life: 0.7, size: 0.2 });
      }),
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? Math.min(rawDelta, 0.1) : 0;

    // --- Move on the game that is on, with the presses of its buttons; or drive the digger, between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const pedals = driveFor(input.keys, input.stick, jump, on?.id ?? "digging");
    const milo = { x: runtime.player.x, z: runtime.player.z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = jump;
    if (on) {
      if (on.status === "playing" && playing) {
        game.tickActivity(now, { ...pedals, milo });
        for (const press of pressesFor(on.id, keys, before)) game.pressActivity(press);
      }
    } else {
      h.hands.steer = pedals.steer;
      h.hands.throttle = pedals.throttle;
      h.hands.brake = pedals.brake;
      h.hands.scoop = keys.jump && !before.jump;
      game.tickDrive(now, h.hands, milo);
    }
    game = useGameStore.getState();
    const session = game.activity;
    const played = session?.game;

    // --- Where the digger is drawn: where the rules have it, its tip and lean settled smoothly after the ground. It is out of sight while a machine is worked. ---
    const digger = kartNow(game);
    const drawn = townView.digger;
    drawn.shown = digger !== null;
    const dig = played?.id === "digging" ? played.state : null;
    const free = session ? undefined : game.drive?.scoop;
    if (digger) {
      kartPlace(digger, TOWN_ROADS, aimed);
      const { place } = drawn;
      place.x = aimed.x;
      place.y = aimed.y;
      place.z = aimed.z;
      place.yaw = aimed.yaw;
      place.pitch = h.drawn ? expDamp(place.pitch, aimed.pitch, SETTLE.tilt, dt) : aimed.pitch;
      place.roll = h.drawn ? expDamp(place.roll, aimed.roll, SETTLE.tilt, dt) : aimed.roll;
      // In Digger Dig its house swings round to the sand or the truck when one is within reach, and its arm scoops and tips.
      const bucket = dig?.bucket ?? free?.bucket ?? "empty";
      const busy = dig ? Math.max(0, dig.busy - dig.played) : (free?.busy ?? 0);
      const swung = dig ? slewFor(digger, dig.bucket, TOWN_DIG) : (free?.slew ?? 0);
      drawn.slew = h.drawn ? dampAngle(drawn.slew, swung, SETTLE.slew, dt) : swung;
      armPose(bucket, busy, drawn.pose);
      drawn.sand = sandInBucket(bucket, busy);
    } else {
      drawn.sand = false;
    }
    h.drawn = digger !== null;

    // --- The water in the pipe yard runs on, and the fountain plays once it is through. ---
    const pipes = played?.id === "piping" ? played.state : null;
    if (pipes) waterReach(townView.water, pipes.board, dt);
    townView.spray = pipes !== null && sprayOn(townView.water, pipes.board);

    // --- Milo in the cab or at a machine's controls, and what the camera looks at. ---
    const aspect = three.size.width / three.size.height;
    const seated = digger !== null && atTheWheel(game);
    const machine = session && isMachine(session.id) ? session.id : null;
    if (seated) {
      carryInDigger(drawn.place, digger, h.carry, drawn.slew);
      // The camera looks from behind the tracks; but while its arm works, from one side of that, where the bucket shows past the cab.
      const working = dig !== null && atWork(digger, dig.bucket, TOWN_DIG);
      if (!working && !free) h.side = 0;
      else if (h.side === 0) h.side = workSide(dig ? slewFor(digger, dig.bucket, TOWN_DIG) : (free?.slew ?? 0));
      const look = h.side === 0 ? digger.yaw : workHeading(digger.yaw, drawn.slew, h.side);
      h.heading = h.framed ? followHeading(h.heading, look, dt) : look;
      // While a ditch is measured and bridged, the camera rises over the digger to show the whole of it.
      const bridge = played?.id === "bridging" ? played.state : null;
      const ditch = bridge && (bridge.phase === "measure" || bridge.phase === "choose" || bridge.phase === "lay") ? bridge.ditches[bridge.at] : undefined;
      if (ditch) ditchShot(TOWN_BRIDGE, ditch, aspect, h.target);
      else diggerShot(digger, h.heading, TOWN_ROADS, h.target);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      runtime.shotKeepsMilo = ditch === undefined;
    } else if (session && machine) {
      carryAtControls(machine, h.carry);
      machineShot(machine, session.round, aspect, h.target, machine === "piping" && townView.spray);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      // The view is of the machine, not of Milo: nothing melts away round him.
      runtime.shotKeepsMilo = false;
    } else {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = seated || machine !== null;
    townView.heading = h.heading;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
