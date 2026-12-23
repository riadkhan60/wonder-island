"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { input } from "@/game/input/input";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import type { Kart } from "@/game/logic/kart";
import { wheelTurn } from "@/game/logic/bigWheel";
import { carouselAngle } from "@/game/logic/fairRides";
import { FAIR_GROUND } from "@/game/logic/fairSite";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import type { Roller } from "./bubble";
import { fairView, type BallShown } from "./fairView";
import { aboard, carryAtFair, fairShot, isFairGame, rideShot, screenOf, wheelRiders } from "./play";
import { ballHeading, carryInBall, newDrawn, rollTo, watchBall } from "./rolling";
import { cabinAt, turnWheel } from "./turning";

/** Before Milo's own frame, so that everything he rides on is where it belongs by the time he is put on it. */
const BEFORE_MILO = -60;
/** After Milo has been put where he belongs, and before he is drawn. */
const BEFORE_HE_IS_DRAWN = -30;

/**
 * Runs what moves at the fair, each frame before anything of it is drawn.
 * Between games it rolls Milo's ball with the stick, the arrow keys and the
 * buttons. While one of the six games is on it moves that game on, and turns
 * each key that has just gone down into a press of the game's own buttons. It
 * tells the drawing where every ball is and who rides the wheel, Milo's
 * controller where he runs in his ball or stands by a game, and the camera what
 * to look at.
 */
export function FairRunner() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether the camera was told where to look last frame; the first frame of a view starts right on it. */
    framed: false,
    heading: 0,
    /** Every ball that has been drawn, and how far each has rolled. */
    balls: new Map<Roller, BallShown>(),
    /** The keys that were down last frame: a press is a key that has just gone down. */
    keys: { left: false, right: false, up: false, down: false, jump: false, turn: false, next: false } as Required<PressKeys>,
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.racing = false;
      fairView.balls.length = 0;
      fairView.riders = [];
      fairView.inBall = false;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = game.phase === "paused" ? 0 : Math.min(rawDelta, 0.1);

    // --- Move on the game that is on, with the presses of its buttons; or roll, between the games. ---
    const on = game.activity;
    const pedals = driveFor(input.keys, input.stick, input.jumpHeld, on?.id);
    const milo = { x: runtime.player.x, z: runtime.player.z };
    const { keys } = h;
    const before = { ...keys };
    keys.left = input.keys.left;
    keys.right = input.keys.right;
    keys.up = input.keys.up;
    keys.down = input.keys.down;
    keys.jump = input.jumpHeld;
    keys.turn = input.keys.cameraLeft;
    keys.next = input.keys.cameraRight;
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
    const race = played?.id === "marbling" ? played.state : null;

    const stand = played && isFairGame(played) ? played : null;

    // --- What goes round, and who goes round with it. ---
    const { wheel } = fairView;
    turnWheel(wheel, stand?.id === "wheeling" ? wheelTurn(stand.state) : null, dt);
    fairView.riders = stand?.id === "wheeling" ? wheelRiders(stand.state, { keys: false, pinOf: (cabin) => cabinAt(wheel.cabinOf(cabin), wheel.turned) }) : [];
    fairView.carousel = carouselAngle(game.fairRide, now);

    // --- Where every ball is drawn: Milo's, out of sight while he plays standing up, and everybody's in the race. ---
    const { balls } = fairView;
    balls.length = 0;
    const put = (who: Roller, ball: Kart) => {
      let shown = h.balls.get(who);
      if (!shown) h.balls.set(who, (shown = { who, drawn: newDrawn() }));
      rollTo(shown.drawn, ball, FAIR_GROUND, dt);
      balls.push(shown);
    };
    const ball = kartNow(game);
    if (ball) put("milo", ball);
    for (const rival of race?.rivals ?? []) put(rival.id, rival.ball);
    fairView.batlings = useProgressStore.getState().progress.funfair.found.length;
    // In the race everybody is in a ball, and at the wheel in a cabin: nobody is left standing about the fair.
    runtime.racing = race !== null || stand?.id === "wheeling";

    // --- Milo in his ball with the camera behind it, or at a game with the camera on what that is played with. ---
    const inside = ball !== null && atTheWheel(game);
    fairView.inBall = inside;
    if (inside) {
      const { drawn } = balls[0];
      carryInBall(drawn, ball, h.carry);
      h.heading = h.framed ? ballHeading(h.heading, ball.yaw, dt) : ball.yaw;
      watchBall(drawn, h.heading, h.target);
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      runtime.shotKeepsMilo = true;
    } else if (stand) {
      const ride = stand.id === "coasting" && stand.state.riding ? aboard(stand.state) : null;
      const { width, height } = three.size;
      runtime.carry = carryAtFair(stand, h.carry, screenOf(width, height));
      if (ride) rideShot(ride, width / height, h.target);
      else fairShot(stand, width, height, h.target);
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      // The view is of what is played with, not of Milo, until he rides along.
      runtime.shotKeepsMilo = ride !== null;
    } else if (h.framed) {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = inside || stand !== null;
  }, BEFORE_MILO);

  // Milo's legs go as his ball rolls. He is carried, so his controller has just stood him still.
  useFrame(() => {
    if (!fairView.inBall) return;
    const { drawn } = fairView.balls[0];
    runtime.player.speed = drawn.pace;
    runtime.player.stride = drawn.stride;
  }, BEFORE_HE_IS_DRAWN);
  return null;
}
