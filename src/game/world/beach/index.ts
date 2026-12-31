/** Seashell Bay, the third world: a sunny island wrapped around a shallow lagoon. */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BEACH_BALLS, CASTLE_STEPS, CHIMES, GEMS, HATCHLINGS, HOME, MUSIC_BOX, NPCS, PIERS, SAND_PILES, SIGNPOST, STARS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const BEACH: WorldDef = {
  id: "beach",
  name: "Seashell Bay",
  unlockStars: 12,
  config: WORLD,
  ground: "sand",
  // Towards Tilly.
  spawn: looking(SPAWN, -5),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "tilly", kind: "hatchling", littleOnes: HATCHLINGS },
  puzzles: ["patterns", "adding"],
  // Added in a later update: a hunt for whoever likes to look, never needed to finish the world.
  hunt: { kind: "gem", items: GEMS, bonus: true },
  // Added in a later update: a sticker of its own, never needed to finish the world.
  job: { kind: "build", spots: SAND_PILES },
  // Also added in a later update: a sticker of its own, never needed to finish the world.
  chimes: CHIMES,
  chimeWord: "stones",
  music: MUSIC_BOX,
  bridges: PIERS,
  steps: CASTLE_STEPS,
  bouncers: BEACH_BALLS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  menuFocus: { x: 1, y: 2.4, z: 12 },
};
