/**
 * Storybook Castle, the castle world: a castle out of a picture book on an
 * island of its own in a wide moat, with a park all round it down to the sea.
 * It is a home and a library, never a fortress. Like the canyon and the town
 * it is for slightly older children. Milo rides Domino the pony all over the
 * park, and its games are about words: two are ridden (laps of the park, and
 * doing what a written order says) and four are played on foot, with letters,
 * rhymes, the pictures of a story and the books of the library.
 */
import { CASTLE_GAMES, type WorldDef } from "../types";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, DRAGONETS, DRAGONET_BEDS, GEMS, HAYSTACKS, HOME, MUSIC_BOX, NPCS, SHUTTERS, SIGNPOST, STARS, STEPS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const CASTLE: WorldDef = {
  id: "castle",
  name: "Storybook Castle",
  unlockStars: 210,
  config: WORLD,
  ground: "grass",
  spawn: SPAWN,
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "esme", kind: "dragonet", littleOnes: DRAGONETS, beds: DRAGONET_BEDS },
  puzzles: CASTLE_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "open", spots: SHUTTERS },
  chimes: CHIMES,
  chimeWord: "cushions",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: HAYSTACKS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies over the castle.
  menuFocus: { x: 0, y: 3, z: 2 },
  menuHeight: 22,
};
