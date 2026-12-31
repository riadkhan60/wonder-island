/**
 * Sunny Savanna, the sixth world: the biggest island yet, all golden grass,
 * with a watering hole, a river, a great flat-topped rock and five friendly
 * savanna animals.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CALF_BEDS, CALVES, CHIMES, DRINKING_POOLS, DRUMS, GEMS, HOME, MUSIC_BOX, NPCS, SIGNPOST, STARS, STEPS } from "./layout";
import { SPAWN, TABLE_ROCK } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const SAVANNA: WorldDef = {
  id: "savanna",
  name: "Sunny Savanna",
  unlockStars: 45,
  config: WORLD,
  ground: "grass",
  // Towards Ellie.
  spawn: looking(SPAWN, 12),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "ellie", kind: "calf", littleOnes: CALVES, beds: CALF_BEDS },
  puzzles: ["heights", "fives", "tracks", "solids"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "fill", spots: DRINKING_POOLS },
  chimes: CHIMES,
  chimeWord: "drums",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: DRUMS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen circles the savanna with Table Rock behind it.
  menuFocus: { x: TABLE_ROCK.x * 0.25, y: 3, z: 14 },
};
