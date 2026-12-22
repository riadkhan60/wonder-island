"use client";

import { useEffect, useMemo } from "react";
import { getScenery } from "@/game/world/canyon/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { useQuality } from "../../lib/useQuality";
import { buildBarrelCactus, buildCactusFlower, buildCrag, buildPalm, buildPebble, buildPricklyPear, buildRock, buildSaguaro, buildTuft, MOST_ARMS } from "./models";
import { groupScenery, placeCactus, placeCactusFlower, placeCrag, placePalm, placeRock, placeTuft } from "./placing";

/**
 * What grows and lies about on the sand of Turbo Canyon: tall cacti with
 * their arms up, round ones and prickly pears, the flowers some of them wear,
 * red boulders and pebbles, tufts of dry grass, the date palms of the oasis
 * and the crags along the canyon's walls. Each kind is drawn in one go.
 * Everything a kart can bump into is always drawn; pebbles and grass thin out
 * on lower graphics settings.
 */
export function Decor() {
  const { decorDensity } = useQuality();
  const geometries = useMemo(
    () => ({
      saguaros: Array.from({ length: MOST_ARMS + 1 }, (_, arms) => buildSaguaro(arms)),
      barrel: buildBarrelCactus(),
      pear: buildPricklyPear(),
      flower: buildCactusFlower(),
      rock: buildRock(),
      pebble: buildPebble(),
      tuft: buildTuft(),
      palm: buildPalm(),
      crag: buildCrag(),
    }),
    [],
  );
  useEffect(
    () => () => {
      const { saguaros, ...rest } = geometries;
      Object.values(rest).forEach((geometry) => geometry.dispose());
      saguaros.forEach((geometry) => geometry.dispose());
    },
    [geometries],
  );
  const groups = useMemo(() => groupScenery(), []);
  const { tufts, palms, crags } = getScenery();

  return (
    <>
      {groups.saguaros.map((pile, arms) => (
        <Instanced key={arms} geometry={geometries.saguaros[arms]} material={sceneryMaterial} items={pile} place={placeCactus} castShadow receiveShadow />
      ))}
      <Instanced geometry={geometries.barrel} material={sceneryMaterial} items={groups.barrels} place={placeCactus} castShadow receiveShadow />
      <Instanced geometry={geometries.pear} material={sceneryMaterial} items={groups.pears} place={placeCactus} castShadow receiveShadow />
      <Instanced geometry={geometries.flower} material={sceneryMaterial} items={groups.flowering} place={placeCactusFlower} />
      <Instanced geometry={geometries.rock} material={sceneryMaterial} items={groups.boulders} place={placeRock} castShadow receiveShadow />
      <Instanced geometry={geometries.pebble} material={sceneryMaterial} items={groups.pebbles} place={placeRock} density={decorDensity} />
      <Instanced geometry={geometries.tuft} material={sceneryMaterial} items={tufts} place={placeTuft} density={decorDensity} />
      <Instanced geometry={geometries.palm} material={sceneryMaterial} items={palms} place={placePalm} castShadow receiveShadow />
      <Instanced geometry={geometries.crag} material={sceneryMaterial} items={crags} place={placeCrag} castShadow receiveShadow />
    </>
  );
}
