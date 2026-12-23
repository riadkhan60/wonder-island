"use client";

import type { WorldView } from "../types";
import { SolidBodies } from "../../world/Colliders";
import { BenchPieces } from "./BenchPieces";
import { CityGames } from "./CityGames";
import { Decor } from "./Decor";
import { LetterTube } from "./LetterTube";
import { CITY_LOOK } from "./look";
import { Machinery } from "./Machinery";
import { CityProps } from "./Props";
import { HoverField } from "./HoverField";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";

/** What is drawn outside the physics world. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Machinery />
      <Decor />
      <LetterTube />
      <CityGames />
      <BenchPieces />
      <HoverField />
    </>
  );
}

/** What stands inside the physics world: the buildings, with what stops Milo at each, and what stops him at the trees and the odds and ends. */
function Solids() {
  return (
    <>
      <CityProps />
      <SolidBodies build={buildScenerySolids} />
    </>
  );
}

/**
 * Cogwheel City: a small round city of copper, cream and teal glass where big
 * gears turn slowly, with a canal through the middle of it, an avenue up to
 * Switch Square, a lamp tower at the north end and a race road all the way
 * round for racers that float.
 */
export const CITY_VIEW: WorldView = { look: CITY_LOOK, Scenery, Solids };
