/**
 * Whistle Junction, the thirteenth world: a little country railway on a green
 * island, with two tracks right round it, a tunnel, a viaduct, a station and
 * a branch line that forks to seven halts. Like the town it is for slightly
 * older children, and its six games are all played on the railway: driving
 * laps, coupling coaches of ten and trucks of one, stopping at a number,
 * shunting trucks that make ten, setting the station clock and planning a
 * route. Between games the engine waits at the station, to be driven anywhere
 * the rails go.
 */
import { RAILWAY_GAMES, type WorldDef } from "../types";
import { WORLD } from "./config";
import {
  BALLOON,
  BELLS,
  BRIDGES,
  CHIMES,
  FAWNS,
  FAWN_PLACES,
  GEMS,
  HOME,
  MAILBAGS,
  MUSIC_BOX,
  NPCS,
  SIGNPOST,
  STARS,
  STEPS,
} from "./layout";
import { SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const RAILWAY: WorldDef = {
  id: "railway",
  name: "Whistle Junction",
  unlockStars: 150,
  config: WORLD,
  ground: "grass",
  spawn: SPAWN,
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "daphne", kind: "fawn", littleOnes: FAWNS, beds: FAWN_PLACES },
  puzzles: RAILWAY_GAMES,
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "polish", spots: BELLS },
  chimes: CHIMES,
  chimeWord: "sleepers",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: MAILBAGS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round the station, with the crossing in front and the halts far behind.
  menuFocus: { x: -8, y: 3, z: 30 },
  menuHeight: 20,
};
