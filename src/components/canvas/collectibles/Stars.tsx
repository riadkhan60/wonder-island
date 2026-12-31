"use client";

import { useFrame } from "@react-three/fiber";
import { spawnBurst } from "../effects/particleBus";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { nextStar } from "@/game/logic/nextStar";
import { starsInReach } from "@/game/logic/proximity";
import { smoothstep } from "@/game/core/math";
import { aboutTheSky, NO_TRIES, roundStar } from "@/game/logic/roundStar";
import { starReach } from "@/game/logic/vehicles";
import { gameEvents } from "@/game/state/events";
import { isInputBlocked, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { StarSpec } from "@/game/world/types";
import { extrude, starShape } from "../lib/geometry";
import { HOVERS } from "../lib/hovers";
import { getHaloMaterial, starMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { caughtStar, catchSeconds, comesToHim, starYaw } from "./caughtStar";
import { buildStarLight, newStarLight } from "./starLight";

/** A star that is touched, or that calls Milo, whirls once and flares up, for so many seconds. */
const FLARE = 1.2;
/** Once a star has been caught, and nothing is on the screen any more, the next one calls after so many seconds: so many sparkles go from Milo towards it, so far apart in metres and in time. */
const CALLS = { after: 1, sparkles: 8, metres: 1.3, seconds: 0.11 } as const;
/** Golden, and big enough to be seen from behind Milo on bright grass. */
const CALL_COLORS = ["#ffd84a", "#ffb81f", "#fff2a6"];

const NO_STARS: readonly StarSpec[] = [];

const dummy = new THREE.Object3D();
const centre = { x: 0, y: 0, z: 0 };
const place = { x: 0, y: 0, z: 0 };
const away = { x: 0, z: 0 };

/**
 * The stars of this world. They swing, bob and glow; when Milo touches one it
 * whirls up into the air and is saved as collected. One that he catches from
 * his plane, high in the sky, flies over to him.
 */
export function Stars() {
  const world = useSceneWorld();
  const { stars } = world;
  const bodies = useRef<THREE.InstancedMesh>(null);
  const halos = useRef<THREE.InstancedMesh>(null);
  const beams = useRef<THREE.InstancedMesh>(null);
  /** Game time at which each star was caught, and whether it has to come to him, for the way it goes. */
  const collectedAt = useRef(new Map<string, { at: number; comes: boolean }>());
  /** How he has tried for the stars in the sky since he came to this island. */
  const tried = useRef(NO_TRIES);
  /** When each star last flared up; for how long it has been time for one to call, or null while none is to; and the sparkles on their way to the one that has. */
  const flares = useRef(new Map<string, number>());
  const waits = useRef<number | null>(null);
  const trail = useRef<{ star: StarSpec; x: number; y: number; z: number; at: number; sent: number } | null>(null);

  const starGeometry = useMemo(() => extrude(starShape(0.5, 0.27), 0.12, 0.09, 1), []);
  const haloGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const beamGeometry = useMemo(() => buildStarLight(), []);
  const haloMaterial = useMemo(() => getHaloMaterial(), []);
  const beamMaterial = useMemo(() => newStarLight(), []);
  useEffect(
    () => () => {
      starGeometry.dispose();
      haloGeometry.dispose();
      beamGeometry.dispose();
      beamMaterial.dispose();
    },
    [starGeometry, haloGeometry, beamGeometry, beamMaterial],
  );

  useEffect(
    () =>
      gameEvents.on("star-collected", ({ id }) => {
        const star = stars.find((one) => one.id === id);
        collectedAt.current.set(id, { at: runtime.time, comes: star !== undefined && comesToHim(star, centre) });
        waits.current = 0;
      }),
    [stars],
  );

  useEffect(
    () =>
      gameEvents.on("touched", ({ kind, id }) => {
        if (kind === "star") flares.current.set(id, runtime.time);
      }),
    [],
  );

  useFrame((state, delta) => {
    const body = bodies.current;
    const halo = halos.current;
    const beam = beams.current;
    if (!body || !halo || !beam) return;
    const game = useGameStore.getState();
    const collected = useProgressStore.getState().progress[world.id].stars;
    const t = runtime.time;

    // --- Has Milo reached a star? ---
    if (game.phase === "playing") {
      const p = runtime.player;
      centre.x = p.x;
      centre.y = p.y + PLAYER.centerHeight;
      centre.z = p.z;
      const reach = starReach(world.id, game.drive, game.activity?.game ?? null);
      for (const id of starsInReach(centre, stars, collected, reach)) game.collectStar(id);
      const { tries, caught } = roundStar(tried.current, centre, aboutTheSky(world.id, game.drive, game.activity?.game ?? null) ? stars : NO_STARS, collected, Math.min(delta, 0.1));
      tried.current = tries;
      if (caught) game.collectStar(caught);
    }

    // --- One star caught, the next one calls: as soon as there is nothing else to look at, and no card on its way ---
    if (waits.current !== null && game.activity === null && game.celebrations.length === 0 && !isInputBlocked(game)) {
      waits.current += Math.min(delta, 0.1);
      if (waits.current >= CALLS.after) {
        waits.current = null;
        const star = nextStar(stars, collected, runtime.player);
        if (star) {
          const { x, y, z } = runtime.view;
          flares.current.set(star.id, t + CALLS.sparkles * CALLS.seconds);
          trail.current = { star, x, y: y + 1, z, at: t, sent: 0 };
          gameEvents.emit("star-calls", { id: star.id });
        }
      }
    }
    const way = trail.current;
    if (way && t >= way.at + way.sent * CALLS.seconds) {
      const [dx, dy, dz] = [way.star.x - way.x, way.star.y - way.y, way.star.z - way.z];
      const far = Math.hypot(dx, dy, dz);
      const gone = ++way.sent * CALLS.metres;
      if (way.sent > CALLS.sparkles || gone >= far) trail.current = null;
      else spawnBurst({ x: way.x + (dx / far) * gone, y: way.y + (dy / far) * gone, z: way.z + (dz / far) * gone, count: 4, colors: CALL_COLORS, speed: 0.45, lift: 0.4, gravity: 0.4, life: 1.6, size: 0.55 });
    }

    // --- Draw ---
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const touched = collectedAt.current.get(star.id);
      const comes = touched?.comes === true;
      const whirl = touched === undefined ? -1 : (t - touched.at) / catchSeconds(comes);
      const gone = collected.includes(star.id) && (whirl < 0 || whirl >= 1);

      if (gone) {
        dummy.position.set(star.x, -100, star.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        halo.setMatrixAt(i, dummy.matrix);
        beam.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const leaving = whirl >= 0 && whirl < 1;
      const k = leaving ? whirl : 0;
      const bob = Math.sin(t * 2.1 + i * 1.7) * 0.14;
      const since = (t - (flares.current.get(star.id) ?? -Infinity)) / FLARE;
      const flare = since > 0 && since < 1 ? Math.sin(since * Math.PI) : 0;
      const pulse = 1 + flare * 0.4 + Math.sin(t * 3.4 + i) * 0.05;
      caughtStar(star, centre, k, comes && leaving, place);
      // A quick swell, then shrink to nothing.
      const size = leaving ? (1 + Math.sin(Math.min(1, k * 2.5) * Math.PI) * 0.45) * (1 - k * k) : pulse;

      dummy.position.set(place.x, place.y + bob, place.z);
      away.x = state.camera.position.x - place.x;
      away.z = state.camera.position.z - place.z;
      dummy.rotation.set(0, starYaw(away, t + i * 0.6, k) + (flare > 0 ? smoothstep(0, 1, since) * Math.PI * 2 : 0), Math.sin(t * 1.3 + i) * 0.12);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);

      dummy.quaternion.copy(state.camera.quaternion);
      dummy.scale.setScalar((2.0 + Math.sin(t * 2.6 + i * 2.1) * 0.25) * (leaving ? 1 + k * 1.5 : 1 + flare * 0.8) * (1 - k));
      dummy.updateMatrix();
      halo.setMatrixAt(i, dummy.matrix);

      dummy.position.set(star.x, star.y + 0.6, star.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set((1 - k) * (1 + flare * 1.3), 1 - k, (1 - k) * (1 + flare * 1.3));
      dummy.updateMatrix();
      beam.setMatrixAt(i, dummy.matrix);
    }
    body.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    beam.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={bodies} args={[starGeometry, starMaterial, stars.length]} frustumCulled={false} userData={HOVERS} castShadow />
      <instancedMesh ref={beams} args={[beamGeometry, beamMaterial, stars.length]} frustumCulled={false} userData={HOVERS} renderOrder={3} />
      <instancedMesh ref={halos} args={[haloGeometry, haloMaterial, stars.length]} frustumCulled={false} userData={HOVERS} renderOrder={4} />
    </>
  );
}
