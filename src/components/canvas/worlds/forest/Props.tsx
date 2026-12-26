"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { BOUNCE_MUSHROOMS, HOME, STUMPS } from "@/game/world/forest/layout";
import { propMaterial } from "../../lib/materials";
import { Bouncer, Step } from "../../world/Climbables";
import { buildBounceMushroom, buildHouse, buildStump } from "./models";

function House() {
  const geometry = useMemo(() => buildHouse(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[2.2, HOME.radius]} position={[0, 2.0, 0]} />
    </RigidBody>
  );
}

/** Everything hand-placed and solid that only Rainbow Forest has: stumps, bouncy mushrooms and Milo's house. */
export function ForestProps() {
  return (
    <>
      {STUMPS.map((stump) => (
        <Step key={stump.id} step={stump} build={buildStump} />
      ))}
      {BOUNCE_MUSHROOMS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildBounceMushroom} />
      ))}
      <House />
    </>
  );
}
