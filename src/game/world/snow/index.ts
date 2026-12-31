/** Snowflake Hills, the second world: a snowy island with a frozen lake and two hills. */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, CHICKS, CHIMES, GEMS, HOME, ICE_LANTERNS, ICE_STEPS, MUSIC_BOX, NPCS, SIGNPOST, SNOW_TUBES, STARS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, onIce, pathDistance, terrainHeight } from "./terrain";

export const SNOW: WorldDef = {
  id: "snow",
  name: "Snowflake Hills",
  unlockStars: 5,
  config: WORLD,
  ground: "snow",
  // Towards Penny.
  spawn: looking(SPAWN, -20),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: onIce,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "penny", kind: "chick", littleOnes: CHICKS },
  puzzles: ["counting", "sizes"],
  // Added in a later update: a hunt for whoever likes to look, never needed to finish the world.
  hunt: { kind: "gem", items: GEMS, bonus: true },
  // Added in a later update: a sticker of its own, never needed to finish the world.
  job: { kind: "light", spots: ICE_LANTERNS },
  // Also added in a later update: a sticker of its own, never needed to finish the world.
  chimes: CHIMES,
  chimeWord: "stones",
  music: MUSIC_BOX,
  bridges: [],
  steps: ICE_STEPS,
  bouncers: SNOW_TUBES,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  menuFocus: { x: 1, y: 2.4, z: 12 },
};
