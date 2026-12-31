"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { BAOBAB, BRIDGES, DRUMS, EAST_ROCKS, HOLE_STONES, HOME, MUD_POOL, SOUTH_ROCKS, TERMITE_TOWERS } from "@/game/world/savanna/layout";
import { terrainHeight } from "@/game/world/savanna/terrain";
import type { BridgeColors } from "../../lib/bridge";
import { propMaterial } from "../../lib/materials";
import { standsHere } from "../../lib/standing";
import { WOOD } from "../../lib/palette";
import { RockMesh } from "../../upgrades/RockMesh";
import type { Drawn } from "../../upgrades/useRugged";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { buildBaobab, buildDrum, buildHoleStone, buildHut, buildMudPool, buildRockPile, buildTermiteTower, HUT_HEIGHT, HUT_WALL } from "./models";
import { BRIDGE_KNOBS, TREES } from "./palette";
import { buildTableStone } from "./tableRock";

/** Plain planks, with a knob in the colour of one of the five savanna friends on every post. */
const SAVANNA_BRIDGE: BridgeColors = {
  plank: (index) => (index % 2 === 0 ? WOOD.plank : WOOD.plankDark),
  knob: (index) => BRIDGE_KNOBS[index % BRIDGE_KNOBS.length],
};

const ROCK_STEPS = [...SOUTH_ROCKS, ...EAST_ROCKS];

function GrassHut() {
  const geometry = useMemo(() => buildHut(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RigidBody type="fixed" colliders={false} position={[HOME.x, HOME.y, HOME.z]} rotation={[0, HOME.yaw, 0]}>
      <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[HUT_HEIGHT / 2, HUT_WALL]} position={[0, HUT_HEIGHT / 2 - 0.3, 0]} />
    </RigidBody>
  );
}

/** The big old baobab: Milo walks round its fat trunk. */
function BigBaobab() {
  // Drawn on its own, it takes the green of the savanna's trees from the start.
  const geometry = useMemo(() => buildBaobab(BAOBAB, TREES[0]), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const trunkHeight = BAOBAB.height * 0.5;
  return (
    <RigidBody type="fixed" colliders={false} position={[BAOBAB.x, BAOBAB.y - 0.05, BAOBAB.z]} rotation={[0, BAOBAB.yaw, 0]}>
      <mesh ref={standsHere} geometry={geometry} material={propMaterial} castShadow receiveShadow />
      <CylinderCollider args={[trunkHeight / 2, BAOBAB.trunkRadius]} position={[0, trunkHeight / 2 - 0.3, 0]} />
    </RigidBody>
  );
}

/** It lies on the ground wherever that is, and throws no shadow. */
const ON_THE_SLOPES: Drawn = { ground: terrainHeight, casts: false };

/** The stone on the slopes of Table Rock. Milo walks on the ground just under it. */
function TableStone() {
  const geometry = useMemo(() => buildTableStone(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <RockMesh geometry={geometry} drawn={ON_THE_SLOPES} material={propMaterial} receiveShadow />;
}

/** Ellie's mud pool is soft: Milo and the calves walk right in. */
function MudPool() {
  const geometry = useMemo(() => buildMudPool(MUD_POOL.radius), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} position={[MUD_POOL.x, MUD_POOL.y - 0.02, MUD_POOL.z]} receiveShadow />;
}

/** The termite towers stand together, north of Mika. They are taller than Milo can jump, so he walks round them. */
function TermiteTowers() {
  const geometries = useMemo(() => TERMITE_TOWERS.map((tower) => buildTermiteTower(tower)), []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  return (
    <RigidBody type="fixed" colliders={false}>
      {TERMITE_TOWERS.map((tower, i) => (
        <group key={tower.id} position={[tower.x, tower.y, tower.z]}>
          <mesh geometry={geometries[i]} material={propMaterial} castShadow receiveShadow />
          <CylinderCollider args={[tower.height / 2, tower.radius * 0.88]} position={[0, tower.height / 2 - 0.2, 0]} />
        </group>
      ))}
    </RigidBody>
  );
}

/**
 * Everything hand-placed that only Sunny Savanna has: two bridges, piles of
 * flat rocks to climb, stepping stones in the watering hole, big drums to
 * bounce on, Milo's grass hut, the big baobab, Ellie's mud pool and the
 * termite towers.
 */
export function SavannaProps() {
  return (
    <>
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} colors={SAVANNA_BRIDGE} />
      ))}
      {ROCK_STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildRockPile} />
      ))}
      {HOLE_STONES.map((step) => (
        <Step key={step.id} step={step} build={buildHoleStone} />
      ))}
      {DRUMS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildDrum} />
      ))}
      <GrassHut />
      <BigBaobab />
      <MudPool />
      <TableStone />
      <TermiteTowers />
    </>
  );
}
