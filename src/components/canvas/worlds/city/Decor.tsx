"use client";

import { useEffect, useMemo } from "react";
import { getScenery } from "@/game/world/city/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildPebble, buildTree, buildTuft, groupScenery, placeBush, placePebble, placeTree, placeTuft } from "./growth";

/**
 * The trees, bushes, grass and pebbles of the city, each kind drawn in one
 * go. The spare cogs, springs and barrels are drawn with their part of the
 * city (see districts). Grass and pebbles thin out on lower graphics.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({ round: buildTree("round"), poplar: buildTree("poplar"), bush: buildBush(false), blossom: buildBush(true), pebble: buildPebble(), tuft: buildTuft() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);
  return (
    <>
      <Instanced geometry={geometries.round} material={sceneryMaterial} items={groups.round} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.poplar} material={sceneryMaterial} items={groups.poplars} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.plain} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.blossom} material={sceneryMaterial} items={groups.flowering} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={getScenery().pebbles} place={placePebble} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={getScenery().tufts} place={placeTuft} density={decorDensity} />
    </>
  );
}
