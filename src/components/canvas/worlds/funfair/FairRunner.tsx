"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { input, jumpNow } from "@/game/input/input";
import { driveFor, pressesFor, type PressKeys } from "@/game/logic/actionInput";
import type { Kart } from "@/game/logic/kart";
import { wheelTurn } from "@/game/logic/bigWheel";
import { carouselAngle, spinNow } from "@/game/logic/fairRides";
import { FAIR_GROUND } from "@/game/logic/fairSite";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { carouselTurn } from "@/game/world/funfair/rides";
import { inUsualLetters } from "../../lib/usualLetters";
import { newCarry } from "../peaks/carry";
import { dampShot, newShot } from "../peaks/shots";
import type { Roller } from "./bubble";
import { fairView, type BallShown } from "./fairView";
import { aboard, carryAtFair, fairShot, isFairGame, rideShot, wheelRiders } from "./play";
import { screenOf } from "./rooms";
import { carryOnRide, fairRideShot, legsOnRide, newLegs } from "./riding";
import { ballHeading, carryInBall, newDrawn, rollTo, watchBall } from "./rolling";
import { cabinAt, turnWheel } from "./turning";

/** Before Milo's own frame, so that everything he rides on is where it belongs by the time he is put on it. */
const BEFORE_MILO = -60;
/** After Milo has been put where he belongs, and before he is drawn. */
const BEFORE_HE_IS_DRAWN = -30;

/**
 * Runs what moves at the fair, each frame before anything of it is drawn.
 * Between games it rolls Milo's ball with the stick, the arrow keys and the
 * buttons, notices when he stands at one of the two rides, and takes him along
 * on it. While one of the six games is on it moves that game on, and turns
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
    /** How his legs go while he is on a ride. */
    legs: newLegs(),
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
      runtime.waitAt = null;
      fairView.riders = [];
      fairView.inBall = false;
      fairView.helter = null;
      useGameStore.setState({ nearFairRide: null });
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
    game.tickFairRide(now, runtime.player);
    game = useGameStore.getState();
    const { fairRide } = game;
    const played = game.activity?.game;
    const race = played?.id === "marbling" ? played.state : null;

    const stand = played && isFairGame(played) ? played : null;

    // --- What goes round, and who goes round with it. ---
    const { wheel } = fairView;
    turnWheel(wheel, stand?.id === "wheeling" ? wheelTurn(stand.state) : null, dt);
    fairView.riders = stand?.id === "wheeling" ? wheelRiders(stand.state, { keys: false, pinOf: (cabin) => cabinAt(wheel.cabinOf(cabin), wheel.turned) }) : [];
    fairView.carousel = fairRide?.id === "carousel" ? carouselAngle(fairRide, now) : carouselTurn(now) - spinNow(game.fairSpin, now);
    const last = fairView.helter;
    if (fairRide?.id === "helter") fairView.helter = last?.ride === fairRide ? last : { ride: fairRide, off: null };
    else if (last && last.off === null) last.off = now;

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

    // --- Milo in his ball with the camera behind it, at a game with the camera on what that is played with, or on a ride with the camera standing by. ---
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
      const { width, height } = inUsualLetters(three.size);
      runtime.carry = carryAtFair(stand, h.carry, screenOf(width, height));
      if (ride) rideShot(ride, width / height, h.target);
      else fairShot(stand, width, height, h.target);
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      // The view is of what is played with, not of Milo, until he rides along.
      runtime.shotKeepsMilo = ride !== null;
    } else if (fairRide) {
      runtime.carry = carryOnRide(fairRide, now, h.carry);
      runtime.shot = dampShot(h.shot, fairRideShot(fairRide.id, three.size.width / three.size.height, h.target), dt, !h.framed);
      // The tower stays whole when he goes behind it: he is round again in a moment.
      runtime.shotKeepsMilo = false;
      legsOnRide(fairRide, now, dt, h.legs);
    } else if (h.framed) {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    runtime.waitAt = fairRide?.from ?? null;
    h.framed = inside || stand !== null || fairRide !== null;
  }, BEFORE_MILO);

  // Milo's legs go as his ball rolls, and as he walks up to a ride and hops on. He is carried, so his controller has just stood him still.
  useFrame(() => {
    const { player } = runtime;
    if (fairView.inBall) {
      const { drawn } = fairView.balls[0];
      player.speed = drawn.pace;
      player.stride = drawn.stride;
    } else if (useGameStore.getState().fairRide) {
      const { legs } = held.current;
      player.speed = legs.speed;
      player.stride = legs.stride;
      player.grounded = legs.grounded;
      player.verticalSpeed = legs.verticalSpeed;
    }
  }, BEFORE_HE_IS_DRAWN);
  return null;
}
