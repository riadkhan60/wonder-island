"use client";

import { BridgePieces } from "./BridgePieces";
import { CranePieces } from "./CranePieces";
import { DigPieces } from "./DigPieces";
import { PipePieces } from "./PipePieces";
import { RampPieces } from "./RampPieces";
import { ScalePieces } from "./ScalePieces";

/**
 * Everything the town's six games are played with, each drawn where its
 * game has it this frame: the quarry's sand pile and truck, the crane and
 * its blocks, the new road's ditches and planks, the weighbridge's beam and
 * pans, the ramp's board and barrel, and the pipe yard's tiles and water.
 * The parts of a machine that are there between games too (the pile and the
 * truck, the crane's jib and hook, the scale's beam and pans, the ramp's
 * board and barrel) are drawn at rest then.
 */
export function GamePieces() {
  return (
    <>
      <DigPieces />
      <CranePieces />
      <BridgePieces />
      <ScalePieces />
      <RampPieces />
      <PipePieces />
    </>
  );
}
