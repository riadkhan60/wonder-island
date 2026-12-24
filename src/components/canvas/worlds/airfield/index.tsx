"use client";

import type { WorldView } from "../types";
import { GroundPaint } from "./GroundPaint";
import { WorldGarden, WorldGardenGround } from "./Lagoon";
import { AIRFIELD_LOOK } from "./look";
import { AirfieldProps } from "./Props";

/** What is drawn outside the physics world: the paint on the ground and the lawns of the World Garden. */
function Scenery() {
  return (
    <>
      <GroundPaint />
      <WorldGarden />
    </>
  );
}

/** What stands inside the physics world. */
function Solids() {
  return (
    <>
      <WorldGardenGround />
      <AirfieldProps />
    </>
  );
}

/**
 * Skylark Airfield: a long green island on a bright day, with a runway across
 * its middle, two round hangars that are open at both ends, and to the north a
 * map of the world laid out in a lagoon.
 */
export const AIRFIELD_VIEW: WorldView = { look: AIRFIELD_LOOK, Scenery, Solids };
