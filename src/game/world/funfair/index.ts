/**
 * Lantern Fair, the eighteenth world: a fair in a summer meadow at dusk, all
 * round a lake, with a marble run right round the fair. Milo gets about in a
 * big clear ball that rolls faster down a slope and slower up one. Its six
 * games are about turns, shapes that fit, totals made of several numbers,
 * and what a slope gives and takes back.
 */
import { FUNFAIR_GAMES, type WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { ANIMAL_BOUNCE, BALLOON, BATLINGS, BATLING_BEDS, BATLING_RAIL, BRIDGES, CHIMES, GEMS, HOME, JUMPING_CLOTHS, MUSIC_BOX, NPCS, SHOW_DRUMS, SIGNPOST, SOFT_ANIMALS, STARS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const FUNFAIR: WorldDef = {
  id: "funfair",
  name: "Lantern Fair",
  unlockStars: 225,
  config: WORLD,
  ground: "grass",
  // Towards Paco.
  spawn: looking(SPAWN, -17),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "vera", kind: "batling", littleOnes: BATLINGS, beds: BATLING_BEDS, hang: BATLING_RAIL },
  puzzles: FUNFAIR_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "pump", spots: SOFT_ANIMALS, bounce: ANIMAL_BOUNCE },
  chimes: CHIMES,
  chimeWord: "lanterns",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: SHOW_DRUMS,
  bouncers: JUMPING_CLOTHS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round the lake, with the big wheel turning over the water.
  menuFocus: { x: 0, y: 5, z: -8 },
  menuHeight: 19,
};
