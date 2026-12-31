/**
 * Dino Valley, the fifth world: a green island about twice the size of the
 * others, with a river, a lake, a mountain that blows bubbles, and five
 * friendly dinosaurs.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, FOSSIL_DIGS, FOUNTAINS, GEMS, HOME, MUSIC_BOX, NPCS, SIGNPOST, STARS, STEPS, TRIKES, TRIKE_BEDS } from "./layout";
import { MOUNTAIN, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const VALLEY: WorldDef = {
  id: "valley",
  name: "Dino Valley",
  unlockStars: 30,
  config: WORLD,
  ground: "grass",
  // Towards Tessa.
  spawn: looking(SPAWN, -12),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "tessa", kind: "trike", littleOnes: TRIKES, beds: TRIKE_BEDS },
  puzzles: ["halves", "shadows", "subtracting", "mixing"],
  hunt: { kind: "gem", items: GEMS },
  // Added in a later update: a sticker of its own, never needed to finish the world.
  job: { kind: "dig", spots: FOSSIL_DIGS },
  chimes: CHIMES,
  chimeWord: "stones",
  // Also added in a later update: a sticker of its own, never needed to finish the world.
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: FOUNTAINS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen circles the valley with Bubble Mountain behind it.
  menuFocus: { x: MOUNTAIN.x * 0.25, y: 3, z: 14 },
};
