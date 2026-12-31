"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PLAYER } from "@/game/config/player";
import { starsInReach } from "@/game/logic/proximity";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import type { TreasureSpec } from "@/game/world/types";
import { ADDS_LIGHT } from "../lib/addsLight";
import { HOVERS } from "../lib/hovers";
import { dress } from "../lib/look";
import { getGlowTexture } from "../lib/materials";
import { GEM_RAINBOW } from "../lib/palette";
import { useSceneWorld } from "../lib/sceneWorld";

/** Seconds a gem takes to whirl away once Milo touches it. */
const COLLECT_SECONDS = 0.6;

const dummy = new THREE.Object3D();
const centre = { x: 0, y: 0, z: 0 };
const tint = new THREE.Color();
const NONE: readonly TreasureSpec[] = [];

/** A cut gem: a pointed crown above, a deeper point below, eight flat faces round its middle. */
function buildGemGeometry(): THREE.BufferGeometry {
  const sides = 8;
  const girdle = 0.3;
  const positions: number[] = [];
  const corner = (i: number, y: number, radius: number): [number, number, number] => {
    const angle = (i / sides) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  };
  for (let i = 0; i < sides; i++) {
    // The table on top, the slope down to the widest part, and the long point underneath.
    positions.push(0, 0.26, 0, ...corner(i + 1, 0.26, girdle * 0.55), ...corner(i, 0.26, girdle * 0.55));
    positions.push(...corner(i, 0.26, girdle * 0.55), ...corner(i + 1, 0.26, girdle * 0.55), ...corner(i + 1, 0.08, girdle));
    positions.push(...corner(i, 0.26, girdle * 0.55), ...corner(i + 1, 0.08, girdle), ...corner(i, 0.08, girdle));
    positions.push(...corner(i, 0.08, girdle), ...corner(i + 1, 0.08, girdle), 0, -0.36, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // Every face is flat, so each one catches the light on its own.
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The rainbow gems of a world that has a treasure hunt. They hide without a
 * beam of light: a child finds them by looking, or by asking the treasure map
 * for a hint. When Milo touches one it whirls up and is saved as found.
 */
export function Treasures() {
  const world = useSceneWorld();
  const items = world.hunt?.items ?? NONE;
  const bodies = useRef<THREE.InstancedMesh>(null);
  const halos = useRef<THREE.InstancedMesh>(null);
  /** Game time at which each gem was touched, for the whirl-away animation. */
  const collectedAt = useRef(new Map<string, number>());

  const gemGeometry = useMemo(() => buildGemGeometry(), []);
  const haloGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const gemMaterial = useMemo(() => {
    // White, so each gem takes its own colour; it glows a little even in the shade.
    const material = dress(new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.16 }), "prize", "prize");
    material.name = "gem";
    return material;
  }, []);
  const haloMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      ...ADDS_LIGHT,
      fog: false,
    });
    material.name = "gem-halo";
    return material;
  }, []);
  useEffect(
    () => () => {
      gemGeometry.dispose();
      haloGeometry.dispose();
      gemMaterial.dispose();
      haloMaterial.dispose();
    },
    [gemGeometry, haloGeometry, gemMaterial, haloMaterial],
  );

  // Each gem has one colour of the rainbow.
  useEffect(() => {
    for (const mesh of [bodies.current, halos.current]) {
      if (!mesh) continue;
      items.forEach((_, i) => mesh.setColorAt(i, tint.set(GEM_RAINBOW[i % GEM_RAINBOW.length])));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }, [items]);

  useEffect(
    () =>
      gameEvents.on("treasure-collected", ({ id }) => {
        collectedAt.current.set(id, runtime.time);
      }),
    [],
  );

  useFrame((state) => {
    const body = bodies.current;
    const halo = halos.current;
    if (!body || !halo) return;
    const game = useGameStore.getState();
    const found = useProgressStore.getState().progress[world.id].treasures;
    const t = runtime.time;

    // --- Has Milo reached a gem? ---
    if (game.phase === "playing") {
      const p = runtime.player;
      centre.x = p.x;
      centre.y = p.y + PLAYER.centerHeight;
      centre.z = p.z;
      for (const id of starsInReach(centre, items, found, PLAYER.collectRadius)) game.collectTreasure(id);
    }

    // --- Draw ---
    for (let i = 0; i < items.length; i++) {
      const gem = items[i];
      const touched = collectedAt.current.get(gem.id);
      const whirl = touched === undefined ? -1 : (t - touched) / COLLECT_SECONDS;
      const gone = found.includes(gem.id) && (whirl < 0 || whirl >= 1);

      if (gone) {
        dummy.position.set(gem.x, -100, gem.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix);
        halo.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const leaving = whirl >= 0 && whirl < 1;
      const k = leaving ? whirl : 0;
      const bob = Math.sin(t * 1.8 + i * 2.3) * 0.1;
      const y = gem.y + bob + k * k * 2;
      // A quick swell, then shrink to nothing.
      const size = leaving ? (1 + Math.sin(Math.min(1, k * 2.5) * Math.PI) * 0.5) * (1 - k * k) : 1 + Math.sin(t * 2.9 + i) * 0.04;

      dummy.position.set(gem.x, y, gem.z);
      dummy.rotation.set(0.18, t * 1.1 + i * 0.8 + k * k * 20, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);

      // A small glint that comes and goes: enough to catch the eye close by, not a beacon.
      dummy.quaternion.copy(state.camera.quaternion);
      dummy.scale.setScalar((1.15 + Math.sin(t * 2.2 + i * 1.9) * 0.3) * (leaving ? 1 + k * 1.6 : 1) * (1 - k));
      dummy.updateMatrix();
      halo.setMatrixAt(i, dummy.matrix);
    }
    body.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
  });

  if (items.length === 0) return null;
  return (
    <>
      <instancedMesh ref={bodies} args={[gemGeometry, gemMaterial, items.length]} frustumCulled={false} userData={HOVERS} castShadow />
      <instancedMesh ref={halos} args={[haloGeometry, haloMaterial, items.length]} frustumCulled={false} userData={HOVERS} renderOrder={4} />
    </>
  );
}
