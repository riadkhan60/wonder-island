"use client";

import { useEffect, useMemo } from "react";
import { getScenery } from "@/game/world/town/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBrickStack, buildBush, buildCone, buildPallet, buildPebble, buildPipeStack, buildRock, buildTree, buildTuft } from "./models";
import { groupScenery, placeBricks, placeBush, placeCone, placePallet, placePipes, placeRock, placeTree, placeTuft } from "./placing";

/**
 * What grows and lies about in Builder's Town: round trees and tall ones,
 * bushes, some of them in flower, grey boulders and pebbles, tufts of grass,
 * and the builders' things left near the work: cones, stacked pallets, piles
 * of bricks and pipes. Each kind is drawn in one go. Everything Milo or the
 * digger can bump into is always drawn; pebbles and grass thin out on lower
 * graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      round: buildTree("round"),
      tall: buildTree("tall"),
      bush: buildBush(false),
      flowering: buildBush(true),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      cone: buildCone(),
      pallet: buildPallet(),
      bricks: buildBrickStack(),
      pipes: buildPipeStack(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);
  const { cones, bricks, pipes, tufts } = getScenery();

  return (
    <>
      <Instanced geometry={geometries.round} material={sceneryMaterial} items={groups.round} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.tall} material={sceneryMaterial} items={groups.tall} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.flowering} material={sceneryMaterial} items={groups.flowering} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.cone} material={sceneryMaterial} items={cones} place={placeCone} castShadow receiveShadow />
      <Instanced geometry={geometries.pallet} material={sceneryMaterial} items={groups.pallets} place={placePallet} castShadow receiveShadow />
      <Instanced geometry={geometries.bricks} material={sceneryMaterial} items={bricks} place={placeBricks} castShadow receiveShadow />
      <Instanced geometry={geometries.pipes} material={sceneryMaterial} items={pipes} place={placePipes} castShadow receiveShadow />
    </>
  );
}
