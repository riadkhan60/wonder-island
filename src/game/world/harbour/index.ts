/**
 * Puffin Harbour, the harbour world: a ring of green land round a wide bay,
 * with quays, a fish market, a chart room, a boatyard and a drawbridge, and
 * Puffin Rock out on the water. Like the canyon and the town it is for
 * slightly older children. Milo sails a little boat about the bay between
 * its games, two of which are sailed (laps round the buoys, and finding
 * squares of a chart) and four played on the quay with coins, crates, boxes
 * and a tally board.
 */
import { HARBOUR_GAMES, type WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, GEMS, HOME, LIFE_RINGS, MUSIC_BOX, NETS, NPCS, PUFFLINGS, PUFFLING_BEDS, SIGNPOST, STARS, STEPS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const HARBOUR: WorldDef = {
  id: "harbour",
  name: "Puffin Harbour",
  unlockStars: 165,
  config: WORLD,
  ground: "grass",
  // Towards Lottie.
  spawn: looking(SPAWN, 14),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "marnie", kind: "puffling", littleOnes: PUFFLINGS, beds: PUFFLING_BEDS },
  puzzles: HARBOUR_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "mend", spots: NETS },
  chimes: CHIMES,
  chimeWord: "floats",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: LIFE_RINGS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies over the quay and the water in front of it.
  menuFocus: { x: 0, y: 2, z: 18 },
  menuHeight: 18,
};
