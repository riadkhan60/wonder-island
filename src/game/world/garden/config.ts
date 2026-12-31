import type { WorldConfig } from "../types";

/**
 * Measurements of Dewdrop Garden, in world units (about 1 unit = 1 bunny hop).
 * It is as wide as Builder's Town: a dragonfly is about as quick as the
 * digger is slow, but it is the height above it that makes this world big.
 */
export const WORLD = {
  size: 220,
  segments: 192,
  seaLevel: 0,
  islandRadius: 84,
  deepWaterLimit: -0.75,
  // The morning its first dewdrop fell.
  seed: 20261222,
} as const satisfies WorldConfig;

/**
 * The camera looks up more than on the other islands: the heads of the
 * flowers, and not only their stems, are in the picture as Milo walks.
 */
export const CAMERA_PITCH = 0.2;
