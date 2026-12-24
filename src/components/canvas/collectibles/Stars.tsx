"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { starsInReach } from "@/game/logic/proximity";
import { aboutTheSky, NO_TRIES, roundStar } from "@/game/logic/roundStar";
import { starReach } from "@/game/logic/vehicles";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { StarSpec } from "@/game/world/types";
import { extrude, starShape } from "../lib/geometry";
import { HOVERS } from "../lib/hovers";
import { getHaloMaterial, starMaterial } from "../lib/materials";
import { STAR } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";
import { caughtStar, catchSeconds, comesToHim } from "./caughtStar";

const BEAM_HEIGHT = 7;
const NO_STARS: readonly StarSpec[] = [];

const dummy = new THREE.Object3D();
const centre = { x: 0, y: 0, z: 0 };
const place = { x: 0, y: 0, z: 0 };

/** A tall, faint column of light so stars can be spotted from far away. */
function buildBeamGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.34, 0.22, BEAM_HEIGHT, 10, 1, true);
  geometry.translate(0, BEAM_HEIGHT / 2, 0);
  geometry.deleteAttribute("uv");
  geometry.deleteAttribute("normal");
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 4);
  const glow = new THREE.Color(STAR.glow);
  for (let i = 0; i < positions.count; i++) {
    const fade = 1 - positions.getY(i) / BEAM_HEIGHT;
    colors[i * 4] = glow.r;
    colors[i * 4 + 1] = glow.g;
    colors[i * 4 + 2] = glow.b;
    colors[i * 4 + 3] = fade * fade * 0.2;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  return geometry;
}

/**
 * The stars of this world. They spin, bob and glow; when Milo touches one it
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

  const starGeometry = useMemo(() => extrude(starShape(0.5, 0.27), 0.12, 0.09, 1), []);
  const haloGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const beamGeometry = useMemo(() => buildBeamGeometry(), []);
  const haloMaterial = useMemo(() => getHaloMaterial(), []);
  const beamMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    [],
  );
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
      }),
    [stars],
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
      const pulse = 1 + Math.sin(t * 3.4 + i) * 0.05;
      caughtStar(star, centre, k, comes && leaving, place);
      // A quick swell, then shrink to nothing.
      const size = leaving ? (1 + Math.sin(Math.min(1, k * 2.5) * Math.PI) * 0.45) * (1 - k * k) : pulse;

      dummy.position.set(place.x, place.y + bob, place.z);
      dummy.rotation.set(0, t * 1.5 + i * 0.9 + k * k * 22, Math.sin(t * 1.3 + i) * 0.12);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);

      dummy.quaternion.copy(state.camera.quaternion);
      dummy.scale.setScalar((2.0 + Math.sin(t * 2.6 + i * 2.1) * 0.25) * (leaving ? 1 + k * 1.5 : 1) * (1 - k));
      dummy.updateMatrix();
      halo.setMatrixAt(i, dummy.matrix);

      dummy.position.set(star.x, star.y + 0.6, star.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1 - k, 1 - k, 1 - k);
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
