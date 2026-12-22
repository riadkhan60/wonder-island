"use client";

import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { runtime } from "@/game/state/runtime";
import { BRIDGE, GIANT_PUMPKINS, HAY_STEPS, HOME, LEAF_PILES, PUMPKIN_CART, SCARECROW, WINDMILL } from "@/game/world/meadow/layout";
import { getScenery } from "@/game/world/meadow/scenery";
import type { BridgeColors } from "../../lib/bridge";
import { propMaterial } from "../../lib/materials";
import { WOOD } from "../../lib/palette";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { BoulderColliders } from "../../world/Colliders";
import {
  BALE,
  buildHayStack,
  buildLeafPile,
  buildPumpkinCart,
  buildPumpkinHouse,
  buildScarecrow,
  buildWindmill,
  buildWindmillSails,
  cartBed,
  GIANT_PUMPKIN_HEIGHT,
  HOUSE_HEIGHT,
  SCARECROW_HEIGHT,
  windmillHub,
  WINDMILL_HEIGHT,
} from "./models";
import { MAPLES } from "./palette";

// ---------------------------------------------------------------------------
// The bridge over the brook
// ---------------------------------------------------------------------------

/** Plain planks, with a knob in an autumn colour on every post. */
const MEADOW_BRIDGE: BridgeColors = {
  plank: (index) => (index % 2 === 0 ? WOOD.plank : WOOD.plankDark),
  knob: (index) => MAPLES[(index * 2) % MAPLES.length],
};

// ---------------------------------------------------------------------------
// The windmill
// ---------------------------------------------------------------------------

/** How fast the sails go round, in radians a second: slow enough to count them. */
const SAIL_SPEED = 0.42;

function Windmill() {
  const tower = useMemo(() => buildWindmill(WINDMILL.radius), []);
  const sails = useMemo(() => buildWindmillSails(), []);
  useEffect(
    () => () => {
      tower.dispose();
      sails.dispose();
    },
    [tower, sails],
  );
  const hub = useMemo(() => windmillHub(WINDMILL.radius), []);
  const turning = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (turning.current) turning.current.rotation.z = -runtime.time * SAIL_SPEED;
  });
  return (
    <RigidBody type="fixed" colliders={false} position={[WINDMILL.x, WINDMILL.y - 0.1, WINDMILL.z]} rotation={[0, WINDMILL.yaw, 0]}>
      <mesh geometry={tower} material={propMaterial} castShadow receiveShadow />
      <mesh ref={turning} geometry={sails} material={propMaterial} position={hub} castShadow />
      <CylinderCollider args={[WINDMILL_HEIGHT / 2, WINDMILL.radius]} position={[0, WINDMILL_HEIGHT / 2, 0]} />
    </RigidBody>
  );
}

// ---------------------------------------------------------------------------
// The scarecrow, the pumpkin house and the cart
// ---------------------------------------------------------------------------

function Scarecrow() {
  const geometry = useMemo(() => buildScarecrow(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[SCARECROW.x, SCARECROW.y, SCARECROW.z]} rotation={[0, SCARECROW.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      {/* Only his post and his straw middle are solid: Milo can walk under his arms. */}
      <CylinderCollider args={[SCARECROW_HEIGHT / 2, 0.3]} position={[0, SCARECROW_HEIGHT / 2, 0]} />
    </RigidBody>
  );
}

function PumpkinHouse() {
  const geometry = useMemo(() => buildPumpkinHouse(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[HOUSE_HEIGHT / 2, HOME.radius]} position={[0, HOUSE_HEIGHT / 2, 0]} />
    </RigidBody>
  );
}

function PumpkinCart() {
  const geometry = useMemo(() => buildPumpkinCart(PUMPKIN_CART), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const bed = cartBed(PUMPKIN_CART);
  // The load is heaped higher than the boards.
  const loadTop = bed.top + 0.5;
  const shafts = PUMPKIN_CART.length - bed.length;
  return (
    <RigidBody type="fixed" colliders={false} position={[PUMPKIN_CART.x, PUMPKIN_CART.y, PUMPKIN_CART.z]} rotation={[0, PUMPKIN_CART.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CuboidCollider args={[bed.width / 2 + 0.2, loadTop / 2, bed.length / 2]} position={[0, loadTop / 2, bed.middle]} />
      {/* The shafts in front are low. */}
      <CuboidCollider args={[bed.width / 2 - 0.1, 0.22, shafts / 2]} position={[0, 0.22, bed.middle + bed.length / 2 + shafts / 2]} />
    </RigidBody>
  );
}

// ---------------------------------------------------------------------------
// Bales and giant pumpkins: drawn with the rest of the scenery, solid here
// ---------------------------------------------------------------------------

function BaleColliders() {
  const { bales } = getScenery();
  return (
    <RigidBody type="fixed" colliders={false}>
      {bales.map((bale, i) => (
        // A drum lying on its side, along the same line as the bale that is drawn.
        <CylinderCollider
          key={i}
          args={[(BALE.length / 2) * bale.scale, BALE.radius * bale.scale]}
          position={[bale.x, bale.y + (BALE.radius - 0.06) * bale.scale, bale.z]}
          rotation={[0, bale.yaw, Math.PI / 2]}
        />
      ))}
    </RigidBody>
  );
}

const PUMPKIN_BOULDERS = GIANT_PUMPKINS.map((pumpkin) => ({
  x: pumpkin.x,
  y: pumpkin.y,
  z: pumpkin.z,
  scale: pumpkin.radius,
  squash: GIANT_PUMPKIN_HEIGHT,
}));

/**
 * Everything hand-placed that only Maple Meadow has: the bridge, the windmill,
 * the scarecrow, Milo's pumpkin house, a cart of pumpkins, stacks of hay to
 * climb and piles of leaves to jump in.
 */
export function MeadowProps() {
  return (
    <>
      <ArchedBridge bridge={BRIDGE} colors={MEADOW_BRIDGE} />
      <Windmill />
      <Scarecrow />
      <PumpkinHouse />
      <PumpkinCart />
      {HAY_STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildHayStack} />
      ))}
      {LEAF_PILES.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildLeafPile} />
      ))}
      <BaleColliders />
      <BoulderColliders rocks={PUMPKIN_BOULDERS} />
    </>
  );
}
