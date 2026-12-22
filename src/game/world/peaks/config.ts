import type { WorldConfig } from "../types";

/**
 * Measurements of Breezy Peaks, in world units (about 1 unit = 1 bunny hop).
 * It is as wide as Sparkle Reef and the Stardust Moon, with a ground grid just
 * as fine, but most of its north half is one big mountain.
 */
export const WORLD = {
  size: 220,
  segments: 190,
  seaLevel: 0,
  islandRadius: 80,
  deepWaterLimit: -0.75,
  // International Mountain Day, the 11th of December.
  seed: 20261211,
} as const satisfies WorldConfig;

/** The height of the snow line: above it the mountain is white, and Milo's feet crunch. */
export const SNOW_LINE = 12.5;
