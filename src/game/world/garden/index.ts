/**
 * Dewdrop Garden, the thirteenth world to be built: a garden seen from a
 * bug's height, with flowers as tall as towers, a flowerpot village and a
 * pond as big as a lake. Milo gets about on Shimmer, a big gentle dragonfly
 * he flies himself, up and down as well as round. Its six games are about
 * equal groups, doubles, matching halves, fair shares and the beat of a drum.
 */
import { GARDEN_GAMES, type WorldDef } from "../types";
import { CAMERA_PITCH, WORLD } from "./config";
import { BALLOON, BRIDGES, BUGLETS, BUGLET_BEDS, CHIMES, DEWDROPS, GEMS, HOME, LEAF_DRUM, MUSIC_BOX, NPCS, SEEDLINGS, SIGNPOST, STARS, STEPS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const GARDEN: WorldDef = {
  id: "garden",
  name: "Dewdrop Garden",
  unlockStars: 180,
  config: WORLD,
  ground: "grass",
  spawn: SPAWN,
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "lacey", kind: "buglet", littleOnes: BUGLETS, beds: BUGLET_BEDS },
  puzzles: GARDEN_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "prop", spots: SEEDLINGS },
  chimes: CHIMES,
  chimeWord: "toadstools",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: [...DEWDROPS, LEAF_DRUM],
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  cameraPitch: CAMERA_PITCH,
  // The title screen flies round the south shore, with the pond behind and the flowers either side.
  menuFocus: { x: 0, y: 3, z: 4 },
  menuHeight: 20,
};
