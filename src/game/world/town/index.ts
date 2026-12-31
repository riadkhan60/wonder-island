/**
 * Builder's Town, the twelfth world: a green island where a new town is
 * going up, with streets, a square and a fountain, six half-built houses, a
 * quarry, a tower crane, a weighbridge, a barrel ramp and a new road still
 * being laid. Like the canyon it is for slightly older children, and its six
 * games are all played out in the town with the builders' machines: digging
 * with the digger, stacking with the crane, bridging ditches with planks,
 * weighing loads, rolling barrels down a ramp and laying pipes. Between
 * games the digger waits in its bay by the shed, to be driven anywhere.
 */
import { BUILDING_GAMES, type WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, CUSHIONS, DOORS, GEMS, HOME, KIT_PLACES, KITS, MUSIC_BOX, NPCS, SIGNPOST, STARS, STEPS } from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const TOWN: WorldDef = {
  id: "town",
  name: "Builder's Town",
  unlockStars: 135,
  config: WORLD,
  ground: "grass",
  // Towards Nell.
  spawn: looking(SPAWN, 8),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "bea", kind: "beaverkit", littleOnes: KITS, beds: KIT_PLACES },
  puzzles: BUILDING_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "paint", spots: DOORS },
  chimes: CHIMES,
  chimeWord: "pipes",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: CUSHIONS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round the square, with the houses in front and the stream far behind.
  menuFocus: { x: 0, y: 3, z: 6 },
  menuHeight: 20,
};
