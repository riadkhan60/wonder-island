/**
 * Turbo Canyon, the eleventh world: a flat red desert island with a kart
 * circuit laid round it, through a canyon in the north and round an oasis in
 * the east. It is for slightly older children than the worlds before it, and
 * its six games are all driven in Milo's kart, with steering, a go pedal and
 * a brake: a lap race, number gates, a jump off a ramp, parcels to deliver by
 * compass, a car park of numbered bays and a lane of skittles. Between games
 * the kart waits outside the garage, to be driven anywhere on the island.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { WORLD } from "./config";
import { BALLOON, BREEZE, BRIDGES, CHIMES, FLAGS, GEMS, HOME, KIT_PLACES, KITS, MUSIC_BOX, NPCS, SIGNPOST, STARS, STEPS, TYRE_BOUNCERS } from "./layout";
import { CIRCUIT, KART_BAY, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const CANYON: WorldDef = {
  id: "canyon",
  name: "Turbo Canyon",
  unlockStars: 120,
  config: WORLD,
  ground: "sand",
  // Towards Zola.
  spawn: looking(SPAWN, 8),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "juno", kind: "kit", littleOnes: KITS, beds: KIT_PLACES },
  puzzles: ["laps", "gates", "jumps", "parcels", "parking", "skittles"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "raise", spots: FLAGS, breeze: BREEZE },
  chimes: CHIMES,
  chimeWord: "barrels",
  music: MUSIC_BOX,
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: TYRE_BOUNCERS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen flies round the start line, with the village in front and the canyon far behind.
  menuFocus: { x: 0, y: 3, z: 44 },
  menuHeight: 22,
  drive: {
    circuit: { corners: CIRCUIT.corners, halfWidth: CIRCUIT.halfWidth },
    bay: { x: KART_BAY.x, y: terrainHeight(KART_BAY.x, KART_BAY.z), z: KART_BAY.z, yaw: KART_BAY.yaw },
  },
};
