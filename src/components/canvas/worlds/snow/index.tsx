"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/snow/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Aurora } from "./Aurora";
import { Decor } from "./Decor";
import { SNOW_LOOK } from "./look";
import { SnowProps } from "./Props";
import { Snowfall } from "./Snowfall";
import { Trees } from "./Trees";

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Aurora />
      <Snowfall />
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
      <SnowProps />
    </>
  );
}

/** Snowflake Hills: a snowy island with a frozen lake, pines, falling snow and northern lights. */
export const SNOW_VIEW: WorldView = { look: SNOW_LOOK, Scenery, Solids };
