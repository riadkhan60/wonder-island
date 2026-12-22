import type { WorldConfig } from "../types";

/**
 * Measurements of Turbo Canyon, in world units (about 1 unit = 1 bunny hop).
 * It is the widest world of all, because it is the one that is driven: a kart
 * crosses it in ten seconds. Its ground grid is as fine as the other big
 * worlds', and there is far less growing on it than on any of them.
 */
export const WORLD = {
  size: 260,
  segments: 224,
  seaLevel: 0,
  islandRadius: 96,
  deepWaterLimit: -0.75,
  // The day its first stone was laid.
  seed: 20261216,
} as const satisfies WorldConfig;
