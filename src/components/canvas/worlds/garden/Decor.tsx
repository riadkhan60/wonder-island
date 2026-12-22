"use client";

import { useEffect, useMemo } from "react";
import { LANDING_LEAVES } from "@/game/world/garden/layout";
import { FLOWER_KINDS, getScenery } from "@/game/world/garden/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildClover, buildFlowerHead, buildGrassClump, buildPavingStone, buildReed, buildRock, buildStem, buildTuft } from "./models";
import { buildLandingLeaf } from "./landmarks";
import { layPaving, placeGrass, placeHead, placeLandingLeaf, placePaving, placeReed, placeRock, placeStem, placeTuft } from "./placing";

/**
 * What grows and lies about in Dewdrop Garden, each kind drawn in one go. All
 * that Milo or Shimmer can bump into is always drawn; pebbles, tufts and
 * clover thin out on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      stem: buildStem(),
      daisy: buildFlowerHead("daisy"),
      cup: buildFlowerHead("cup"),
      bell: buildFlowerHead("bell"),
      grass: buildGrassClump(),
      reed: buildReed(),
      rock: buildRock(),
      tuft: buildTuft(),
      clover: buildClover(),
      stone: buildPavingStone(),
      landing: buildLandingLeaf(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const { flowers, grass, reeds, rocks, tufts, clover } = getScenery();
  const groups = useMemo(
    () => ({
      heads: FLOWER_KINDS.map((kind) => ({ kind, items: flowers.filter((f) => f.kind === kind) })),
      boulders: rocks.filter((rock) => rock.solid),
      pebbles: rocks.filter((rock) => !rock.solid),
      paving: layPaving(),
    }),
    [flowers, rocks],
  );

  return (
    <>
      <Instanced geometry={geometries.stem} material={sceneryMaterial} items={flowers} place={placeStem} castShadow receiveShadow />
      {groups.heads.map(({ kind, items }) => (
        <Instanced key={kind} geometry={geometries[kind]} material={sceneryMaterial} items={items} place={placeHead} castShadow />
      ))}
      <Instanced geometry={geometries.grass} material={sceneryMaterial} items={grass} place={placeGrass} castShadow />
      <Instanced geometry={geometries.reed} material={sceneryMaterial} items={reeds} place={placeReed} castShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.clover} material={sceneryMaterial} items={clover} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.landing} material={sceneryMaterial} items={LANDING_LEAVES} place={placeLandingLeaf} receiveShadow />
      <Instanced geometry={geometries.stone} material={sceneryMaterial} items={groups.paving} place={placePaving} receiveShadow />
    </>
  );
}
