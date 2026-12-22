"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/forest/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Bridges } from "./Bridges";
import { Butterflies } from "./Butterflies";
import { Decor } from "./Decor";
import { FOREST_LOOK } from "./look";
import { ForestProps } from "./Props";
import { Rainbow } from "./Rainbow";
import { Trees } from "./Trees";

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Butterflies />
      <Rainbow />
    </>
  );
}

function Solids() {
  const { trees, rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trees} />
      <BoulderColliders rocks={boulders} />
      <Bridges />
      <ForestProps />
    </>
  );
}

/** Rainbow Forest: a green island with a river, blossom trees, butterflies and a rainbow. */
export const FOREST_VIEW: WorldView = { look: FOREST_LOOK, Scenery, Solids };
