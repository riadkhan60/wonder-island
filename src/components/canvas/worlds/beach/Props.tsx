"use client";

import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import {
  BEACH_BALLS,
  CASTLE_STEPS,
  HOME,
  LIGHTHOUSE,
  PARASOLS,
  PIER,
  ROCK_POOLS,
  ROWBOAT,
  type ParasolSpec,
  type RockPoolSpec,
} from "@/game/world/beach/layout";
import { HILLS } from "@/game/world/beach/sites";
import { bridgeDeckHeight } from "@/game/world/props";
import { propMaterial } from "../../lib/materials";
import { Bouncer, Step } from "../../world/Climbables";
import {
  buildBeachBall,
  buildBeachHut,
  buildLighthouse,
  buildParasol,
  buildPier,
  buildRockPool,
  buildRowboat,
  buildSandcastle,
  HUT_SIZE,
  LIGHTHOUSE_HEIGHT,
  PARASOL_TOP,
  ROWBOAT_FLOOR,
} from "./models";

// ---------------------------------------------------------------------------
// The pier
// ---------------------------------------------------------------------------

const DECK_HALF_THICKNESS = 0.15;

/** The wooden pier over the lagoon: a level deck with a rope rail on both sides and across the far end. */
function Pier() {
  const geometry = useMemo(() => buildPier(PIER), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const deck = bridgeDeckHeight(PIER, 0);
  const half = PIER.length / 2;
  const railX = PIER.width / 2 - 0.14;
  return (
    <RigidBody type="fixed" colliders={false} position={[PIER.x, 0, PIER.z]} rotation={[0, PIER.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CuboidCollider args={[PIER.width / 2, DECK_HALF_THICKNESS, half]} position={[0, deck - DECK_HALF_THICKNESS, 0]} />
      {/* Rails keep little bunnies from tumbling into the water. */}
      <CuboidCollider args={[0.1, 0.55, half]} position={[-railX, deck + 0.6, 0]} />
      <CuboidCollider args={[0.1, 0.55, half]} position={[railX, deck + 0.6, 0]} />
      <CuboidCollider args={[PIER.width / 2, 0.55, 0.1]} position={[0, deck + 0.6, half - 0.3]} />
    </RigidBody>
  );
}

// ---------------------------------------------------------------------------
// The lighthouse
// ---------------------------------------------------------------------------

const lighthouseHill = HILLS[0];
/** The door looks across the hilltop, where a star is waiting. */
const LIGHTHOUSE_YAW = Math.atan2(lighthouseHill.x - LIGHTHOUSE.x, lighthouseHill.z - LIGHTHOUSE.z);

function Lighthouse() {
  const geometry = useMemo(() => buildLighthouse(LIGHTHOUSE.radius), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={[LIGHTHOUSE.x, LIGHTHOUSE.y - 0.1, LIGHTHOUSE.z]}
      rotation={[0, LIGHTHOUSE_YAW, 0]}
    >
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[LIGHTHOUSE_HEIGHT / 2, LIGHTHOUSE.radius]} position={[0, LIGHTHOUSE_HEIGHT / 2, 0]} />
    </RigidBody>
  );
}

// ---------------------------------------------------------------------------
// Milo's beach hut
// ---------------------------------------------------------------------------

function BeachHut() {
  const geometry = useMemo(() => buildBeachHut(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const { floor, width, depth, back, wall, porch } = HUT_SIZE;
  const front = depth / 2 - back;
  const floorDepth = depth + porch + 0.2;
  const floorMiddle = front + porch - floorDepth / 2;
  const cabinHalfHeight = (wall + 1.05) / 2;
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y - 0.05, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {/* The floor and its porch: low enough to walk straight onto. */}
      <CuboidCollider args={[(width + 0.5) / 2, 0.3, floorDepth / 2]} position={[0, floor - 0.3, floorMiddle]} />
      <CuboidCollider args={[width / 2, cabinHalfHeight, depth / 2]} position={[0, floor + cabinHalfHeight, -back]} />
      {/* The two steps up to the porch. */}
      <CuboidCollider args={[0.65, 0.15, 0.21]} position={[0, floor - 0.105 - 0.15, front + porch + 0.26]} />
      <CuboidCollider args={[0.65, 0.15, 0.21]} position={[0, floor - 0.22 - 0.15, front + porch + 0.6]} />
    </RigidBody>
  );
}

// ---------------------------------------------------------------------------
// Parasols, the rowing boat and the rock pools
// ---------------------------------------------------------------------------

function Parasol({ spec }: { spec: ParasolSpec }) {
  const geometry = useMemo(() => buildParasol(spec.tint), [spec.tint]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const halfHeight = PARASOL_TOP[1] / 2;
  return (
    <RigidBody type="fixed" colliders={false} position={[spec.x, spec.y, spec.z]} rotation={[0, spec.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {/* Only the pole is solid: Milo can sit in the shade. */}
      <CylinderCollider args={[halfHeight, 0.1]} position={[PARASOL_TOP[0] * 0.3, halfHeight, 0]} />
    </RigidBody>
  );
}

function Rowboat() {
  const geometry = useMemo(() => buildRowboat(ROWBOAT), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const half = ROWBOAT.length / 2;
  const beam = ROWBOAT.width / 2;
  // Solid up to its wooden floor, so Milo can hop in and stand in the boat.
  const halfHeight = ROWBOAT_FLOOR / 2 + 0.1;
  const y = ROWBOAT_FLOOR - halfHeight;
  return (
    <RigidBody type="fixed" colliders={false} position={[ROWBOAT.x, ROWBOAT.y - 0.04, ROWBOAT.z]} rotation={[0, ROWBOAT.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CuboidCollider args={[beam * 0.8, halfHeight, half * 0.72]} position={[0, y, -half * 0.26]} />
      {/* The bow is narrower. */}
      <CuboidCollider args={[beam * 0.48, halfHeight, half * 0.2]} position={[0, y, half * 0.66]} />
    </RigidBody>
  );
}

function RockPool({ pool }: { pool: RockPoolSpec }) {
  const geometry = useMemo(() => buildRockPool(pool), [pool]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // No collider: a puddle is for splashing through.
  return <mesh geometry={geometry} material={propMaterial} position={[pool.x, pool.y, pool.z]} castShadow receiveShadow />;
}

/**
 * Everything hand-placed that only Seashell Bay has: the pier, the lighthouse,
 * sandcastle steps, giant beach balls, Milo's beach hut, parasols, a rowing
 * boat and the rock pools.
 */
export function BeachProps() {
  return (
    <>
      <Pier />
      <Lighthouse />
      {CASTLE_STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildSandcastle} />
      ))}
      {BEACH_BALLS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildBeachBall} />
      ))}
      <BeachHut />
      {PARASOLS.map((spec) => (
        <Parasol key={spec.id} spec={spec} />
      ))}
      <Rowboat />
      {ROCK_POOLS.map((pool) => (
        <RockPool key={pool.id} pool={pool} />
      ))}
    </>
  );
}
