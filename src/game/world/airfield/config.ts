import type { WorldConfig } from "../types";

/**
 * Measurements of Skylark Airfield, in world units (about 1 unit = 1 bunny hop).
 * It is the widest island of all: somebody who flies is soon across.
 */
export const WORLD = {
  size: 250,
  segments: 200,
  seaLevel: 0,
  islandRadius: 98,
  deepWaterLimit: -0.75,
  // The day its first plane took off.
  seed: 20261224,
} as const satisfies WorldConfig;
