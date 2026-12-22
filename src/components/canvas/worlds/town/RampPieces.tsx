"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { ROLLING, rollDistance, rollGlow, startRoll } from "@/game/logic/rampRoll";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { RAMP } from "@/game/world/town/layout";
import { RAMP_RUN } from "@/game/world/town/sites";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { beside } from "../../lib/solids";
import { CONFETTI, GOLD, frameStep, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { popScale } from "../canyon/playKit";
import { BARREL, buildBarrel, buildCart, buildNotchGauge, buildRampBoard, buildRollMarks, rampTilt } from "./pieces";
import { barrelPose, marksReader, notchesShown, shapesOf, type BarrelPose } from "./playKit";
import { RAMP_FRAME } from "./works";

/** The barrel waiting at the top of the ramp on its lowest notch, as it does between games. */
const AT_REST = startRoll(1, 0, 0);

/** How quickly the ramp's top end is lifted from one notch to the next: most of the way in a quarter of a second. */
const LIFT = 12;

/** How long the cart takes to pop up where it is put. */
const CART_POP = 0.4;

/** The foot of the ramp, in the ramp's own frame. */
const FOOT_AT = RAMP_RUN.foot / 2;

/** The halo round the notch to move the ramp to, or round the barrel once the ramp is right: how big it is. */
const HALO_SIZE = 1.5;

const pose: BarrelPose = { y: 0, z: 0, spin: 0 };

/** Where the run's numbers are read from, worked out afresh when the round or the screen's shape changes. */
const reader: [x: number, z: number] = [0, 0];

/**
 * The barrel ramp's board, its gauge and its barrel, which wait there on the
 * lowest notch whether a game is on or not (its posts and pegs are among the
 * town's landmarks). The gauge numbers the notches the round being played
 * has, and all of them between games. While Ramp Roll is on the board's top
 * end rests on the notch it is set to; the barrel rolls down it, along the
 * run and back; the cart stands where the barrel is to stop; the run is
 * marked with each notch's stop line while the round has marks, its numbers
 * painted to stand upright in the game's view on this screen; and the notch
 * to move to, or the barrel once the ramp is right, is haloed while the way
 * is lit up to help.
 */
export function RampPieces() {
  const kit = useMemo(() => ({ board: buildRampBoard(), barrel: buildBarrel(), cart: buildCart() }), []);
  const gauges = useMemo(() => shapesOf((notches: number) => buildNotchGauge(notches)), []);
  const marks = useMemo(() => shapesOf((notches: number, x: number, z: number) => buildRollMarks(notches, [x, z])), []);
  const halo = useMemo(() => newHaloMaterial(), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(kit)) geometry.dispose();
      gauges.dispose();
      marks.dispose();
      halo.dispose();
    },
    [kit, gauges, marks, halo],
  );

  const board = useRef<THREE.Mesh>(null);
  const barrel = useRef<THREE.Mesh>(null);
  const cart = useRef<THREE.Mesh>(null);
  const lines = useRef<THREE.Mesh>(null);
  const gauge = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Sprite>(null);
  const held = useRef({ tilt: rampTilt(AT_REST.notch), came: -10, round: 0, aspect: 0, numbered: 0 });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "rolling") return;
        const { event } = activity;
        if (event.type === "ask") held.current.came = runtime.time;
        if (event.type !== "hit" && event.type !== "finish") return;
        const game = gameOn("rolling");
        if (!game) return;
        // Gold from the cart as the barrel rolls into it, and confetti over it when the last one is in.
        const at = beside(RAMP, 0, FOOT_AT + rollDistance(game.target));
        if (event.type === "hit") spawnBurst({ x: at.x, y: RAMP.y + 0.7, z: at.z, count: 14, colors: GOLD, speed: 2.6, lift: 2.2, gravity: 5, life: 0.9, size: 0.2 });
        else spawnBurst({ x: at.x, y: RAMP.y + 1.2, z: at.z, count: 26, colors: CONFETTI, speed: 4, lift: 3, gravity: 6, life: 1.3, size: 0.24 });
      }),
    [],
  );

  useFrame((three, rawDelta) => {
    const h = held.current;
    const game = gameOn("rolling");
    const state = game ?? AT_REST;
    h.tilt = expDamp(h.tilt, rampTilt(state.notch), LIFT, frameStep(rawDelta));
    if (board.current) board.current.rotation.x = h.tilt;

    // The post's numbers: only the notches this round's ramp can be set on, so nothing up there says it could go higher.
    const numbered = notchesShown(game);
    if (gauge.current && h.numbered !== numbered) {
      h.numbered = numbered;
      gauge.current.geometry = gauges.of(numbered);
    }

    barrelPose(state, h.tilt, pose);
    if (barrel.current) {
      barrel.current.position.set(0, pose.y, pose.z);
      barrel.current.rotation.x = pose.spin;
    }

    if (cart.current) {
      cart.current.visible = game !== null;
      if (game) {
        cart.current.position.z = FOOT_AT + rollDistance(game.target);
        cart.current.scale.setScalar(Math.max(0.001, popScale(runtime.time - h.came, CART_POP)));
      }
    }
    const marked = game !== null && ROLLING.rounds[game.round - 1].marks;
    if (lines.current) {
      lines.current.visible = marked;
      const aspect = three.size.width / three.size.height;
      if (game && marked && (h.round !== game.round || h.aspect !== aspect)) {
        // One set of marks at a time: the last screen's are let go of before this one's are painted.
        h.round = game.round;
        h.aspect = aspect;
        marks.dispose();
        marksReader(game.round, aspect, reader);
        lines.current.geometry = marks.of(ROLLING.rounds[game.round - 1].notches, reader[0], reader[1]);
      }
    }
    if (!game) {
      h.came = -10;
      h.round = 0;
    }

    // The help: the next notch on the way to the right one, or the barrel when the ramp is right.
    const press = game ? rollGlow(game) : null;
    if (glow.current) {
      glow.current.visible = press !== null;
      if (game && press) {
        const { bright, size } = haloPulse(runtime.time);
        glow.current.material.opacity = bright;
        if (press === "go") {
          const at = beside(RAMP, 0, pose.z);
          glow.current.position.set(at.x, RAMP.y + pose.y, at.z);
        } else {
          const next = game.notch + (press === "up" ? 1 : -1);
          const at = beside(RAMP, 0, -FOOT_AT);
          glow.current.position.set(at.x, RAMP.y + RAMP_FRAME.notches[next - 1], at.z);
        }
        glow.current.scale.set(HALO_SIZE * size, HALO_SIZE * size, 1);
      }
    }
  });

  return (
    <>
      <group position={[RAMP.x, RAMP.y, RAMP.z]} rotation={[0, RAMP.yaw, 0]}>
        <mesh name="the ramp's board" ref={board} geometry={kit.board} material={propMaterial} position={[0, 0, FOOT_AT]} rotation={[rampTilt(AT_REST.notch), 0, 0]} castShadow receiveShadow />
        <mesh name="the ramp's gauge" ref={gauge} material={propMaterial} />
        <mesh name="the barrel" ref={barrel} geometry={kit.barrel} material={propMaterial} position={[0, BARREL.radius, -FOOT_AT]} castShadow />
        <mesh name="the cart" ref={cart} geometry={kit.cart} material={propMaterial} visible={false} castShadow receiveShadow />
        <mesh name="the run's stop lines" ref={lines} material={propMaterial} position={[0, 0, FOOT_AT]} visible={false} />
      </group>
      <sprite ref={glow} material={halo} visible={false} renderOrder={2} />
    </>
  );
}
