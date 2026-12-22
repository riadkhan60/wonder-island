"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { getScenery } from "@/game/world/forest/scenery";
import { useQuality } from "../../lib/useQuality";
import { FLOWER } from "./palette";

const dummy = new THREE.Object3D();
const color = new THREE.Color();

interface Butterfly {
  /** The flower this butterfly keeps coming back to. */
  x: number;
  y: number;
  z: number;
  radius: number;
  speed: number;
  offset: number;
  tint: string;
}

/** One wing, lying flat with its hinge along the z axis. */
function buildWingGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CircleGeometry(0.15, 8);
  geometry.scale(1, 0.78, 1);
  geometry.translate(0.14, 0.02, 0);
  geometry.rotateX(-Math.PI / 2);
  geometry.deleteAttribute("uv");
  return geometry;
}

/**
 * A few butterflies fluttering over the flowers. Each wing is one instance,
 * so the whole flock is a single draw call.
 */
export function Butterflies() {
  const { butterflies: count } = useQuality();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildWingGeometry(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const flock = useMemo<Butterfly[]>(() => {
    const flowers = getScenery().flowers;
    if (flowers.length === 0) return [];
    // Spread the flock evenly through the flower list, which is spread over the island.
    return Array.from({ length: count }, (_, i) => {
      const flower = flowers[Math.floor(((i + 0.5) / count) * flowers.length)];
      return {
        x: flower.x,
        y: flower.y,
        z: flower.z,
        radius: 1.6 + (i % 3) * 0.7,
        speed: 0.45 + (i % 4) * 0.09,
        offset: i * 2.4,
        tint: FLOWER[(i * 2 + 1) % FLOWER.length],
      };
    });
  }, [count]);

  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    flock.forEach((butterfly, i) => {
      color.set(butterfly.tint);
      instanced.setColorAt(i * 2, color);
      instanced.setColorAt(i * 2 + 1, color);
    });
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  }, [flock]);

  useFrame(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = runtime.time;
    for (let i = 0; i < flock.length; i++) {
      const b = flock[i];
      // A wandering loop around the home flower.
      const a = t * b.speed + b.offset;
      const x = b.x + Math.cos(a) * b.radius + Math.sin(a * 2.3) * 0.5;
      const z = b.z + Math.sin(a * 1.3) * b.radius;
      const y = b.y + 1.0 + Math.sin(a * 2.1) * 0.35 + Math.sin(t * 7 + b.offset) * 0.06;
      const heading = Math.atan2(
        -Math.sin(a) * b.radius + Math.cos(a * 2.3) * 1.15,
        Math.cos(a * 1.3) * b.radius * 1.3,
      );
      const flap = 0.25 + Math.sin(t * 17 + b.offset) * 0.85;

      dummy.position.set(x, y, z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, heading, flap, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      // The other wing is a mirror image.
      dummy.scale.set(-1, 1, 1);
      dummy.rotation.set(0, heading, -flap, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  if (flock.length === 0) return null;
  return <instancedMesh key={flock.length} ref={mesh} args={[geometry, material, flock.length * 2]} frustumCulled={false} />;
}
