"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { GARAGE_HOUSE, HOME, MESAS, POST, RAMP, ROCK_ARCH, STEPS, TYRE_BOUNCERS, TYRE_WALLS } from "@/game/world/canyon/layout";
import type { Point3 } from "@/game/world/types";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial } from "../../lib/materials";
import { RockMesh } from "../../upgrades/RockMesh";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildBays, buildGantry, buildHayWall, buildPodiumBlock, buildRamp, buildTyreBouncer, buildTyreStack, GANTRY_PLACE, RAMP_RAIL } from "./furniture";
import { buildCaravan, buildGarage, buildKitDen, buildMesa, buildPostOffice, buildRockArch, buildVillage } from "./landmarks";
import { placeMesa, placeTyreStack } from "./placing";
import { buildSolids, DEN_PLACE } from "./solids";

/**
 * One model of the canyon. With a `spec` it is stood on that spot and turned
 * the way the spec looks; without one it was built where it stands on the
 * island already. What stops Milo at it is among the `Solids` below.
 */
function Model({ build, spec }: { build: () => THREE.BufferGeometry; spec?: Point3 & { yaw: number } }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <RockMesh
      geometry={geometry}
      material={propMaterial}
      position={spec ? [spec.x, spec.y, spec.z] : undefined}
      rotation={spec ? [0, spec.yaw, 0] : undefined}
      castShadow
      receiveShadow
    />
  );
}

/** The mesas round the shore and the stacks of tyres round the tight bends: many of each, so each kind is drawn in one go. */
function Repeated() {
  const mesa = useMemo(() => buildMesa(), []);
  const stack = useMemo(() => buildTyreStack(), []);
  useEffect(
    () => () => {
      mesa.dispose();
      stack.dispose();
    },
    [mesa, stack],
  );
  return (
    <>
      <Instanced geometry={mesa} material={sceneryMaterial} items={MESAS} place={placeMesa} castShadow receiveShadow />
      <Instanced geometry={stack} material={sceneryMaterial} items={TYRE_WALLS} place={placeTyreStack} castShadow receiveShadow />
    </>
  );
}

/**
 * Everything that stands once on Turbo Canyon, or in a row: the village with
 * its post office and mailboxes, the garage, Milo's caravan, the gantry over
 * the start line, the hay bales, the signs and posts of the car park, the
 * stacks of tyres, the rock arch, the mesas and the kits' den; and the things
 * to climb, which bring their own solids: the winners' podium, the jump ramp
 * and the two bouncy tyres. The giant cactus is drawn with the other cacti.
 */
export function CanyonProps() {
  return (
    <>
      <Model build={buildVillage} />
      <Model build={buildPostOffice} spec={POST} />
      <Model build={buildGarage} spec={GARAGE_HOUSE} />
      <Model build={buildCaravan} spec={HOME} />
      <Model build={buildGantry} spec={GANTRY_PLACE} />
      <Model build={buildHayWall} />
      <Model build={buildBays} />
      <Model build={buildRockArch} spec={ROCK_ARCH} />
      <Model build={buildKitDen} spec={DEN_PLACE} />
      <Repeated />
      <SolidBodies build={buildSolids} />
      {STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildPodiumBlock} />
      ))}
      <ArchedBridge bridge={RAMP} build={buildRamp} rail={RAMP_RAIL} />
      {TYRE_BOUNCERS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildTyreBouncer} />
      ))}
    </>
  );
}
