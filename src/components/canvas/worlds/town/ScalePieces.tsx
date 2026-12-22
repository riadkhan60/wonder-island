"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import { gameEvents } from "@/game/state/events";
import { runtime } from "@/game/state/runtime";
import { SCALE } from "@/game/world/town/layout";
import { spawnBurst } from "../../effects/particleBus";
import { propMaterial } from "../../lib/materials";
import { CONFETTI, GOLD, gameOn } from "../canyon/inPlay";
import { popScale } from "../canyon/playKit";
import { buildPanBlocks, buildPanBricks, buildPanTruck, buildSack, buildScaleBeam, buildScalePan, buildTruckBricks } from "./pieces";
import { beamTilt, panPin, shapesOf } from "./playKit";
import { SCALE_FRAME } from "./works";

/** How long Mabel's load takes to pop up on her pan when it comes. */
const LOAD_POP = 0.4;

const pin = { x: 0, y: 0 };

/**
 * The weighbridge's beam, its two pans and the little truck on the right
 * one, which hang there level whether a game is on or not. While Weighbridge
 * is on, Mabel's load stands on the left pan (bricks to count, a sack, or
 * big blocks) and the bricks loaded so far lie in the truck; the beam swings
 * down on the heavier side, a little for one brick and more for more, and
 * comes level when the two sides weigh the same.
 */
export function ScalePieces() {
  const kit = useMemo(() => ({ beam: buildScaleBeam(), pan: buildScalePan(), truck: buildPanTruck(), sack: buildSack() }), []);
  const bricks = useMemo(() => shapesOf(buildPanBricks), []);
  const blocks = useMemo(() => shapesOf(buildPanBlocks), []);
  const loaded = useMemo(() => shapesOf(buildTruckBricks), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(kit)) geometry.dispose();
      bricks.dispose();
      blocks.dispose();
      loaded.dispose();
    },
    [kit, bricks, blocks, loaded],
  );

  const beam = useRef<THREE.Mesh>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const load = useRef<THREE.Mesh>(null);
  const cargo = useRef<THREE.Mesh>(null);
  const held = useRef({
    /** How far the beam is tipped, and how far it was when the weights last changed. */
    tilt: 0,
    from: 0,
    since: -1,
    /** When the load on Mabel's pan came. */
    came: -10,
  });

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "weighing") return;
        const { event } = activity;
        if (event.type === "ask") held.current.came = runtime.time;
        // Gold over the beam as it comes level, and confetti when the last load is balanced.
        if (event.type === "balanced") spawnBurst({ x: SCALE.x, y: SCALE.y + SCALE_FRAME.pivot + 0.6, z: SCALE.z, count: 14, colors: GOLD, speed: 2.6, lift: 2.2, gravity: 5, life: 0.9, size: 0.2 });
        if (event.type === "finish") spawnBurst({ x: SCALE.x, y: SCALE.y + SCALE_FRAME.pivot + 1, z: SCALE.z, count: 26, colors: CONFETTI, speed: 4, lift: 3, gravity: 6, life: 1.3, size: 0.24 });
      }),
    [],
  );

  useFrame(() => {
    const h = held.current;
    const game = gameOn("weighing");
    if (game) {
      // The beam swings from wherever it was each time the weights change.
      if (h.since !== game.since) {
        h.since = game.since;
        h.from = h.tilt;
      }
      h.tilt = beamTilt(game.weight, game.bricks, game.played - game.since, h.from);
    } else {
      h.tilt = 0;
      h.from = 0;
      h.since = -1;
      h.came = -10;
    }

    if (beam.current) beam.current.rotation.z = h.tilt;
    // Each pan hangs from its own end of the beam and stays upright.
    if (left.current) {
      panPin(-1, h.tilt, pin);
      left.current.position.set(pin.x, pin.y, 0);
    }
    if (right.current) {
      panPin(1, h.tilt, pin);
      right.current.position.set(pin.x, pin.y, 0);
    }

    if (load.current) {
      load.current.visible = game !== null;
      if (game) {
        load.current.geometry = game.show === "sack" ? kit.sack : game.show === "blocks" ? blocks.of(game.count) : bricks.of(game.count);
        // It grows from the middle of the pan's plate, which is `hang` under the pin.
        const size = Math.max(0.001, popScale(runtime.time - h.came, LOAD_POP));
        load.current.scale.setScalar(size);
        load.current.position.y = -SCALE_FRAME.hang * (1 - size);
      }
    }
    if (cargo.current) {
      cargo.current.visible = game !== null && game.bricks > 0;
      if (game && game.bricks > 0) cargo.current.geometry = loaded.of(game.bricks);
    }
  });

  return (
    <group position={[SCALE.x, SCALE.y, SCALE.z]} rotation={[0, SCALE.yaw, 0]}>
      <mesh name="the scale's beam" ref={beam} geometry={kit.beam} material={propMaterial} position={[0, SCALE_FRAME.pivot, 0]} castShadow />
      <group ref={left} position={[-SCALE_FRAME.beamHalf, SCALE_FRAME.pivot, 0]}>
        <mesh name="Mabel's pan" geometry={kit.pan} material={propMaterial} castShadow receiveShadow />
        <mesh name="Mabel's load" ref={load} material={propMaterial} visible={false} castShadow />
      </group>
      <group ref={right} position={[SCALE_FRAME.beamHalf, SCALE_FRAME.pivot, 0]}>
        <mesh name="the truck's pan" geometry={kit.pan} material={propMaterial} castShadow receiveShadow />
        <mesh name="the little truck" geometry={kit.truck} material={propMaterial} castShadow />
        <mesh name="the bricks in the little truck" ref={cargo} material={propMaterial} visible={false} />
      </group>
    </group>
  );
}
