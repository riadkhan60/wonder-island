"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { propMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { buildSignpost } from "./signpostModel";

/** The signpost beside Milo's home. */
export function Signpost() {
  const world = useSceneWorld();
  const geometry = useMemo(() => buildSignpost(world), [world]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { x, y, z } = world.signpost;
  return (
    <RigidBody type="fixed" colliders={false} position={[x, y, z]}>
      <mesh geometry={geometry} material={propMaterial} castShadow />
      <CylinderCollider args={[1.1, 0.14]} position={[0, 1.0, 0]} />
    </RigidBody>
  );
}
