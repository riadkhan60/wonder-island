"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/harbour/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { HARBOUR_LOOK } from "./look";
import { HarbourProps } from "./Props";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";

/** What is drawn outside the physics world: the road, and what grows and lies about. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
    </>
  );
}

/** What stands inside the physics world: the trees, the cargo and the boulders, and the buildings and decks with what stops Milo at each. */
function Solids() {
  const boulders = useMemo(() => getScenery().rocks.filter((rock) => rock.solid), []);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <HarbourProps />
    </>
  );
}

/**
 * Puffin Harbour: a ring of green land round a wide bay, with stone quays, a
 * clock tower, a shop and a market in the south, painted cottages on a hill,
 * a boatyard in the east, a chart room and Marnie's burrow in the west, a
 * drawbridge over the harbour mouth, and five jetties for Milo's boat.
 */
export const HARBOUR_VIEW: WorldView = { look: HARBOUR_LOOK, Scenery, Solids };
