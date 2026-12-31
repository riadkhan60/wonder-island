/**
 * Sparkle Reef, the ninth world: a coral reef at the bottom of a warm, clear
 * sea. Milo wears a bubble helmet and swims here: holding the jump button
 * paddles him up through the water, and letting go lets him sink slowly back
 * to the sand. A sunken ship lies in the middle of the reef, a kelp forest
 * grows in the west, and five friendly sea animals live here.
 */
import type { WorldDef } from "../types";
import { looking } from "../looking";
import { GRAVITY, SWIM, WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, CLAMS, GEMS, HOME, MUSIC_BOX, NPCS, NURSERY_PLACES, SEAHORSES, SIGNPOST, STARS, STEPS, VENTS } from "./layout";
import { SHIP_BED, SPAWN } from "./sites";
import { coastRadius, pathDistance, terrainHeight } from "./terrain";

export const REEF: WorldDef = {
  id: "reef",
  name: "Sparkle Reef",
  unlockStars: 90,
  config: WORLD,
  // The sea floor is sand, like the beach of Seashell Bay.
  ground: "sand",
  // Towards Simon.
  spawn: looking(SPAWN, 17),
  terrainHeight,
  pathDistance,
  coastRadius,
  slippery: () => false,
  gravity: GRAVITY,
  swim: SWIM,
  stars: STARS,
  npcs: NPCS,
  mission: { host: "simon", kind: "seafoal", littleOnes: SEAHORSES, beds: NURSERY_PLACES },
  puzzles: ["floating", "twos", "ordinals", "comparing"],
  hunt: { kind: "gem", items: GEMS },
  // As in every world, the job and the music box earn stickers of their own and are never needed to finish it.
  job: { kind: "wake", spots: CLAMS },
  chimes: CHIMES,
  chimeWord: "shells",
  music: MUSIC_BOX,
  // Nothing here needs a bridge. These are the decks of the sunken ship and its gangplank: flat boards to stand on.
  bridges: BRIDGES,
  steps: STEPS,
  bouncers: VENTS,
  home: HOME,
  signpost: SIGNPOST,
  balloon: BALLOON,
  // The title screen circles the sunken ship.
  menuFocus: { x: SHIP_BED.x, y: 4, z: SHIP_BED.z },
};
