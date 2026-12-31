/** Where the open water of an island is, as far as it matters to what is seen in it: rivers, ponds and the sea are all land that lies below the sea. */
import { clamp } from "@/game/core/math";
import type { HeightGrid } from "@/game/world/heights";

export interface Shore {
  /** How far the nearest water is from a place, in metres: nothing on it, and nothing beyond the land. */
  away(x: number, z: number): number;
}

/** So deep, in metres, the land must lie for the water over it to count. */
const WET = 0.05;

/** Walks over the island's corners twice, there and back, and hands on from each to the next how far the water is. */
export function shoreOf({ size, segments, heights }: HeightGrid, seaLevel: number): Shore {
  const n = segments + 1;
  const cell = size / segments;
  const across = cell * Math.SQRT2;
  const away = new Float32Array(n * n);
  for (let i = 0; i < away.length; i++) away[i] = heights[i] < seaLevel - WET ? 0 : Infinity;
  const nearer = (i: number, from: number, step: number) => {
    if (away[from] + step < away[i]) away[i] = away[from] + step;
  };
  for (let z = 0, i = 0; z < n; z++) {
    for (let x = 0; x < n; x++, i++) {
      if (x > 0) nearer(i, i - 1, cell);
      if (z > 0) nearer(i, i - n, cell);
      if (z > 0 && x > 0) nearer(i, i - n - 1, across);
      if (z > 0 && x < segments) nearer(i, i - n + 1, across);
    }
  }
  for (let z = n - 1, i = away.length - 1; z >= 0; z--) {
    for (let x = n - 1; x >= 0; x--, i--) {
      if (x < segments) nearer(i, i + 1, cell);
      if (z < segments) nearer(i, i + n, cell);
      if (z < segments && x < segments) nearer(i, i + n + 1, across);
      if (z < segments && x > 0) nearer(i, i + n - 1, across);
    }
  }
  return {
    away(x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) > size / 2) return 0;
      const at = (place: number) => clamp(Math.round((place + size / 2) / cell), 0, segments);
      return away[at(z) * n + at(x)];
    },
  };
}

/** The camera is about so many metres above the water, and what is further from it than this is too small in the water to matter. */
const EYE = 6.5;
const FURTHEST = 50;

/**
 * How high over the water something has to be to be seen in it, by how far
 * it stands behind the shore: from where a child looks, a flat thing on the
 * land is never in the water, and a tall one only as far as it looks over
 * the land before it.
 */
export const lowestSeen = (away: number): number => (away >= FURTHEST ? Infinity : (EYE * away) / (FURTHEST - away));
