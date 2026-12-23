"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { BRIDGES, JUMPING_CLOTHS, SHOW_DRUMS } from "@/game/world/funfair/layout";
import { propMaterial, roadMaterial, signMaterial } from "../../lib/materials";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { joined, type Built } from "./kit";
import { buildCloth, buildDrum, buildJetty, PLACES } from "./landmarks";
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

/** Things of the fair that are seen together, built where they stand: what is lit by the evening sun, what glows by itself, and what lies flat on the ground. */
export function Standing({ build }: { build: () => Built }) {
  const { solid, glow, flat } = useBuilt(build);
  return (
    <>
      {solid && <mesh geometry={solid} material={propMaterial} castShadow receiveShadow />}
      {glow && <mesh geometry={glow} material={signMaterial} />}
      {flat && <mesh geometry={flat} material={roadMaterial} receiveShadow />}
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
      {Object.entries(PLACES).map(([name, build]) => (
        <Standing key={name} build={build} />
      ))}
      <SolidBodies build={buildSolids} />
      {SHOW_DRUMS.map((step) => (
        <Step key={step.id} step={step} build={buildDrum} />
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
