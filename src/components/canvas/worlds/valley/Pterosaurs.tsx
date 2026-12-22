"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { MOUNTAIN } from "@/game/world/valley/sites";
import { useQuality } from "../../lib/useQuality";
import { PTEROSAUR } from "./palette";

const dummy = new THREE.Object3D();

const BODY = new THREE.Color(PTEROSAUR.body);
const WING = new THREE.Color(PTEROSAUR.wing);
const TIP = new THREE.Color(PTEROSAUR.tip);
const CREST = new THREE.Color(PTEROSAUR.crest);
const BEAK = new THREE.Color(PTEROSAUR.beak);

/**
 * One wing with half of the flier, lying flat: the wing reaches out along +x,
 * the long beak points along +z, which is the way it glides.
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
  // Half of the long beak, and half of the crest that sweeps back from the head.
  triangle(
    [
      [0, 0, 1.0],
      [0.05, 0, 0.52],
      [0, 0, 0.5],
    ],
    [BEAK, BEAK, BEAK],
  );
  triangle(
    [
      [0, 0.02, 0.56],
      [0.04, 0.02, 0.4],
      [0, 0.16, 0.06],
    ],
    [CREST, CREST, CREST],
  );
  // Half of the slim body, ending in a short tail.
  triangle(
    [
      [0, 0, 0.54],
      [0.1, 0, 0.16],
      [0, 0, -0.5],
    ],
    [BODY, BODY, BODY],
  );
  // The wing: a wide sail of skin with a pointed tip and a scooped back edge.
  triangle(
    [
      [0.07, 0, 0.3],
      [0.8, 0.07, 0.34],
      [0.07, 0, -0.26],
    ],
    [BODY, WING, BODY],
  );
  triangle(
    [
      [0.8, 0.07, 0.34],
      [0.74, 0.07, -0.04],
      [0.07, 0, -0.26],
    ],
    [WING, WING, BODY],
  );
  triangle(
    [
      [0.8, 0.07, 0.34],
      [1.75, 0, 0.02],
      [0.74, 0.07, -0.04],
    ],
    [WING, TIP, WING],
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Each flier glides round a wide circle of its own. Three are high over the
 * valley, where the title screen and a tilted camera find them. The second
 * one is a big one far out over the sea and low, so that it crosses the
 * horizon of the ordinary view from time to time.
 */
const FLIGHTS = [
  { x: MOUNTAIN.x, z: MOUNTAIN.z, radius: 21, height: 21, speed: 0.11, start: 0.4, size: 1.7 },
  { x: 0, z: 0, radius: 84, height: 8, speed: 0.028, start: 4.9, size: 3 },
  { x: -22, z: 14, radius: 26, height: 17.5, speed: -0.085, start: 2.6, size: 1.7 },
  { x: 24, z: 22, radius: 23, height: 19, speed: 0.095, start: 4.4, size: 1.7 },
] as const;

/**
 * Friendly fliers with long beaks, gliding high over the valley and hardly
 * ever flapping. Each wing is one instance, so they are a single draw call.
 */
export function Pterosaurs() {
  const { butterflies } = useQuality();
  const count = butterflies <= 3 ? 2 : butterflies <= 6 ? 3 : FLIGHTS.length;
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

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    for (let i = 0; i < count; i++) {
      const flight = FLIGHTS[i];
      const a = flight.start + t * flight.speed;
      const way = Math.sign(flight.speed);
      const x = flight.x + Math.cos(a) * flight.radius;
      const z = flight.z + Math.sin(a) * flight.radius;
      const y = flight.height + Math.sin(a * 2 + i) * 1.4;
      const heading = Math.atan2(-Math.sin(a) * way, Math.cos(a) * way);
      // A long glide with the wings held up a little, and now and then a few slow beats.
      const beating = Math.max(0, Math.sin(t * 0.35 + i * 2.1)) ** 6;
      const flap = 0.2 + Math.sin(t * 4.2 + i) * 0.38 * beating + Math.sin(t * 0.9 + i) * 0.04;
      // Lean into the turn.
      const bank = -0.16 * way;

      const size = flight.size;
      dummy.position.set(x, y, z);
      dummy.scale.set(size, size, size);
      dummy.rotation.set(0, heading, flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      // The other wing is a mirror image.
      dummy.scale.set(-size, size, size);
      dummy.rotation.set(0, heading, -flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={count} ref={mesh} args={[geometry, material, count * 2]} frustumCulled={false} />;
}
