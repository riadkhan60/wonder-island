"use client";

import { BRIDGES, CUSHIONS, STEPS } from "@/game/world/town/layout";
import { Model } from "../../lib/Model";
import { ArchedBridge } from "../../world/ArchedBridge";
import { Bouncer, Step } from "../../world/Climbables";
import { SolidBodies } from "../../world/Colliders";
import { buildBrickStep, buildCushion, buildLandmarks, buildRoadBridge, FOOTBRIDGE_COLOURS } from "./landmarks";
import { buildSolids } from "./solids";

/**
 * Everything that stands once in Builder's Town: the still landmarks, drawn
 * in one go (the six half-built houses, Milo's hut, the digger's shed, Bea's
 * lodge and dam, the fountain, the crane's mast, the frames of the
 * weighbridge and the ramp, the fences and bollards of the new road, the
 * kerbs of the ramp's run and the boards round the pipe yard); what stops
 * Milo among them; and the things to climb and cross, which bring their own
 * solids: the brick steps, the bouncy cushion, the footbridge and the road
 * bridge. The parts of the machines that move (the crane's cab and jib, the
 * scale's beam, the ramp's board) are drawn with the games' pieces.
 */
export function TownProps() {
  return (
    <>
      <Model build={buildLandmarks} />
      <SolidBodies build={buildSolids} />
      {STEPS.map((step) => (
        <Step key={step.id} step={step} build={buildBrickStep} />
      ))}
      {CUSHIONS.map((spec) => (
        <Bouncer key={spec.id} spec={spec} build={buildCushion} />
      ))}
      <ArchedBridge bridge={BRIDGES[0]} colors={FOOTBRIDGE_COLOURS} />
      <ArchedBridge bridge={BRIDGES[1]} build={buildRoadBridge} />
    </>
  );
}
