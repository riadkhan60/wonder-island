"use client";

import { useEffect, useMemo } from "react";
import { getScenery } from "@/game/world/castle/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./models";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { castOnly, showAll } from "./shade";

/** Each throws the shadow of the simpler shape it has brought along, if it has. */
const SIMPLER = { onBeforeShadow: castOnly, onAfterShadow: showAll };

/**
 * What grows and lies about in the castle's park, each kind drawn in one go.
 * Everything Milo can bump into is always drawn; pebbles, grass and wild
 * flowers thin out on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      oak: buildTree("oak"),
      poplar: buildTree("poplar"),
      apple: buildTree("apple"),
      bush: buildBush(false),
      rose: buildBush(true),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      flower: buildFlower(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);

  return (
    <>
      <Instanced geometry={geometries.oak} material={sceneryMaterial} items={groups.oaks} place={placeTree} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.poplar} material={sceneryMaterial} items={groups.poplars} place={placeTree} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.apple} material={sceneryMaterial} items={groups.apples} place={placeTree} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.bushes} place={placeBush} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.rose} material={sceneryMaterial} items={groups.roses} place={placeBush} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow cut={SIMPLER} receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={getScenery().tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={getScenery().flowers} place={placeFlower} density={decorDensity} />
    </>
  );
}
