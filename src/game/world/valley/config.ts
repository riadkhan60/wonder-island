import type { WorldConfig } from "../types";

/**
 * Measurements of the Dino Valley island, in world units (about 1 unit = 1
 * bunny hop). It is about twice as big as the islands before it, so its ground
 * is a slightly coarser grid: still fine enough for a river bank and a crater.
 */
export const WORLD = {
  size: 184,
  segments: 160,
  seaLevel: 0,
  islandRadius: 64,
  deepWaterLimit: -0.75,
  seed: 20261208,
} as const satisfies WorldConfig;
