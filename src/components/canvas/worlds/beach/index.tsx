"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/beach/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { Gulls } from "./Gulls";
import { BEACH_LOOK } from "./look";
import { BeachProps } from "./Props";
import { Trees } from "./Trees";

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Gulls />
    </>
  );
}

function Solids() {
  const { palms, rocks } = getScenery();
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={palms} />
      <BoulderColliders rocks={boulders} />
      <BeachProps />
    </>
  );
}

/** Seashell Bay: a sunny island of sand and palms around a warm lagoon, with a pier and a lighthouse. */
export const BEACH_VIEW: WorldView = { look: BEACH_LOOK, Scenery, Solids };
