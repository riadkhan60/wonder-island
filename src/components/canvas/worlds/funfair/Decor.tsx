"use client";

import { useEffect, useMemo } from "react";
import { getScenery, TREE_KINDS } from "@/game/world/funfair/scenery";
import { Instanced } from "../../lib/Instanced";
import { propMaterial, sceneryMaterial, signMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTreeLights, buildTuft } from "./growing";
import { joined } from "./kit";
import { buildPathLamps, groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";
import { useBuilt } from "./Props";

/** The little lanterns hung in every blossom tree: they stand still, and keep the colours they have. */
function placeLights(tree: Parameters<typeof placeTree>[0], object: Parameters<typeof placeTree>[1], colour: Parameters<typeof placeTree>[2]): void {
  placeTree(tree, object, colour);
  colour.set("#ffffff");
}

/**
 * What grows and lies about at Lantern Fair, each kind drawn in one go, and
 * the little lamps along its paths. Everything Milo can bump into is always
 * drawn; pebbles, grass and flowers thin out on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      lime: buildTree("lime"),
      poplar: buildTree("poplar"),
      blossom: buildTree("blossom"),
      bush: buildBush(),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      flower: buildFlower(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const lights = useMemo(() => joined(buildTreeLights()), []);
  useEffect(
    () => () => {
      lights.solid!.dispose();
      lights.glow!.dispose();
    },
    [lights],
  );
  const lamps = useBuilt(buildPathLamps);
  const groups = useMemo(() => groupScenery(), []);
  const { bushes, tufts, flowers } = getScenery();

  return (
    <>
      {TREE_KINDS.map((kind) => (
        <Instanced key={kind} geometry={geometries[kind]} material={sceneryMaterial} items={groups.trees[kind]} place={placeTree} castShadow receiveShadow />
      ))}
      <Instanced geometry={lights.solid!} material={sceneryMaterial} items={groups.trees.blossom} place={placeLights} />
      <Instanced geometry={lights.glow!} material={signMaterial} items={groups.trees.blossom} place={placeLights} />
      <Instanced geometry={geometries.bush} material={sceneryMaterial} items={bushes} place={placeBush} castShadow receiveShadow />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={flowers} place={placeFlower} density={decorDensity} />
      <mesh geometry={lamps.solid!} material={propMaterial} />
      <mesh geometry={lamps.glow!} material={signMaterial} />
    </>
  );
}
