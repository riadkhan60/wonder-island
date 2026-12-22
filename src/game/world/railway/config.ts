import type { WorldConfig } from "../types";

/**
 * Measurements of Whistle Junction, in world units (about 1 unit = 1 bunny
 * hop). It is a little wider than Builder's Town, so that two tracks have
 * room to run right round it, and nearly all of it is level: rails do not
 * like hills.
 */
export const WORLD = {
  size: 224,
  segments: 192,
  seaLevel: 0,
  islandRadius: 88,
  deepWaterLimit: -0.75,
  // The day its first rail was laid.
  seed: 20261222,
} as const satisfies WorldConfig;
