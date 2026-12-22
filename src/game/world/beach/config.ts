import type { WorldConfig } from "../types";

/** Measurements of the Seashell Bay island, in world units (about 1 unit = 1 bunny hop). */
export const WORLD = {
  size: 128,
  segments: 128,
  seaLevel: 0,
  islandRadius: 44,
  deepWaterLimit: -0.75,
  seed: 20261206,
} as const satisfies WorldConfig;
