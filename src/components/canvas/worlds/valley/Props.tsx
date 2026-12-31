"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { ARCH, BOULDERS, BRIDGES, EAST_PILLARS, FOUNTAINS, GIANT_EGGS, HOME, LAKE_STONES, NEST, WEST_PILLARS } from "@/game/world/valley/layout";
import type { BridgeColors } from "../../lib/bridge";
import { propMaterial } from "../../lib/materials";
import { WOOD } from "../../lib/palette";
import { RockMesh } from "../../upgrades/RockMesh";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { BoulderColliders } from "../../world/Colliders";
import {
  BOULDER_HEIGHT,
  buildArch,
  buildEggHouse,
  buildFountain,
  buildLakeStone,
  buildNest,
  buildPillar,
  EGG_HOUSE_HEIGHT,
  EGG_HOUSE_SHELL,
  GIANT_EGG_HEIGHT,
} from "./models";
import { BRIDGE_KNOBS } from "./palette";

/** Plain planks, with a knob in the colour of one of the five dinosaur friends on every post. */
const VALLEY_BRIDGE: BridgeColors = {
  plank: (index) => (index % 2 === 0 ? WOOD.plank : WOOD.plankDark),
  knob: (index) => BRIDGE_KNOBS[index % BRIDGE_KNOBS.length],
};

const PILLARS = [...WEST_PILLARS, ...EAST_PILLARS];

function EggHouse() {
  const geometry = useMemo(() => buildEggHouse(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[EGG_HOUSE_HEIGHT / 2, EGG_HOUSE_SHELL]} position={[0, EGG_HOUSE_HEIGHT / 2, 0]} />
    </RigidBody>
  );
}

/** Tessa's nest is soft: Milo and the little ones walk right in. */
function Nest() {
  const geometry = useMemo(() => buildNest(NEST.radius), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} position={[NEST.x, NEST.y - 0.02, NEST.z]} castShadow receiveShadow />;
}

function StoneArch() {
  const geometry = useMemo(() => buildArch(ARCH), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const legHeight = ARCH.height + 0.4;
  return (
    <RigidBody type="fixed" colliders={false} position={[ARCH.x, ARCH.y, ARCH.z]} rotation={[0, ARCH.yaw, 0]}>
      <RockMesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {/* Only the two legs are solid: the trail runs between them. */}
      {[-1, 1].map((side) => (
        <CylinderCollider key={side} args={[legHeight / 2, ARCH.legRadius]} position={[(side * ARCH.span) / 2, legHeight / 2 - 0.2, 0]} />
      ))}
    </RigidBody>
  );
}

/** The giant eggs and the big round rocks are drawn with the rest of the scenery, and are solid here. */
const ROUND_THINGS = [
  ...GIANT_EGGS.map((egg) => ({ x: egg.x, y: egg.y, z: egg.z, scale: egg.radius, squash: GIANT_EGG_HEIGHT })),
  ...BOULDERS.map((boulder) => ({ x: boulder.x, y: boulder.y, z: boulder.z, scale: boulder.radius, squash: BOULDER_HEIGHT })),
];

/**
 * Everything hand-placed that only Dino Valley has: two bridges, stone steps
 * to climb, stepping stones in the lake, bubble fountains to bounce on, Milo's
 * egg house, Tessa's nest and the stone arch.
 */
export function ValleyProps() {
  return (
    <>
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} colors={VALLEY_BRIDGE} />
      ))}
      {PILLARS.map((step) => (
        <Step key={step.id} step={step} build={buildPillar} />
      ))}
      {LAKE_STONES.map((step) => (
        <Step key={step.id} step={step} build={buildLakeStone} />
      ))}
      {FOUNTAINS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildFountain} />
      ))}
      <EggHouse />
      <Nest />
      <StoneArch />
      <BoulderColliders rocks={ROUND_THINGS} />
    </>
  );
}
