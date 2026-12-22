"use client";

import { useMemo } from "react";
import { getScenery, TREE_TRUNK } from "@/game/world/jungle/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { Falls } from "./Falls";
import { JUNGLE_LOOK } from "./look";
import { Parrots } from "./Parrots";
import { JungleProps } from "./Props";
import { Trees } from "./Trees";

/** The trunk posts are 0.3 wide for a tree of scale 1; each kind of trunk is scaled to its own thickness. */
const POST = 0.3;

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Falls />
      <Parrots />
    </>
  );
}

function Solids() {
  const { trees, ringPalms, rocks } = getScenery();
  // A jungle tree's trunk is stout; a palm's and a banana plant's are slim.
  const trunks = useMemo(
    () => [...trees, ...ringPalms].map((tree) => ({ x: tree.x, y: tree.y, z: tree.z, scale: (tree.scale * TREE_TRUNK[tree.kind]) / POST })),
    [trees, ringPalms],
  );
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trunks} />
      <BoulderColliders rocks={boulders} />
      <JungleProps />
    </>
  );
}

/**
 * Jungle Falls: a big green island where a waterfall leaps off a high
 * plateau into a plunge pool, a river winds to the sea under two rope
 * bridges, and five friendly jungle animals live in their clearings.
 */
export const JUNGLE_VIEW: WorldView = { look: JUNGLE_LOOK, Scenery, Solids };
