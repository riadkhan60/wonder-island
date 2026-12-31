/**
 * Cogwheel City, the sixteenth world: a round, level island full of
 * inventors, with a canal whose water turns a wheel, whose wheel turns a
 * train of gears over the rooftops, whose gears turn a moving pavement up the
 * avenue. Like the canyon and the town it is for slightly older children.
 * Milo hovers about it in a racer that slides and hops, on a race road laid
 * right round the city or down any street of it. One of its six games is a
 * race; the others are played at places of their own: orders for a robot, a
 * train of gears, a loop of wire, a beam of light and a sorting machine.
 */
import { CITY_GAMES, type WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, COILS, GEMS, HOME, JOEYS, JOEY_BEDS, MOVERS, MUSIC_BOX, NPCS, ROBOTS, SIGNPOST, STARS, STEPS } from "./layout";
import { BAY, CIRCUIT, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const CITY: WorldDef = {
  id: "city",
  name: "Cogwheel City",
  unlockStars: 195,
  config: WORLD,
  ground: "grass",
  // Towards Kora.
  spawn: looking(SPAWN, -12),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "kora", kind: "joey", littleOnes: JOEYS, beds: JOEY_BEDS },
  puzzles: CITY_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "wind", spots: ROBOTS },
  chimes: CHIMES,
  chimeWord: "cogs",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  movers: MOVERS,
  bouncers: COILS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round Switch Square, over the rooftops and the gears.
  menuFocus: { x: 0, y: 4, z: 16 },
  menuHeight: 24,
  drive: {
    circuit: { corners: CIRCUIT.corners, halfWidth: CIRCUIT.halfWidth },
    bay: { x: BAY.x, y: terrainHeight(BAY.x, BAY.z), z: BAY.z, yaw: BAY.yaw },
  },
};
