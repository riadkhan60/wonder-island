"use client";

import { useEffect, useMemo } from "react";
import { useGameStore } from "@/game/state/gameStore";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildChurn, buildCrate, buildPebble, buildRock, buildSleeperStack, buildTree, buildTuft } from "./models";
import { groupScenery, placeBush, placeRock, placeThing, placeTree, placeTuft } from "./placing";

/**
 * What grows and lies about at Whistle Junction: oaks and poplars, hedgerow
 * bushes, some of them in flower, boulders and pebbles, tufts of grass, and
 * what waits beside the line: milk churns, crates of apples and stacks of old
 * sleepers. Each kind is drawn in one go. Everything Milo can bump into is
 * always drawn; pebbles and grass thin out on lower graphics settings. The
 * low things beside the line and the flowering bushes cast no shadow, which costs a second drawing of
 * each and would hardly be seen.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      oak: buildTree("oak"),
      poplar: buildTree("poplar"),
      bush: buildBush(false),
      flowering: buildBush(true),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      churn: buildChurn(),
      crate: buildCrate(),
      stack: buildSleeperStack(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);
  // Plan the Route is seen from high up, with every friend and halt in the picture and nothing so small to be made out.
  const small = useGameStore((state) => state.activity?.id !== "routing");

  return (
    <>
      <Instanced geometry={geometries.oak} material={sceneryMaterial} items={groups.oaks} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.poplar} material={sceneryMaterial} items={groups.poplars} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.flowering} material={sceneryMaterial} items={groups.flowering} place={placeBush} receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      {small && (
        <>
          <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
          <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={groups.tufts} place={placeTuft} density={decorDensity} />
        </>
      )}
      <Instanced geometry={geometries.churn} material={sceneryMaterial} items={groups.churns} place={placeThing} receiveShadow />
      <Instanced geometry={geometries.crate} material={sceneryMaterial} items={groups.crates} place={placeThing} receiveShadow />
      <Instanced geometry={geometries.stack} material={sceneryMaterial} items={groups.stacks} place={placeThing} receiveShadow />
    </>
  );
}
