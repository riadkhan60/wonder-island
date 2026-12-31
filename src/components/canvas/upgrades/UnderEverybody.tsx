"use client";

import { useMemo } from "react";
import { Drawn } from "../chapter/Drawn";
import { useSceneWorld, useWorldLook } from "../lib/sceneWorld";
import { useUpgrades } from "../lib/useUpgrades";
import { shadeOn, SoftSpots } from "./softSpots";
import { floorOf, layEverybody, layMilo } from "./whoStands";

type Under = Readonly<{ only?: "milo" }>;

function Spots({ only }: Under) {
  const world = useSceneWorld();
  const { light } = useWorldLook();
  const floor = useMemo(() => floorOf(world), [world]);
  return (
    <Drawn
      make={() => new SoftSpots(shadeOn(light))}
      draw={(spots) => {
        spots.begin();
        if (only === "milo") layMilo(spots, floor);
        else layEverybody(spots, world, floor);
        spots.end();
      }}
    />
  );
}

/**
 * The soft spots at everybody's feet, all in one draw, for as long as the
 * soft shadows are on; or at Milo's alone, where the others have theirs
 * already. On the lowest setting nothing of this is there, but the old soft
 * shadows are.
 */
export function UnderEverybody({ only }: Under) {
  const { softShadows } = useUpgrades();
  return softShadows > 0 ? <Spots only={only} /> : null;
}
