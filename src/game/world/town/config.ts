import type { WorldConfig } from "../types";

/**
 * Measurements of Builder's Town, in world units (about 1 unit = 1 bunny hop).
 * It is a little smaller than Turbo Canyon, because the digger is slower than
 * the kart, and almost all of it is level, as a building site should be.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 84,
  deepWaterLimit: -0.75,
  // The day its first brick was laid.
  seed: 20261219,
} as const satisfies WorldConfig;
