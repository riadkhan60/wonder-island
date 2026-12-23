"use client";

import { useFrame } from "@react-three/fiber";
import { RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/game/state/gameStore";
import { STEPPING_STONES } from "@/game/world/castle/layout";
import { propMaterial } from "../../lib/materials";
import { StepCollider } from "../../world/Climbables";
import { buildStone } from "./parkModels";
import { placeStone, stoneDip } from "./stones";

const LIKE = STEPPING_STONES[4];
const object = new THREE.Object3D();

/**
 * The nine stepping stones of the crossing, drawn in one go. They bear Milo
 * at any time; while Moat Letters is played, one can dip under the water and
 * come up again (see `stones.ts`).
 */
export function SteppingStones() {
  const geometry = useMemo(() => buildStone(LIKE), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  /** How far down each stone was drawn last, so that nothing is sent to the graphics card while they all lie still. */
  const drawn = useRef<number[]>(STEPPING_STONES.map(() => -1));

  useFrame(() => {
    if (!mesh.current) return;
    const game = useGameStore.getState().activity?.game;
    let moved = false;
    STEPPING_STONES.forEach((step, i) => {
      const down = stoneDip(game, i);
      if (down === drawn.current[i]) return;
      drawn.current[i] = down;
      moved = true;
      placeStone(step, down, object, LIKE);
      object.updateMatrix();
      mesh.current!.setMatrixAt(i, object.matrix);
    });
    if (moved) mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={mesh} args={[geometry, propMaterial, STEPPING_STONES.length]} frustumCulled={false} castShadow receiveShadow />
      {STEPPING_STONES.map((step) => (
        <RigidBody key={step.id} type="fixed" colliders={false} position={[step.x, step.y, step.z]}>
          <StepCollider step={step} />
        </RigidBody>
      ))}
    </>
  );
}
