"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { clamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { BUILDINGS, supportHeight } from "@/game/world/harbour/layout";
import { inUsualLetters } from "../../lib/usualLetters";
import { CHASE_SHOT, chaseShot, followHeading } from "../canyon/drive";
import { carryInCabin, newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { boatPlace, carryInBoat } from "./boats";
import { harbourView } from "./harbourView";
import { BEACON } from "./landmarks";
import { isQuayGame, miloAt, quayShot } from "./quayKit";

/** Before Milo's controller and the physics step, so he is carried to where the boat is this very frame. */
const BEFORE_THE_CONTROLLER = -60;

/** Behind the boat and a little above it; and from higher up while Sylvie's chart lies on the water, to see its squares. */
const BOAT_SHOT = { ...CHASE_SHOT, back: 6.6, up: 3.1, ahead: 4.5, lookUp: 0.6, clear: 1.5 } as const;
const CHART_SHOT = { ...BOAT_SHOT, back: 9.5, up: 7.2, ahead: 5.5, lookUp: 0 } as const;

/** What the camera keeps clear of: the ground, the decks and the buildings. */
const SHORE = { ground: supportHeight, obstacles: [...BUILDINGS, BEACON].map((b) => ({ x: b.x, z: b.z, reach: b.radius })) };

/**
 * Runs Puffin Harbour's games and its sailing every frame. Between games it
 * sails Milo's boat with the stick, the arrow keys and the buttons. While one
 * of the six games is on it moves that game on, and turns each key that has
 * just gone down into a press of the game's own buttons. It tells Milo's
 * controller where he is, at the wheel or beside what he plays with, and the
 * camera what to look at.
 */
export function HarbourGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
    heading: 0,
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false } as PressKeys,
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      harbourView.shown = false;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? clamp(rawDelta, 0, 0.1) : 0;

    // --- Move on the game that is on, with the presses of its buttons; or sail, between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const pedals = driveFor(input.keys, input.stick, jump, on?.id);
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
      game.tickDrive(now, pedals, milo);
    }
    game = useGameStore.getState();
    const played = game.activity?.game;

    // --- Where the boat is drawn. It is out of sight while a game is played on the quay. ---
    const boat = kartNow(game);
    harbourView.shown = boat !== null;
    if (boat) {
      boatPlace(boat, now, harbourView.place);
      harbourView.speed = boat.speed;
    }

    // --- Milo at the wheel or on the quay, and what the camera looks at. ---
    const quay = played && isQuayGame(played) ? played : null;
    const seated = boat !== null && atTheWheel(game);
    if (seated) {
      carryInBoat(harbourView.place, boat, h.carry);
      h.heading = h.framed ? followHeading(h.heading, boat.yaw, dt) : boat.yaw;
      chaseShot({ x: boat.x, y: 0, z: boat.z }, h.heading, SHORE, h.target, played?.id === "charting" ? CHART_SHOT : BOAT_SHOT);
    } else if (quay) {
      const spot = miloAt(quay);
      carryInCabin({ x: spot.x, y: spot.y, z: spot.z, facing: spot.yaw }, h.carry);
      const { width, height } = inUsualLetters(three.size);
      quayShot(quay, width, height, h.target);
    }
    const framed = seated || quay !== null;
    runtime.carry = framed ? h.carry : null;
    runtime.shot = framed ? dampShot(h.shot, h.target, dt, !h.framed) : null;
    // On the quay the view is of what is played with, not of Milo: nothing melts away round him.
    runtime.shotKeepsMilo = quay === null;
    h.framed = framed;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
