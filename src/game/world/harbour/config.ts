import type { WorldConfig } from "../types";

/**
 * Measurements of Puffin Harbour, in world units (about 1 unit = 1 bunny hop).
 * It is nearly as wide as Turbo Canyon, because the middle of it is water: the
 * land is a ring round the bay, with room on every side for a road, buildings
 * and a little countryside.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 88,
  deepWaterLimit: -0.75,
  // The day its first boat was tied up.
  seed: 20261222,
} as const satisfies WorldConfig;
