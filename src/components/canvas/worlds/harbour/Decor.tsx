"use client";

import { useEffect, useMemo } from "react";
import { getScenery } from "@/game/world/harbour/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildCargo, buildPebble, buildRock, buildTree, buildTuft } from "./models";
import { groupScenery, placeBush, placeCargo, placeRock, placeTree, placeTuft } from "./placing";

/**
 * What grows and lies about in Puffin Harbour, each kind drawn in one go.
 * Everything Milo can bump into is always drawn; pebbles and grass thin out
 * on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      pine: buildTree("pine"),
      round: buildTree("round"),
      bush: buildBush(false),
      thrift: buildBush(true),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      barrel: buildCargo("barrel"),
      crate: buildCargo("crate"),
      rope: buildCargo("rope"),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const groups = useMemo(() => groupScenery(), []);

  return (
    <>
      <Instanced geometry={geometries.pine} material={sceneryMaterial} items={groups.pines} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.round} material={sceneryMaterial} items={groups.round} place={placeTree} castShadow receiveShadow />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={groups.bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.thrift} material={sceneryMaterial} items={groups.thrift} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={getScenery().tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.barrel} material={sceneryMaterial} items={groups.barrels} place={placeCargo} castShadow receiveShadow />
      <Instanced geometry={geometries.crate} material={sceneryMaterial} items={groups.crates} place={placeCargo} castShadow receiveShadow />
      <Instanced geometry={geometries.rope} material={sceneryMaterial} items={groups.ropes} place={placeCargo} castShadow receiveShadow />
    </>
  );
}
