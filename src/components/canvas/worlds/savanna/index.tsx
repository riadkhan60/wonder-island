"use client";

import { useMemo } from "react";
import { getScenery, TREE_TRUNK } from "@/game/world/savanna/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Birds } from "./Birds";
import { Decor } from "./Decor";
import { SAVANNA_LOOK } from "./look";
import { SavannaProps } from "./Props";
import { Trees } from "./Trees";

/** The trunk posts are 0.3 wide for a tree of scale 1; each kind of trunk is scaled to its own thickness. */
const POST = 0.3;

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Birds />
    </>
  );
}

function Solids() {
  const { trees, groveTrees, rocks } = getScenery();
  // A baobab's trunk is fat; an acacia's and a palm's are slim.
  const trunks = useMemo(
    () => [...trees, ...groveTrees].map((tree) => ({ x: tree.x, y: tree.y, z: tree.z, scale: (tree.scale * TREE_TRUNK[tree.kind]) / POST })),
    [trees, groveTrees],
  );
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trunks} />
      <BoulderColliders rocks={boulders} />
      <SavannaProps />
    </>
  );
}

/**
 * Sunny Savanna: the biggest island of all, golden grass from shore to shore,
 * with a watering hole, a river, a great flat-topped rock and five friendly
 * savanna animals.
 */
export const SAVANNA_VIEW: WorldView = { look: SAVANNA_LOOK, Scenery, Solids };
