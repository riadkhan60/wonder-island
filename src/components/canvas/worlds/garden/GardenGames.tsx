"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { talking } from "@/game/audio/director";
import { dampAngle, expDamp } from "@/game/core/math";
import { input, jumpNow } from "@/game/input/input";
import { flightHands, wings } from "@/game/input/wings";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import { GARDEN_AIR } from "@/game/logic/gardenAir";
import { onWings, shimmerNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { inUsualLetters } from "../../lib/usualLetters";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import { carryOnShimmer, shimmerPlace, wingsShot } from "./dragonfly";
import { gardenView } from "./gardenView";
import { carryAtGame, gameShot, isStanding, patchInView } from "./play";

/** Before Milo's controller and the physics step, so he is carried to where Shimmer is this very frame. */
const BEFORE_THE_CONTROLLER = -60;
/** How quickly the camera swings round after Shimmer, and her wings take up their beat, as rates per second. */
const SETTLE = { heading: 2.6, wings: 5 } as const;

/**
 * Runs Dewdrop Garden's games and its flying every frame. Between games it
 * gives Shimmer the child's hands and lets the store move her; while one of
 * the garden's six games is on it moves that game on, and turns each key
 * that has just gone down into a press of the game's own buttons.
 *
 * It tells Milo's controller where he is, on Shimmer's back or standing by
 * what a game is played with, and it tells the camera what to look at.
 */
export function GardenGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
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
      wings.sinkHeld = false;
      gardenView.flying = 0;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? Math.min(rawDelta, 0.1) : 0;

    // --- Move on the game that is on, or Shimmer between the games. ---
    const on = game.activity;
    const jump = jumpNow();
    const hands = flightHands({ keys: input.keys, stick: input.stick, jumpHeld: jump });
    const milo = { x: runtime.player.x, y: runtime.player.y, z: runtime.player.z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = jump;
    if (on) {
      if (on.status === "playing" && playing) {
        // Griff and the band do not begin a row while somebody is being heard to talk.
        game.tickActivity(now, { ...driveFor(input.keys, input.stick, jump, on.id), milo, flight: hands, talking: on.id === "drumming" && talking() });
        for (const press of pressesFor(on.id, keys, before)) game.pressActivity(press);
      }
    } else {
      game.tickShimmer(now, hands, milo);
    }
    game = useGameStore.getState();

    // --- Where Shimmer is drawn, and how fast her wings go. ---
    const shimmer = shimmerNow(game);
    if (shimmer) {
      shimmerPlace(shimmer, now, gardenView.place);
      gardenView.flying = expDamp(gardenView.flying, shimmer.mode === "parked" ? 0 : 1, SETTLE.wings, dt);
    }

    // --- Milo on her back or at a game, and what the camera looks at. ---
    const session = game.activity;
    const flying = shimmer !== null && onWings(game);
    const standing = session && isStanding(session.id) ? session.id : null;
    if (flying) {
      carryOnShimmer(gardenView.place, shimmer, h.carry);
      h.heading = h.framed ? dampAngle(h.heading, shimmer.yaw, SETTLE.heading, dt) : shimmer.yaw;
      wingsShot(shimmer, h.heading, GARDEN_AIR.support, h.target);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      runtime.shotKeepsMilo = true;
    } else if (session && standing) {
      carryAtGame(standing, h.carry);
      const { width, height } = inUsualLetters(three.size);
      gameShot(standing, session.round, width / height, h.target, session.game.id === "planting" ? patchInView(session.game.state) : undefined, height);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      // The view is of what is played with, not of Milo: nothing melts away round him.
      runtime.shotKeepsMilo = false;
    } else {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = flying || standing !== null;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
