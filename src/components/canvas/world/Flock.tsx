"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { useQuality } from "../lib/useQuality";
import { birdAt, buildHalfBird, FLOCKS, flying, hasTheAir, unfolded, type BirdNow, type Flock as Birds } from "./flocks";

const dummy = new THREE.Object3D();
const now: BirdNow = { x: 0, y: 0, z: 0, heading: 0, flap: 0, bank: 0 };

/** The birds over an island (see flocks.ts). Each wing is one instance, so a whole flock is drawn in one go. */
export function Flock({ over }: { over: WorldId }) {
  const flock = FLOCKS[over];
  return flock ? <FlockOf flock={flock} /> : null;
}

function FlockOf({ flock }: { flock: Birds }) {
  const { butterflies } = useQuality();
  const count = flying(flock, butterflies);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => buildHalfBird(flock), [flock]);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const instanced = mesh.current;
    if (!instanced) return;
    instanced.visible = hasTheAir(useGameStore.getState());
    if (!instanced.visible) return;
    const { view } = runtime;
    const eye = camera.position;
    const milo = Math.hypot(view.x - eye.x, view.y - eye.y, view.z - eye.z);
    for (let i = 0; i < count; i++) {
      birdAt(flock, i, runtime.time, now);
      const size = flock.flights[i].size * unfolded(Math.hypot(now.x - eye.x, now.y - eye.y, now.z - eye.z), milo);
      dummy.position.set(now.x, now.y, now.z);
      dummy.scale.set(size, size, size);
      dummy.rotation.set(0, now.heading, now.flap + now.bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2, dummy.matrix);
      // The other wing is a mirror image.
      dummy.scale.set(-size, size, size);
      dummy.rotation.set(0, now.heading, -now.flap + now.bank, "YXZ");
      dummy.updateMatrix();
      instanced.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={count} ref={mesh} name={`the ${flock.name}`} args={[geometry, material, count * 2]} frustumCulled={false} />;
}
