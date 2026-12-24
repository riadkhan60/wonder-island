"use client";

import type { WorldView } from "../types";
import { Breeze } from "./Breeze";
import { Decor, DecorSolids } from "./Decor";
import { GroundPaint } from "./GroundPaint";
import { WorldGarden, WorldGardenGround } from "./Lagoon";
import { AIRFIELD_LOOK } from "./look";
import { AirfieldProps } from "./Props";

/** What is drawn outside the physics world: the paint on the ground, the lawns of the World Garden, what grows, and what the wind moves. */
function Scenery() {
  return (
    <>
      <GroundPaint />
      <WorldGarden />
      <Decor />
      <Breeze />
    </>
  );
}

/** What stands inside the physics world. */
function Solids() {
  return (
    <>
      <WorldGardenGround />
      <AirfieldProps />
      <DecorSolids />
    </>
  );
}

/**
 * Skylark Airfield: a long green island on a bright day, with a runway across
 * its middle, two round hangars that are open at both ends, and to the north a
 * map of the world laid out in a lagoon.
 */
export const AIRFIELD_VIEW: WorldView = { look: AIRFIELD_LOOK, Scenery, Solids };
