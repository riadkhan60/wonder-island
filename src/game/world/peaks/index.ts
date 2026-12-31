/**
 * Breezy Peaks, the tenth world: one big mountain with snow on top, a lake at
 * its foot and a village of meadows below. Its games are played out on the
 * mountain itself instead of on play mats: a sled race down the snow, a ride
 * round the mountain on an eagle's back, a climb up a rock of letters and a
 * round-up of lambs. A cable car carries Milo up to the summit.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { COURSES } from "./courses";
import { WORLD } from "./config";
import { BALLOON, BREEZE, BRIDGES, CHIMES, CUB_PLACES, CUBS, GEMS, HOME, KITES, MUSIC_BOX, NPCS, SIGNPOST, STARS, STEPS, TRAMPOLINES } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, groundAt, pathDistance, terrainHeight } from "./terrain";

export const PEAKS: WorldDef = {
  id: "peaks",
  name: "Breezy Peaks",
  unlockStars: 105,
  config: WORLD,
  // Green meadows below; groundAt says where the snow is.
  ground: "grass",
  groundAt,
  // Towards Lola.
  spawn: looking(SPAWN, -23),
  // The snowy summit, over the village.
  firstLook: 0.2,
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "ruby", kind: "cub", littleOnes: CUBS, beds: CUB_PLACES },
  puzzles: ["racing", "flying", "climbing", "herding"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "fly", spots: KITES, breeze: BREEZE },
  chimes: CHIMES,
  chimeWord: "bells",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: TRAMPOLINES,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies high round the village, with the whole mountain behind it.
  menuFocus: { x: 0, y: 6, z: 26 },
  menuHeight: 27,
  courses: COURSES,
};
