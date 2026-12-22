import type { WorldConfig } from "../types";

/**
 * Measurements of the Jungle Falls island, in world units (about 1 unit = 1
 * bunny hop). It is the biggest island yet, a little wider than Sunny
 * Savanna, with a ground grid just as fine.
 */
export const WORLD = {
  size: 220,
  segments: 190,
  seaLevel: 0,
  islandRadius: 80,
  deepWaterLimit: -0.75,
  seed: 20270117,
} as const satisfies WorldConfig;
