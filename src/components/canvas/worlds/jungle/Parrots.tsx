"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { KAPOK } from "@/game/world/jungle/layout";
import { PLATEAU, POOL } from "@/game/world/jungle/sites";
import { useQuality } from "../../lib/useQuality";
import { PARROT } from "./palette";

const dummy = new THREE.Object3D();

const BODY = new THREE.Color(PARROT.body);
const WING = new THREE.Color(PARROT.wing);
const TIP = new THREE.Color(PARROT.tip);
const BREAST = new THREE.Color(PARROT.breast);
const TAIL = new THREE.Color(PARROT.tail);
const BEAK = new THREE.Color(PARROT.beak);

/**
 * One wing with half of the bird, lying flat: the wing reaches out along +x,
 * the beak points along +z, which is the way it flies.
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
  // Half of the short beak and the round head.
  triangle(
    [
      [0, 0, 0.62],
      [0.04, 0, 0.5],
      [0, 0, 0.48],
    ],
    [BEAK, BEAK, BEAK],
  );
  triangle(
    [
      [0, 0.01, 0.5],
      [0.11, 0, 0.36],
      [0, 0.03, 0.22],
    ],
    [BODY, BODY, BREAST],
  );
  // Half of the plump body, yellow in front, and a long tail.
  triangle(
    [
      [0, 0.02, 0.24],
      [0.13, 0, 0.12],
      [0, 0, -0.34],
    ],
    [BREAST, BREAST, BODY],
  );
  triangle(
    [
      [0, 0, -0.3],
      [0.07, 0, -0.32],
      [0.13, 0, -0.78],
    ],
    [BODY, TAIL, TAIL],
  );
  // The wing: broad and blue, with green tips.
  triangle(
    [
      [0.1, 0, 0.18],
      [0.62, 0.06, 0.26],
      [0.1, 0, -0.2],
    ],
    [BODY, WING, BODY],
  );
  triangle(
    [
      [0.62, 0.06, 0.26],
      [0.56, 0.06, -0.18],
      [0.1, 0, -0.2],
    ],
    [WING, WING, BODY],
  );
  triangle(
    [
      [0.62, 0.06, 0.26],
      [1.08, 0.02, 0.08],
      [0.56, 0.06, -0.18],
    ],
    [WING, TIP, TIP],
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Each parrot flies round a wide circle of its own: a few over the waterfall
 * and the plunge pool, where the title screen and a tilted camera find them,
 * one round the great kapok, and a big one far out and low, so that it
 * crosses the horizon of the ordinary view from time to time.
 */
const FLIGHTS = [
  { x: POOL.x, z: POOL.z - 6, radius: 13, height: 15, speed: 0.17, start: 0.3, size: 1.1 },
  { x: 0, z: 0, radius: 90, height: 10, speed: 0.03, start: 4.6, size: 2 },
  { x: PLATEAU.x, z: PLATEAU.z, radius: 16, height: 21, speed: -0.12, start: 2.2, size: 1.1 },
  { x: KAPOK.x, z: KAPOK.z, radius: 11, height: 15, speed: 0.14, start: 5.1, size: 1 },
  { x: 12, z: 30, radius: 22, height: 14, speed: -0.11, start: 1.1, size: 0.95 },
  { x: 30, z: -10, radius: 19, height: 16, speed: 0.13, start: 3.7, size: 1 },
] as const;

/**
 * Bright parrots, red and blue with yellow breasts, flapping for a while and
 * then gliding, over the jungle. Each wing is one instance, so they are a
 * single draw call.
 */
export function Parrots() {
  const { butterflies } = useQuality();
  const count = butterflies <= 3 ? 3 : butterflies <= 6 ? 4 : FLIGHTS.length;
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
      const y = flight.height + Math.sin(a * 3 + i) * 0.9;
      const heading = Math.atan2(-Math.sin(a) * way, Math.cos(a) * way);
      // A burst of quick beats, then a glide with the wings held out.
      const beating = Math.max(0, Math.sin(t * 0.55 + i * 1.7)) ** 2;
      const flap = 0.1 + Math.sin(t * 9 + i * 1.3) * 0.55 * beating;
      // Lean into the turn.
      const bank = -0.2 * way;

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
