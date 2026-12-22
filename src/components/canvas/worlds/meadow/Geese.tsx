"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { useQuality } from "../../lib/useQuality";
import { GOOSE } from "./palette";

const dummy = new THREE.Object3D();

const BODY = new THREE.Color(GOOSE.body);
const WING = new THREE.Color(GOOSE.wing);
const TIP = new THREE.Color(GOOSE.tip);
const NECK = new THREE.Color(GOOSE.neck);
const RUMP = new THREE.Color("#f2ece0");

/**
 * One wing with half of the goose, lying flat: the wing reaches out along +x,
 * the long neck points along +z, which is the way it flies.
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
  // Half of the neck, stretched out in front.
  triangle(
    [
      [0, 0, 0.82],
      [0.04, 0, 0.64],
      [0.035, 0, 0.24],
    ],
    [NECK, NECK, NECK],
  );
  triangle(
    [
      [0, 0, 0.82],
      [0.035, 0, 0.24],
      [0, 0, 0.24],
    ],
    [NECK, NECK, NECK],
  );
  // Half of the body, with a pale rump.
  triangle(
    [
      [0, 0, 0.27],
      [0.14, 0, 0.0],
      [0, 0, -0.5],
    ],
    [BODY, BODY, RUMP],
  );
  // The wing: broad, and dark at its tip.
  triangle(
    [
      [0.08, 0, 0.14],
      [0.72, 0.06, 0.17],
      [0.08, 0, -0.22],
    ],
    [BODY, WING, BODY],
  );
  triangle(
    [
      [0.72, 0.06, 0.17],
      [0.7, 0.06, -0.14],
      [0.08, 0, -0.22],
    ],
    [WING, WING, BODY],
  );
  triangle(
    [
      [0.72, 0.06, 0.17],
      [1.4, 0, -0.06],
      [0.7, 0.06, -0.14],
    ],
    [WING, TIP, TIP],
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** The geese fly one wide, slow circle high over the island. */
const CIRCLE = { radius: 31, height: 15.5, speed: 0.085 } as const;
/** How far each goose flies behind the one in front of it, and how far out to the side. */
const BEHIND = 1.7;
const ASIDE = 1.15;
const SIZE = 1.45;

/**
 * A skein of wild geese on their way south, flying in a V. Each wing is one
 * instance, so the whole flight is a single draw call.
 */
export function Geese() {
  const { butterflies } = useQuality();
  // Three, five or seven: always a leader with the same number on each side.
  const count = butterflies <= 3 ? 3 : butterflies <= 6 ? 5 : 7;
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
    const lead = t * CIRCLE.speed;
    for (let i = 0; i < count; i++) {
      // The leader, then one goose on each side in turn, each a place further back.
      const rank = Math.ceil(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      const a = lead - (rank * BEHIND) / CIRCLE.radius;
      const radius = CIRCLE.radius + side * rank * ASIDE;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const y = CIRCLE.height + Math.sin(a * 2) * 0.9 + Math.sin(t * 0.9 + i * 1.7) * 0.12;
      const heading = Math.atan2(-Math.sin(a), Math.cos(a));
      // Steady, unhurried wing beats, each goose a little out of step with the next.
      const flap = 0.08 + Math.sin(t * 5.2 - i * 0.9) * 0.42;
      // Lean into the turn.
      const bank = -0.1;

      dummy.position.set(x, y, z);
      dummy.scale.set(SIZE, SIZE, SIZE);
      dummy.rotation.set(0, heading, flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      // The other wing is a mirror image.
      dummy.scale.set(-SIZE, SIZE, SIZE);
      dummy.rotation.set(0, heading, -flap + bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={count} ref={mesh} args={[geometry, material, count * 2]} frustumCulled={false} />;
}
