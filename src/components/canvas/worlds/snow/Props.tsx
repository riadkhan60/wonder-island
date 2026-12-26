"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { HOME, ICE_STEPS, SNOWMEN, SNOW_TUBES, type SnowmanSpec } from "@/game/world/snow/layout";
import { propMaterial } from "../../lib/materials";
import { Bouncer, Step } from "../../world/Climbables";
import { buildIceStep, buildIgloo, buildSnowTube, buildSnowman } from "./models";

function Igloo() {
  const geometry = useMemo(() => buildIgloo(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y - 0.05, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[1.6, HOME.radius]} position={[0, 1.5, 0]} />
    </RigidBody>
  );
}

function Snowman({ spec, variant }: { spec: SnowmanSpec; variant: number }) {
  const geometry = useMemo(() => buildSnowman(variant), [variant]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { scale } = spec;
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y - 0.06, spec.z]} rotation={[0, spec.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} scale={scale} castShadow receiveShadow />
      <CylinderCollider args={[1.0 * scale, 0.52 * scale]} position={[0, 1.0 * scale, 0]} />
    </RigidBody>
  );
}

/** Everything hand-placed and solid that only Snowflake Hills has: ice steps, snow tubes, Milo's igloo and the snowmen. */
export function SnowProps() {
  return (
    <>
      {ICE_STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildIceStep} />
      ))}
      {SNOW_TUBES.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildSnowTube} />
      ))}
      <Igloo />
      {SNOWMEN.map((spec, i) => (
        <Snowman key={spec.id} spec={spec} variant={i} />
      ))}
    </>
  );
}
