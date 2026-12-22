import type { WorldConfig } from "../types";

/** Measurements of the Rainbow Forest island, in world units (about 1 unit = 1 bunny hop). */
export const WORLD = {
  /** Side length of the square terrain patch, centred on the origin. */
  size: 128,
  /** Terrain cells per side. One cell per unit keeps the mesh light for phones. */
  segments: 128,
  seaLevel: 0,
  /** Average distance from the island centre to the underwater shelf edge. */
  islandRadius: 46,
  /**
   * Milo wades through shallow water but never swims: ground lower than this
   * is simply out of bounds, which keeps him on the island without walls.
   */
  deepWaterLimit: -0.75,
  /** Seed for everything procedural, so the island is identical on every device. */
  seed: 20260607,
} as const satisfies WorldConfig;
