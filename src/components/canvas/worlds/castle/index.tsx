"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/castle/scenery";
import { BoulderColliders, SolidBodies } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { CASTLE_LOOK } from "./look";
import { CastleProps } from "./Props";
import { Roadway } from "./Roadway";
import { buildScenerySolids } from "./solids";

/** What is drawn outside the physics world: the roads and brooks, and what grows. */
function Scenery() {
  return (
    <>
      <Roadway />
      <Decor />
    </>
  );
}

/** What stands inside the physics world. */
function Solids() {
  const { rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <SolidBodies build={buildScenerySolids} />
      <BoulderColliders rocks={boulders} />
      <CastleProps />
    </>
  );
}

/**
 * Storybook Castle: a castle of honey-coloured stone in long afternoon light,
 * with banners, a library and a hall for stories, a moat with stepping stones,
 * a dragon's den, a hedge maze, and a riding course all the way round its park.
 */
export const CASTLE_VIEW: WorldView = { look: CASTLE_LOOK, Scenery, Solids };
