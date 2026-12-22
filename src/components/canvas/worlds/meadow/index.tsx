"use client";

import { useMemo } from "react";
import { getScenery } from "@/game/world/meadow/scenery";
import { BoulderColliders, TrunkColliders } from "../../world/Colliders";
import type { WorldView } from "../types";
import { Decor } from "./Decor";
import { Geese } from "./Geese";
import { Leaffall } from "./Leaffall";
import { MEADOW_LOOK } from "./look";
import { MAPLE_TRUNK } from "./models";
import { MeadowProps } from "./Props";
import { Trees } from "./Trees";

function Scenery() {
  return (
    <>
      <Trees />
      <Decor />
      <Geese />
      <Leaffall />
    </>
  );
}

function Solids() {
  const { maples, appleTrees, rocks } = getScenery();
  // A young maple has a much thinner trunk than an old one.
  const trunks = useMemo(
    () => [...maples.map((maple) => ({ x: maple.x, y: maple.y, z: maple.z, scale: maple.scale * MAPLE_TRUNK[maple.kind] })), ...appleTrees],
    [maples, appleTrees],
  );
  const boulders = useMemo(() => rocks.filter((rock) => rock.solid), [rocks]);
  return (
    <>
      <TrunkColliders trees={trunks} />
      <BoulderColliders rocks={boulders} />
      <MeadowProps />
    </>
  );
}

/** Maple Meadow: an autumn island of red and gold maples, pumpkins and hay, with a windmill on its hill. */
export const MEADOW_VIEW: WorldView = { look: MEADOW_LOOK, Scenery, Solids };
