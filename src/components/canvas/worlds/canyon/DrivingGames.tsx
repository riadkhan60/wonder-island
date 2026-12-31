"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { expDamp } from "@/game/core/math";
import { input } from "@/game/input/input";
import { driveFor } from "@/game/logic/actionInput";
import { CANYON_GATES, CANYON_JUMP, CANYON_PARK, CANYON_ROADS, CANYON_SKITTLES } from "@/game/logic/canyonDriving";
import { KART, type Kart } from "@/game/logic/kart";
import { padGlance } from "@/game/logic/longJump";
import type { Sum } from "@/game/logic/sums";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { lessMotion } from "../../camera/CameraRig";
import { inUsualLetters } from "../../lib/usualLetters";
import { newCarry } from "../peaks/carry";
import type { Place } from "../peaks/rides";
import { dampShot, newShot } from "../peaks/shots";
import { CHASE_SHOT, PARK_SHOT, SKITTLE_SHOT, bayRowShot, carryInKart, chaseShot, fastShare, followHeading, jumpShot, kartPlace, leanIntoBend, lookAside, pastTheCard, rollWheel, showsBayRow, skittleShot } from "./drive";
import { drivingView, type DrawnKart } from "./drivingView";
import { KART_WHEELS, type Driver } from "./karts";

/** How quickly a kart's tip and lean settle after the ground under it, a rate per second: quick, but smooth over the ripples in the sand. */
const SETTLE = { tilt: 10 } as const;

/** Before Milo's controller and the physics step, so he is carried to where his kart is this very frame. */
const BEFORE_THE_CONTROLLER = -60;

const TURN = Math.PI * 2;

const aimed: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };

/**
 * Where a kart is drawn this frame: where the rules have it, its tip and lean
 * settled smoothly after the ground under it, and its wheels rolled on.
 */
function drawKart(drawn: Map<Driver, DrawnKart>, driver: Driver, kart: Kart, dt: number, calm: boolean): DrawnKart {
  kartPlace(kart, CANYON_ROADS, aimed);
  if (!kart.airborne) leanIntoBend(aimed, kart.steer, fastShare(kart.speed, KART.top, calm));
  let held = drawn.get(driver);
  if (!held) {
    held = { driver, place: { ...aimed }, steer: kart.steer, front: 0, rear: 0, size: driver === "milo" ? 1 : 0, shadow: false };
    drawn.set(driver, held);
  }
  const { place } = held;
  place.x = aimed.x;
  place.y = aimed.y;
  place.z = aimed.z;
  place.yaw = aimed.yaw;
  place.pitch = expDamp(place.pitch, aimed.pitch, SETTLE.tilt, dt);
  place.roll = expDamp(place.roll, aimed.roll, SETTLE.tilt, dt);
  held.steer = kart.steer;
  held.front = rollWheel(held.front, kart.speed, dt, KART_WHEELS.front.radius) % TURN;
  held.rear = rollWheel(held.rear, kart.speed, dt, KART_WHEELS.rear.radius) % TURN;
  return held;
}

/**
 * Runs Turbo Canyon's driving every frame: the game that is on, or Milo's
 * own kart between the games, both driven with the stick, the arrow keys
 * and the buttons (forward to go, back or the jump button to brake and back
 * up, left and right to steer). While Milo is at the wheel it tells his
 * controller he sits in his kart and the camera to chase along behind it
 * (keeping clear of the masts of the number gates while they stand, and
 * watching the Long Jump side-on from across the strip); and every frame it
 * tells the drawing where each kart is, and which way the chase camera looks.
 */
export function DrivingGames() {
  const held = useRef({
    carry: newCarry(),
    target: newShot(),
    shot: newShot(),
    /** Whether the camera chased the kart last frame; the first frame of a chase starts right behind it. */
    framed: false,
    /** Kart Skittles' last question, the size of the screen it was framed for, and the camera there. */
    asked: { sum: null as Sum | null, width: 0, height: 0, shot: newShot() },
    /** The way the chase camera looks, turning after the kart's. */
    heading: 0,
    drawn: new Map<Driver, DrawnKart>(),
  });

  useEffect(
    () => () => {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
      runtime.racing = false;
      drivingView.karts.length = 0;
    },
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const now = runtime.time;
    let game = useGameStore.getState();
    const playing = game.phase === "playing";
    const dt = playing ? Math.min(rawDelta, 0.1) : 0;

    // --- Drive the game that is on, or Milo's own kart. ---
    const pedals = driveFor(input.keys, input.stick, input.jumpHeld);
    const milo = { x: runtime.player.x, z: runtime.player.z };
    const session = game.activity;
    if (session) {
      // A Cup waits, before Zola's first word, until every racer can be drawn on the grid (see `CUP.longestWait`).
      if (session.status === "playing" && playing) game.tickActivity(now, { ...pedals, milo, waiting: !drivingView.fieldShown });
    } else {
      game.tickDrive(now, pedals, milo);
    }
    game = useGameStore.getState();

    // --- Where each kart is drawn: Milo's, then the racers' in the Cup. ---
    const calm = lessMotion?.matches ?? false;
    const karts = drivingView.karts;
    karts.length = 0;
    const mine = kartNow(game);
    if (mine) karts.push(drawKart(h.drawn, "milo", mine, dt, calm));
    const played = game.activity?.game;
    if (played?.id === "laps") for (const rival of played.state.rivals) karts.push(drawKart(h.drawn, rival.id, rival.kart, dt, calm));
    // Everyone is in the race: nobody is left standing about the canyon.
    runtime.racing = played?.id === "laps";

    // --- Milo at the wheel: sitting in his seat, with the camera chasing behind. ---
    const seated = mine !== null && atTheWheel(game);
    if (seated) {
      carryInKart(karts[0].place, mine, h.carry);
      h.heading = h.framed ? followHeading(h.heading, mine.yaw, dt) : mine.yaw;
      // While Kart Skittles asks about the skittles, the camera rises behind them to show every one to count, Milo's kart beyond them.
      const asks = played?.id === "skittles" ? played.state.sum : null;
      const { width, height } = inUsualLetters(three.size);
      const counted = played?.id === "skittles" && asks ? played.state.pins : null;
      // While Park It!'s kart stands still, the camera rises over the apron to show the number on the floor of every bay.
      const overBays = played?.id === "parking" && showsBayRow(played.state);
      h.target.wider = 0;
      // When a pad is asked for at the Long Jump, the camera goes to show it, and comes back.
      const glance = played?.id === "jumps" ? padGlance(played.state) : 0;
      if (played?.id === "jumps") jumpShot(mine, CANYON_JUMP, h.target, played.state.target, glance);
      else if (counted) {
        // Worked out once for each question and shape of screen: the skittles are framed where they were stood up.
        if (h.asked.sum !== asks || h.asked.width !== width || h.asked.height !== height) {
          h.asked = { sum: asks, width, height, shot: skittleShot(counted, CANYON_SKITTLES, width, height, newShot()) };
        }
        Object.assign(h.target, h.asked.shot);
      }
      else if (overBays) bayRowShot(CANYON_PARK, three.size.width / three.size.height, h.target);
      else chaseShot(mine, h.heading, played?.id === "gates" ? CANYON_GATES.world : CANYON_ROADS, h.target, played?.id === "parking" ? PARK_SHOT : played?.id === "skittles" ? SKITTLE_SHOT : CHASE_SHOT, played?.id === "parking" ? 0 : fastShare(mine.speed, KART.top, calm));
      if (played?.id === "skittles" && !counted) lookAside(h.target, pastTheCard(width, height));
      runtime.carry = h.carry;
      runtime.shot = dampShot(h.shot, h.target, dt, !h.framed);
      runtime.shotKeepsMilo = counted === null && !overBays && glance === 0;
    } else {
      runtime.carry = null;
      runtime.shot = null;
      runtime.shotKeepsMilo = true;
    }
    h.framed = seated;
    drivingView.heading = h.heading;
  }, BEFORE_THE_CONTROLLER);

  return null;
}
