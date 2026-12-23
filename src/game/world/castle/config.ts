import type { WorldConfig } from "../types";

/**
 * Measurements of Storybook Castle, in world units (about 1 unit = 1 bunny
 * hop). It is one of the widest worlds: a castle on an island of its own in
 * the middle, and room all round it for a pony to gallop.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 88,
  deepWaterLimit: -0.75,
  // The day its first story was told.
  seed: 20261223,
} as const satisfies WorldConfig;
