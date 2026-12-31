"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/harbour/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import { Flock } from "../../world/Flock";
import type { WorldView } from "../types";
import { BoatPieces } from "./BoatPieces";
import { Decor } from "./Decor";
import { HarbourGames } from "./HarbourGames";
import { HARBOUR_LOOK } from "./look";
import { HarbourProps } from "./Props";
import { QuayPieces } from "./QuayPieces";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";

/** What is drawn outside the physics world: the road, what grows and lies about, the boats, and what the six games are played with. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
      <Flock over="harbour" />
      <BoatPieces />
      <QuayPieces />
    </>
  );
}

/** What stands inside the physics world: the trees, the cargo and the boulders, the buildings and decks with what stops Milo at each, and the running of the games and the boat, each frame before Milo's own. */
function Solids() {
  const boulders = useMemo(() => getScenery().rocks.filter((rock) => rock.solid), []);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <HarbourProps />
      <HarbourGames />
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
