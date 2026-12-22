"use client";

import { GatePieces } from "./GatePieces";
import { JumpPieces } from "./JumpPieces";
import { ParkPieces } from "./ParkPieces";
import { PostPieces } from "./PostPieces";
import { SkittlePieces } from "./SkittlePieces";

/** The pieces of the five driving games played in Turbo Canyon besides the Cup, each shown only while its game is on. */
export function GamePieces() {
  return (
    <>
      <GatePieces />
      <JumpPieces />
      <PostPieces />
      <ParkPieces />
      <SkittlePieces />
    </>
  );
}
