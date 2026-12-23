import type { WorldConfig } from "../types";

/**
 * Measurements of Lantern Fair, in world units (about 1 unit = 1 bunny hop).
 * It is as wide as Turbo Canyon: a ball that rolls fast needs a long way to
 * roll, and the marble run goes right round the fair.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 91,
  deepWaterLimit: -0.75,
  // The evening its lanterns were first lit.
  seed: 20261223,
} as const satisfies WorldConfig;
