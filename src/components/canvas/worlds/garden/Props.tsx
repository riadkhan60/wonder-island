"use client";

import { BRIDGES, DEWDROPS, LANDING_POTS, LILY_PADS, STAIR_POTS } from "@/game/world/garden/layout";
import { Model } from "../../lib/Model";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildGiantDewdrop, buildLandmarks, buildLilyPad, buildPotStep, buildSilkBridge } from "./landmarks";
import { buildSolids } from "./solids";

/**
 * Everything that stands once in Dewdrop Garden: the still landmarks in one
 * go, what stops Milo among them, and the things to climb, cross and bounce
 * on, which bring their own solids.
 */
export function GardenProps() {
  return (
    <>
      <Model build={buildLandmarks} />
      <SolidBodies build={buildSolids} />
      {[...STAIR_POTS, ...LANDING_POTS].map((step) => (
        <Step key={step.id} step={step} build={buildPotStep} />
      ))}
      {LILY_PADS.map((step) => (
        <Step key={step.id} step={step} build={buildLilyPad} />
      ))}
      {DEWDROPS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildGiantDewdrop} />
      ))}
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} build={buildSilkBridge} />
      ))}
    </>
  );
}
