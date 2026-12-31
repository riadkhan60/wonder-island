/**
 * Jungle Falls, the seventh world: the biggest island yet, green from shore
 * to shore, with a great waterfall that leaps off a plateau, a river with two
 * rope bridges, and five friendly jungle animals.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BIRDHOUSES, BRIDGES, CHIMES, FLOWERS, GEMS, HOME, MUSIC_BOX, NPCS, PUP_BEDS, PUPS, SIGNPOST, STARS, STEPS } from "./layout";
import { PLATEAU, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const JUNGLE: WorldDef = {
  id: "jungle",
  name: "Jungle Falls",
  unlockStars: 60,
  config: WORLD,
  ground: "grass",
  // Towards Lulu.
  spawn: looking(SPAWN, 14),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "lulu", kind: "pup", littleOnes: PUPS, beds: PUP_BEDS },
  puzzles: ["opposites", "weather", "growing", "clocks"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "hang", spots: BIRDHOUSES },
  chimes: CHIMES,
  chimeWord: "logs",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: FLOWERS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen circles the jungle with the plateau and its waterfall behind it.
  menuFocus: { x: PLATEAU.x, y: 3, z: 10 },
};
