"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/valley/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Bubbles } from "./Bubbles";
import { Decor } from "./Decor";
import { TrailFootprints } from "./Footprints";
import { VALLEY_LOOK } from "./look";
import { TREE_TRUNK } from "./models";
import { ValleyProps } from "./Props";
import { Pterosaurs } from "./Pterosaurs";
import { Trees } from "./Trees";

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <TrailFootprints />
      <Pterosaurs />
      <Bubbles />
    </>
  );
}

function Solids() {
  const { trees, groveTrees, rocks } = getScenery();
  // A cycad's stump is stout; a palm's trunk is slim.
  const trunks = useMemo(
    () => [...trees, ...groveTrees].map((tree) => ({ x: tree.x, y: tree.y, z: tree.z, scale: tree.scale * TREE_TRUNK[tree.kind] })),
    [trees, groveTrees],
  );
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trunks} />
      <BoulderColliders rocks={boulders} />
      <ValleyProps />
    </>
  );
}

/**
 * Dino Valley: a green island twice as big as the others, with a river, a
 * lake, a mountain that blows bubbles, and five friendly dinosaurs.
 */
export const VALLEY_VIEW: WorldView = { look: VALLEY_LOOK, Scenery, Solids };
