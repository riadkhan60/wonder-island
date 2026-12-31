"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/town/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import { Flock } from "../../world/Flock";
import type { WorldView } from "../types";
import { BuildingGames } from "./BuildingGames";
import { Decor } from "./Decor";
import { GamePieces } from "./GamePieces";
import { TOWN_LOOK } from "./look";
import { TownProps } from "./Props";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";
import { TownDigger } from "./TownDigger";

/** What is drawn on the island outside the physics world: the paint on the ground, what grows and lies about, the digger, and what the six games are played with. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
      <Flock over="town" />
      <TownDigger />
      <GamePieces />
    </>
  );
}

/**
 * What stands on the island inside the physics world: the trees, the builders' things and the boulders Milo bumps
 * into, and the landmarks with what stops him at each; and the running of the games and the digger, each frame before
 * Milo's own.
 */
function Solids() {
  const { rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <TownProps />
      <BuildingGames />
    </>
  );
}

/**
 * Builder's Town: a new town going up on a green island, with paved streets,
 * a square and its fountain, six half-built houses, a quarry under a sand
 * hill, a tower crane, a weighbridge, a ramp run, a new road over three
 * ditches, and Bea's pond with a stream running from it to the sea.
 */
export const TOWN_VIEW: WorldView = { look: TOWN_LOOK, Scenery, Solids };
