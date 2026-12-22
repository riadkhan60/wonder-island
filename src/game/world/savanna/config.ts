import type { WorldConfig } from "../types";

/**
 * Measurements of the Sunny Savanna island, in world units (about 1 unit = 1
 * bunny hop). It is the biggest island yet, a little wider than Dino Valley,
 * with a ground grid just as fine.
 */
export const WORLD = {
  size: 204,
  segments: 176,
  seaLevel: 0,
  islandRadius: 72,
  deepWaterLimit: -0.75,
  seed: 20261224,
} as const satisfies WorldConfig;
