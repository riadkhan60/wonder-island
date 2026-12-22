"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/garden/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { Flyers } from "./Flyers";
import { GamePieces } from "./GamePieces";
import { GardenGames } from "./GardenGames";
import { GARDEN_LOOK } from "./look";
import { GardenProps } from "./Props";
import { buildScenerySolids } from "./solids";

/** What is drawn outside the physics world: what grows, the dragonflies, and what the games are played with. */
function Scenery() {
  return (
    <>
      <Decor />
      <Flyers />
      <GamePieces />
    </>
  );
}

/** What stands inside the physics world, and the running of the games and of Shimmer, each frame before Milo's own. */
function Solids() {
  const { rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <GardenProps />
      <GardenGames />
    </>
  );
}

/**
 * Dewdrop Garden: a garden just after sunrise seen from a bug's height, with
 * flowers as tall as towers, a teapot to live in, a flowerpot village, a pond
 * with lily pads, a silk bridge and a vegetable patch, and leaves to land on
 * from Shimmer's back.
 */
export const GARDEN_VIEW: WorldView = { look: GARDEN_LOOK, Scenery, Solids };
