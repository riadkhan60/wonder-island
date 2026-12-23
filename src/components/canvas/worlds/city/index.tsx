"use client";

import type { WorldView } from "../types";
import { CITY_LOOK } from "./look";
import { Roadway } from "./Roadway";

/** What is drawn outside the physics world. */
function Scenery() {
  return <Roadway />;
}

/** What stands inside the physics world. */
function Solids() {
  return null;
}

/**
 * Cogwheel City: a small round city of copper, cream and teal glass where big
 * gears turn slowly, with a canal through the middle of it, an avenue up to
 * Switch Square, a lamp tower at the north end and a race road all the way
 * round for racers that float.
 */
export const CITY_VIEW: WorldView = { look: CITY_LOOK, Scenery, Solids };
