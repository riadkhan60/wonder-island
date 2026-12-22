import type { WorldConfig } from "../types";

/**
 * Measurements of Sparkle Reef, in world units (about 1 unit = 1 bunny hop on
 * dry land). It is as wide as Jungle Falls and the Stardust Moon, with a
 * ground grid just as fine.
 *
 * The whole reef lies under the sea, so "sea level" means something else
 * here: it is where the blue of the deep begins, all round the reef. The sand
 * slopes down into it, and Milo turns back while his feet are still above it.
 */
export const WORLD = {
  size: 220,
  segments: 190,
  seaLevel: 0,
  islandRadius: 80,
  deepWaterLimit: 0.35,
  // World Oceans Day, the 8th of June.
  seed: 20260608,
} as const satisfies WorldConfig;

/** Water holds everything up: things fall half as fast, so a jump off the sand is slow and floaty. */
export const GRAVITY = 0.5;

/**
 * Milo swims here. His feet never rise above the ceiling, which lies well
 * below the waves: high enough for a long swim up from anywhere on the reef,
 * low enough that he cannot leave the water.
 */
export const SWIM = { ceiling: 14 } as const;
