import type { WorldConfig } from "../types";

/**
 * Measurements of Cogwheel City, in world units (about 1 unit = 1 bunny hop).
 * The city fills a round, level island, with a race road of its own running
 * all the way round it just inside the shore.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 92,
  deepWaterLimit: -0.75,
  // The day its water wheel first turned.
  seed: 20261223,
} as const satisfies WorldConfig;
