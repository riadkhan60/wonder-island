/**
 * Skylark Airfield, the nineteenth world: a green island made for flying,
 * with a runway across its middle, two round hangars to fly through, and a
 * World Garden whose lawns are the continents. Milo flies a little round
 * plane of his own. Four of its six games are played in the air and two on
 * the ground, and they are about counting on in twos, threes and fours, the
 * seven continents, how things look from above, numbers up to a thousand,
 * and balance. High up there are clouds that hold him, with a big fan to blow
 * him to them, and a parachute to come down with.
 */
import { AIRFIELD_GAMES, type WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import {
  BALLOON,
  BIG_FAN,
  BRIDGES,
  CHIMES,
  CLOUDS,
  CUSHIONS,
  GEMS,
  GLIDERS,
  GLIDER_NESTS,
  HAT_BOXES,
  HOME,
  MUSIC_BOX,
  NPCS,
  PINWHEELS,
  SIGNPOST,
  STARS,
  laidGround,
} from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const AIRFIELD: WorldDef = {
  id: "airfield",
  name: "Skylark Airfield",
  unlockStars: 240,
  config: WORLD,
  ground: "grass",
  // Towards Yasmin.
  spawn: looking(SPAWN, 20),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "suki", kind: "glider", littleOnes: GLIDERS, beds: GLIDER_NESTS },
  puzzles: AIRFIELD_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "spin", spots: PINWHEELS },
  chimes: CHIMES,
  chimeWord: "propellers",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: HAT_BOXES,
  bouncers: CUSHIONS,
  chute: true,
  clouds: CLOUDS,
  fans: [BIG_FAN],
  laidGround,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round the runway, with the hangars before it and the World Garden behind.
  menuFocus: { x: 0, y: 4, z: 6 },
  menuHeight: 22,
};
