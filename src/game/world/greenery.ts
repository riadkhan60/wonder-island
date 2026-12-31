/**
 * The greenery big enough for Milo to run into: bushes, giant ferns and
 * leaves, tall grass, reeds and kelp. It parts for him and rustles. Flowers
 * and tufts of grass part as well, but are too small to be heard, and nothing
 * like it grows in the snow, on the moon or in the canyon.
 */
import { getScenery as airfield, BUSH_SIZE as AIRFIELD_BUSH } from "./airfield/scenery";
import { getScenery as beach, PALM_CROWNS } from "./beach/scenery";
import { getScenery as castle, BUSH_SIZE as CASTLE_BUSH } from "./castle/scenery";
import { getScenery as city, BUSH_SIZE as CITY_BUSH } from "./city/scenery";
import type { Reach } from "./clearance";
import { getScenery as forest } from "./forest/scenery";
import { getScenery as funfair, BUSH_SIZE as FAIR_BUSH } from "./funfair/scenery";
import { getScenery as garden, GRASS_SIZE, REED_SIZE } from "./garden/scenery";
import { getScenery as harbour, BUSH_SIZE as HARBOUR_BUSH } from "./harbour/scenery";
import { GIANT_LEAVES } from "./jungle/layout";
import { getScenery as jungle, BUSH_SIZE as JUNGLE_BUSH } from "./jungle/scenery";
import { LEAF_PILES } from "./meadow/layout";
import { getScenery as peaks, BAMBOO_SIZE } from "./peaks/scenery";
import { getScenery as railway, BUSH_SIZE as RAILWAY_BUSH } from "./railway/scenery";
import { getScenery as reef, KELP_SIZE } from "./reef/scenery";
import { TALL_GRASS } from "./savanna/layout";
import { getScenery as savanna, BUSH_SIZE as SAVANNA_BUSH } from "./savanna/scenery";
import { getScenery as town, BUSH_SIZE as TOWN_BUSH } from "./town/scenery";
import type { WorldId } from "./types";
import { GIANT_FERNS } from "./valley/layout";
import { getScenery as valley } from "./valley/scenery";

/** How far a plant of each kind reaches from its middle, for a scale of one, where its own file does not say. */
const REACH = { forestBush: 1, reeds: 0.6, fern: 0.7, giantFern: 1.3, tallGrass: 1.1, giantLeaf: 1.3 } as const;

const round = (reach: number) => (plant: { x: number; z: number; scale: number }): Reach => ({ x: plant.x, z: plant.z, reach: reach * plant.scale });

const GROWS: Partial<Record<WorldId, () => Reach[]>> = {
  forest: () => [...forest().bushes.map(round(REACH.forestBush)), ...forest().reeds.map(round(REACH.reeds))],
  beach: () => beach().palms.filter((palm) => palm.kind === "fan").map(round(PALM_CROWNS.fan.reach)),
  meadow: () => LEAF_PILES.map((pile) => ({ x: pile.x, z: pile.z, reach: pile.capRadius })),
  valley: () => [...GIANT_FERNS.map(round(REACH.giantFern)), ...valley().ferns.map(round(REACH.fern)), ...valley().reeds.map(round(REACH.reeds))],
  savanna: () => [...savanna().bushes.map(round(SAVANNA_BUSH.reach)), ...TALL_GRASS.map(round(REACH.tallGrass)), ...savanna().reeds.map(round(REACH.reeds))],
  jungle: () => [...jungle().bushes.map(round(JUNGLE_BUSH.reach)), ...GIANT_LEAVES.map(round(REACH.giantLeaf)), ...jungle().ferns.map(round(REACH.fern)), ...jungle().reeds.map(round(REACH.reeds))],
  reef: () => reef().kelp.map(round(KELP_SIZE.reach)),
  peaks: () => peaks().bamboo.map(round(BAMBOO_SIZE.reach)),
  town: () => town().bushes.map(round(TOWN_BUSH.reach)),
  railway: () => railway().bushes.map(round(RAILWAY_BUSH.reach)),
  harbour: () => harbour().bushes.map(round(HARBOUR_BUSH.reach)),
  garden: () => [...garden().grass.map(round(GRASS_SIZE.reach * 0.9)), ...garden().reeds.map(round(REED_SIZE.stem + 0.4))],
  city: () => city().bushes.map(round(CITY_BUSH.reach)),
  castle: () => castle().bushes.map(round(CASTLE_BUSH.reach)),
  funfair: () => funfair().bushes.map(round(FAIR_BUSH.reach)),
  airfield: () => airfield().bushes.map(round(AIRFIELD_BUSH.reach)),
};

const known = new Map<WorldId, readonly Reach[]>();

/** Every plant of an island that Milo can run into, and how far it reaches. */
export function greenery(world: WorldId): readonly Reach[] {
  let plants = known.get(world);
  if (!plants) {
    plants = GROWS[world]?.() ?? [];
    known.set(world, plants);
  }
  return plants;
}
