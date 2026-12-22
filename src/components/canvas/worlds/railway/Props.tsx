"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { BRIDGES, MAILBAGS, STEPS } from "@/game/world/railway/layout";
import { propMaterial } from "../../lib/materials";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildLandmarks, buildMailbags, buildTrunks, buildTunnelHill, buildViaduct } from "./landmarks";
import { buildSolids } from "./solids";

/** One model of the railway, built where it stands on the island already. What stops Milo at it is among the solids below. */
function Model({ build }: { build: () => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={propMaterial} castShadow receiveShadow />;
}

/**
 * Everything that stands once at Whistle Junction: the still landmarks, drawn
 * in one go; the hill with the tunnel through it; what stops Milo among them;
 * and the things to climb and cross, which bring their own solids: the piles
 * of trunks, the mailbags and the viaduct. The hands of the station clock,
 * the turntable and everything on the rails are drawn with what moves them.
 */
export function RailwayProps() {
  return (
    <>
      <Model build={buildLandmarks} />
      <Model build={buildTunnelHill} />
      <SolidBodies build={buildSolids} />
      {STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildTrunks} />
      ))}
      {MAILBAGS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildMailbags} />
      ))}
      <ArchedBridge bridge={BRIDGES[0]} build={buildViaduct} />
    </>
  );
}
