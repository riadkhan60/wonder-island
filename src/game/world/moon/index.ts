/**
 * The Stardust Moon, the eighth world: a pale moon of dust and craters under
 * a sky full of stars, with the Earth hanging in it. Everything falls slowly
 * here, so Milo jumps twice as high and floats back down. All round it lies
 * the sea of stars, and five friendly animals live on it.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { CAMERA_PITCH, GRAVITY, WORLD } from "./config";
import { BALLOON, CHIMES, GEMS, HOME, LAUNCH_PADS, MICE, MUSIC_BOX, NPCS, PICNIC_PLACES, SIGNPOST, STARS, STEPS, TRAMPOLINES } from "./layout";
import { BIG_CRATER, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const MOON: WorldDef = {
  id: "moon",
  name: "Stardust Moon",
  unlockStars: 75,
  config: WORLD,
  ground: "dust",
  // Towards Mimi.
  spawn: looking(SPAWN, 15),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  gravity: GRAVITY,
  cameraPitch: CAMERA_PITCH,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "mimi", kind: "mouseling", littleOnes: MICE, beds: PICNIC_PLACES },
  puzzles: ["phases", "arrows", "teens", "lowercase"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "launch", spots: LAUNCH_PADS },
  chimes: CHIMES,
  chimeWord: "crystals",
  music: MUSIC_BOX,
  // Nothing on the moon needs a bridge: the sea of stars lies all round it, and the Star Pool is for wading.
  bridges: [],
  steps: STEPS,
  bouncers: TRAMPOLINES,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen circles the middle of the moon, with Flag Hill in front of the Big Crater.
  menuFocus: { x: (BIG_CRATER.x + 2) / 2, y: 3, z: -10 },
};
