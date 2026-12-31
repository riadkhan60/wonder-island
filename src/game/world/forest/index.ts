/** Rainbow Forest, the first world: a green island with a river, a duck pond and two hills. */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BOUNCE_MUSHROOMS, BRIDGES, CHIMES, DUCKLINGS, FLOWER_BEDS, GEMS, HOME, MUSIC_BOX, NPCS, SIGNPOST, STARS, STUMPS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const FOREST: WorldDef = {
  id: "forest",
  name: "Rainbow Forest",
  unlockStars: 0,
  config: WORLD,
  ground: "grass",
  // Towards Dottie.
  spawn: looking(SPAWN, 10),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "dottie", kind: "duckling", littleOnes: DUCKLINGS },
  puzzles: ["colors", "shapes"],
  // Added in a later update: a hunt for whoever likes to look, never needed to finish the world.
  hunt: { kind: "gem", items: GEMS, bonus: true },
  // Added in a later update: a sticker of its own, never needed to finish the world.
  job: { kind: "water", spots: FLOWER_BEDS },
  // Also added in a later update: a sticker of its own, never needed to finish the world.
  chimes: CHIMES,
  chimeWord: "stones",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STUMPS,
  bouncers: BOUNCE_MUSHROOMS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  menuFocus: { x: -1, y: 2.4, z: 13 },
};
