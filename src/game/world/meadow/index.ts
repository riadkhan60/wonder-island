/** Maple Meadow, the fourth world: an autumn island of golden trees, with a brook, a windmill and a pumpkin patch. */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, GEMS, HAY_STEPS, HOGLETS, HOME, LEAF_PILES, MUSIC_BOX, NPCS, SEED_PATCHES, SIGNPOST, STARS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const MEADOW: WorldDef = {
  id: "meadow",
  name: "Maple Meadow",
  unlockStars: 20,
  config: WORLD,
  ground: "leaves",
  // Towards Hattie.
  spawn: looking(SPAWN, -10),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "hattie", kind: "hoglet", littleOnes: HOGLETS },
  puzzles: ["letters", "sequence"],
  // Added in a later update: a hunt for whoever likes to look, never needed to finish the world.
  hunt: { kind: "gem", items: GEMS, bonus: true },
  // Added in a later update: a sticker of its own, never needed to finish the world.
  job: { kind: "plant", spots: SEED_PATCHES },
  // Also added in a later update: a sticker of its own, never needed to finish the world.
  chimes: CHIMES,
  chimeWord: "stones",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: HAY_STEPS,
  bouncers: LEAF_PILES,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  menuFocus: { x: 1, y: 2.4, z: 10 },
};
