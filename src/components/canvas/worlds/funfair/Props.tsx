"use client";

import { RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { BRIDGES, JUMPING_CLOTHS, SHOW_DRUMS } from "@/game/world/funfair/layout";
import { propMaterial, roadMaterial } from "../../lib/materials";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, StepCollider } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { glowMaterial } from "./glow";
import { gathered, joined, type Built } from "./kit";
import { buildCloth, buildJetty, PLACES } from "./landmarks";
import { nearPartsShaded } from "./shade";
import { buildSolids } from "./solids";

/** The parts of something built, joined up, and let go of when it is no longer drawn. */
export function useBuilt(build: () => Built): { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; flat: THREE.BufferGeometry | null } {
  const parts = useMemo(() => joined(build()), [build]);
  useEffect(
    () => () => {
      for (const geometry of [parts.solid, parts.glow, parts.flat]) geometry?.dispose();
    },
    [parts],
  );
  return parts;
}

/** The places of the fair, each built where it stands: what is lit by the evening sun one place at a time, and what glows by itself or lies flat on the ground all together. */
function Places() {
  const { solids, glow, flat } = useMemo(() => gathered(Object.values(PLACES).map((build) => build())), []);
  useEffect(
    () => () => {
      for (const geometry of [...solids, glow, flat]) geometry?.dispose();
    },
    [solids, glow, flat],
  );
  return (
    <>
      {solids.map((solid) => (
        <mesh key={solid.uuid} ref={nearPartsShaded} geometry={solid} material={propMaterial} castShadow receiveShadow />
      ))}
      <mesh geometry={glow!} material={glowMaterial} />
      <mesh geometry={flat!} material={roadMaterial} receiveShadow />
    </>
  );
}

/**
 * Everything at Lantern Fair that stands still, and what stops Milo at each:
 * the helter-skelter, the tents, the stands of the wheel and the carousel, the
 * stage, the coaster's frame, the bats' house; the show drums to hop up, the
 * jumping cloth, and the jetty out over the lake.
 */
export function FairProps() {
  return (
    <>
      <Places />
      <SolidBodies build={buildSolids} />
      {/* The show drums are drawn with the carousel beside them. */}
      {SHOW_DRUMS.map((step) => (
        <RigidBody key={step.id} type="fixed" colliders={false} position={[step.x, step.y, step.z]}>
          <StepCollider step={step} />
        </RigidBody>
      ))}
      {JUMPING_CLOTHS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildCloth} />
      ))}
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} build={buildJetty} />
      ))}
    </>
  );
}
