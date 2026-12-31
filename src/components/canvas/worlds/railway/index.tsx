"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/railway/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import { Flock } from "../../world/Flock";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { Engines } from "./Engines";
import { GamePieces } from "./GamePieces";
import { RAILWAY_LOOK } from "./look";
import { RailwayProps } from "./Props";
import { RailwayGames } from "./RailwayGames";
import { buildScenerySolids } from "./solids";
import { Trackway } from "./Trackway";

/** What is drawn on the island outside the physics world: the tracks, what grows and lies about, and everything that runs on the rails. */
function Scenery() {
  return (
    <>
      <Trackway />
      <Decor />
      <Flock over="railway" />
      <Engines />
      <GamePieces />
    </>
  );
}

/** What stands on the island inside the physics world, and the running of the engine and the games, each frame before Milo's own. */
function Solids() {
  const { rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <RailwayProps />
      <RailwayGames />
    </>
  );
}

/**
 * Whistle Junction: a little country railway on a green island, with two
 * loops of track right round it through a hill and over a viaduct, a station
 * and its clock tower, a goods yard, an engine shed and turntable, a signal
 * box and a branch line that forks to seven halts.
 */
export const RAILWAY_VIEW: WorldView = { look: RAILWAY_LOOK, Scenery, Solids };
