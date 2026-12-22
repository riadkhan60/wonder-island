"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { LIGHTHOUSE, PIER } from "@/game/world/beach/layout";
import { LAGOON, SPAWN } from "@/game/world/beach/sites";
import { useQuality } from "../../lib/useQuality";

const dummy = new THREE.Object3D();

const WHITE = new THREE.Color("#ffffff");
const GREY = new THREE.Color("#c9d6e6");
const TIP = new THREE.Color("#56608a");

/**
 * One wing with half of the body, lying flat: the wing reaches out along +x,
 * the body runs along z and the bird flies towards +z.
 */
function buildWingGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const triangle = (points: [number, number, number][], tints: THREE.Color[]) => {
    points.forEach((p, i) => {
      positions.push(...p);
      colors.push(tints[i].r, tints[i].g, tints[i].b);
    });
  };
  // Half of the body: a slim diamond.
  triangle(
    [
      [0, 0, 0.42],
      [0.1, 0, 0.05],
      [0, 0, -0.4],
    ],
    [WHITE, WHITE, GREY],
  );
  // The inner wing, swept forward, and the outer wing, swept back to a dark tip.
  triangle(
    [
      [0.05, 0, 0.2],
      [0.62, 0.05, 0.3],
      [0.05, 0, -0.14],
    ],
    [WHITE, WHITE, WHITE],
  );
  triangle(
    [
      [0.62, 0.05, 0.3],
      [0.6, 0.05, 0.02],
      [0.05, 0, -0.14],
    ],
    [WHITE, GREY, WHITE],
  );
  triangle(
    [
      [0.62, 0.05, 0.3],
      [1.3, 0, -0.08],
      [0.6, 0.05, 0.02],
    ],
    [WHITE, TIP, GREY],
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

interface Gull {
  /** The middle of the circle this gull glides round. */
  x: number;
  z: number;
  height: number;
  radius: number;
  /** Radians per second; the sign is the way round. */
  speed: number;
  offset: number;
  size: number;
}

/** Places the gulls like to circle: the lagoon, the end of the pier, the lighthouse and the bay by the hut. */
const HAUNTS = [
  { x: LAGOON.x, z: LAGOON.z, radius: 9, height: 8.5 },
  { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, radius: 6, height: LIGHTHOUSE.y + 10 },
  { x: PIER.x, z: PIER.z - PIER.length / 2, radius: 5, height: 6.5 },
  { x: SPAWN.x + 4, z: SPAWN.z + 10, radius: 8, height: 9 },
  { x: -22, z: 4, radius: 7, height: 10.5 },
] as const;

/**
 * A few seagulls gliding in slow circles over the bay. Each wing is one
 * instance, so the whole flock is a single draw call.
 */
export function Gulls() {
  const { butterflies: count } = useQuality();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildWingGeometry(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const flock = useMemo<Gull[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const haunt = HAUNTS[i % HAUNTS.length];
        const lap = Math.floor(i / HAUNTS.length);
        return {
          x: haunt.x,
          z: haunt.z,
          height: haunt.height + lap * 1.6,
          radius: haunt.radius + lap * 2.5,
          speed: (0.2 + (i % 3) * 0.035) * (i % 2 === 0 ? 1 : -1),
          offset: i * 1.9,
          size: 1 + (i % 3) * 0.12,
        };
      }),
    [count],
  );

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    for (let i = 0; i < flock.length; i++) {
      const gull = flock[i];
      const a = t * gull.speed + gull.offset;
      const way = Math.sign(gull.speed);
      const x = gull.x + Math.cos(a) * gull.radius;
      const z = gull.z + Math.sin(a) * gull.radius;
      const y = gull.height + Math.sin(a * 1.7 + gull.offset) * 0.7;
      const heading = Math.atan2(-Math.sin(a) * way, Math.cos(a) * way);
      // A few lazy wing beats, then a long glide with the wings held up a little.
      const beating = Math.max(0, Math.sin(t * 0.45 + gull.offset * 1.3));
      const flap = 0.18 + Math.sin(t * 6.5 + gull.offset) * 0.5 * beating;
      // Lean into the turn.
      const bank = -way * 0.22;

      dummy.position.set(x, y, z);
      dummy.scale.set(gull.size, gull.size, gull.size);
      dummy.rotation.set(0, heading, flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      // The other wing is a mirror image.
      dummy.scale.set(-gull.size, gull.size, gull.size);
      dummy.rotation.set(0, heading, -flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  if (flock.length === 0) return null;
  return <instancedMesh key={flock.length} ref={mesh} args={[geometry, material, flock.length * 2]} frustumCulled={false} />;
}
