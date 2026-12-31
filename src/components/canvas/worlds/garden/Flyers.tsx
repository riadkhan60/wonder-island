"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { lapsGuide, nextRing, rivalPose, ringsOf } from "@/game/logic/pondLaps";
import { gameEvents } from "@/game/state/events";
import { shimmerNow, useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { spawnBurst } from "../../effects/particleBus";
import { sceneryMaterial } from "../../lib/materials";
import { NOT_IN_WATER } from "../../upgrades/mirrored/things";
import { CONFETTI, gameOn, GOLD } from "../canyon/inPlay";
import type { Place } from "../peaks/rides";
import { buildDragonflyBody, buildSaddle, buildWing, HINGES, wingLift } from "./dragonfly";
import { gardenView } from "./gardenView";
import { FLYERS, RINGS } from "./palette";
import { buildRing, buildWayArrow } from "./pieces";

/** Shimmer first, then the others. */
const MOST = 4;
const WINGS = HINGES.length * 2;
const RING_COUNT = 8;
/** The others are a little smaller than Shimmer. */
const LESS = 0.8;

const body = new THREE.Object3D();
body.rotation.order = "YXZ";
const wing = new THREE.Object3D();
wing.rotation.order = "YZX";
const matrix = new THREE.Matrix4();
const tint = new THREE.Color();
const rest = new THREE.Color(RINGS.rest);
const next = new THREE.Color(RINGS.next);
const lit = new THREE.Color(RINGS.lit);

/**
 * The dragonflies: Shimmer wherever she is in the garden, and Glint, Twizzle
 * and Sunbeam while Pond Laps is on, each with four beating wings; and what
 * that game is flown through: the rings over the pond, the next one bright,
 * and the arrow that shows the way on when she is far from them.
 */
export function Flyers() {
  const kit = useMemo(() => ({ body: buildDragonflyBody(), saddle: buildSaddle(), wing: buildWing(), ring: buildRing(), arrow: buildWayArrow() }), []);
  useEffect(() => () => Object.values(kit).forEach((geometry) => geometry.dispose()), [kit]);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const flaps = useRef<THREE.InstancedMesh>(null);
  const saddle = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const arrow = useRef<THREE.InstancedMesh>(null);

  useEffect(
    () =>
      gameEvents.on("activity-event", (activity) => {
        if (activity.game !== "skimming") return;
        const { event } = activity;
        const { x, y, z } = gardenView.place;
        if (event.type === "ring") spawnBurst({ x, y: y + 0.4, z, count: 14, colors: GOLD, speed: 3.4, lift: 1.4, gravity: 3, life: 0.9, size: 0.22 });
        if (event.type === "finish") spawnBurst({ x, y: y + 1.2, z, count: 30, colors: CONFETTI, speed: 4.4, lift: 3, gravity: 5, life: 1.5, size: 0.26 });
      }),
    [],
  );

  useFrame(() => {
    const [b, f, s, r, a] = [bodies.current, flaps.current, saddle.current, rings.current, arrow.current];
    if (!b || !f || !s || !r || !a) return;
    const now = runtime.time;
    const shimmer = shimmerNow(useGameStore.getState());
    const laps = gameOn("skimming");

    let count = 0;
    const draw = (place: Pick<Place, "x" | "y" | "z" | "yaw"> & Partial<Place>, color: string, flying: number, scale: number, beat: number) => {
      body.position.set(place.x, place.y, place.z);
      body.rotation.set(place.pitch ?? 0, place.yaw, place.roll ?? 0);
      body.scale.setScalar(scale);
      body.updateMatrix();
      tint.set(color);
      b.setMatrixAt(count, body.matrix);
      b.setColorAt(count, tint);
      for (let pair = 0; pair < HINGES.length; pair++) {
        const [hx, hy, hz] = HINGES[pair];
        const lift = wingLift(beat, pair, flying);
        for (const side of [0, 1]) {
          // The wing on the other side is the same one turned half round, so both beat up together.
          const out = side === 0 ? 1 : -1;
          wing.position.set(out * hx, hy, hz);
          wing.rotation.set(0, (side === 0 ? 0 : Math.PI) + out * (pair === 0 ? -0.22 : 0.26), lift);
          wing.updateMatrix();
          const at = count * WINGS + pair * 2 + side;
          f.setMatrixAt(at, matrix.multiplyMatrices(body.matrix, wing.matrix));
          f.setColorAt(at, tint);
        }
      }
      count += 1;
    };
    if (shimmer) {
      draw(gardenView.place, FLYERS.shimmer, gardenView.flying, 1, now);
      s.setMatrixAt(0, body.matrix);
    }
    if (laps) laps.rivals.forEach((rival, i) => draw({ ...rivalPose(laps, i) }, FLYERS[rival.id], 1, LESS, now + i * 0.37));
    b.count = count;
    f.count = count * WINGS;
    s.count = shimmer ? 1 : 0;

    // The rings, across the way they are flown through: the next one bright, and brighter still once it is lit to help.
    r.count = laps ? RING_COUNT : 0;
    a.count = 0;
    if (laps) {
      const to = nextRing(laps);
      ringsOf(laps.round).forEach((ring, i) => {
        const isNext = ring === to;
        const helped = isNext && laps.lit > 0;
        body.position.set(ring.x, ring.y, ring.z);
        body.rotation.set(0, Math.atan2(ring.dirX, ring.dirZ), 0);
        body.scale.setScalar(isNext ? 1 + Math.sin(now * (helped ? 6 : 3)) * (helped ? 0.05 : 0.02) : 1);
        body.updateMatrix();
        r.setMatrixAt(i, body.matrix);
        r.setColorAt(i, helped ? lit : isNext ? next : rest);
      });
      if (laps.astray || laps.lit > 0) {
        // The arrow floats between Shimmer and the way on, pointing there.
        const guide = lapsGuide(laps);
        const from = laps.flyer;
        const far = Math.hypot(guide.x - from.x, guide.z - from.z) || 1;
        const [dx, dz] = [(guide.x - from.x) / far, (guide.z - from.z) / far];
        const out = Math.min(4.5, far);
        body.position.set(from.x + dx * out, from.y + 1.7 + Math.sin(now * 4) * 0.12, from.z + dz * out);
        body.rotation.set(0, Math.atan2(dx, dz), 0);
        body.scale.setScalar(0.8);
        body.updateMatrix();
        a.setMatrixAt(0, body.matrix);
        a.count = 1;
      }
    }
    for (const mesh of [b, f, s, r, a]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={bodies} args={[kit.body, sceneryMaterial, MOST]} frustumCulled={false} castShadow />
      <instancedMesh ref={flaps} args={[kit.wing, sceneryMaterial, MOST * WINGS]} frustumCulled={false} castShadow />
      <instancedMesh ref={saddle} args={[kit.saddle, sceneryMaterial, 1]} frustumCulled={false} />
      <instancedMesh ref={rings} args={[kit.ring, sceneryMaterial, RING_COUNT]} frustumCulled={false} castShadow />
      <instancedMesh ref={arrow} args={[kit.arrow, sceneryMaterial, 1]} userData={NOT_IN_WATER} frustumCulled={false} />
    </>
  );
}
