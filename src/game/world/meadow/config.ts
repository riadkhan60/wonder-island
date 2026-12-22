import type { WorldConfig } from "../types";

/** Measurements of the Maple Meadow island, in world units (about 1 unit = 1 bunny hop). */
export const WORLD = {
  size: 128,
  segments: 128,
  seaLevel: 0,
  islandRadius: 45,
  deepWaterLimit: -0.75,
  seed: 20261207,
} as const satisfies WorldConfig;
