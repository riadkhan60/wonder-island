/**
 * A world's height function sampled on a grid, which the renderer, the physics
 * collider and the game logic all share.
 */
import { clamp } from "@/game/core/math";

export type HeightFunction = (x: number, z: number) => number;

export interface HeightGrid {
  /** World-space side length. */
  size: number;
  /** Cells per side; there are (segments + 1)^2 heights. */
  segments: number;
  /** Row-major heights: index = iz * (segments + 1) + ix. */
  heights: Float32Array;
}

/** Samples a height function on the terrain grid. */
export function buildHeightGrid(height: HeightFunction, size: number, segments: number): HeightGrid {
  const n = segments + 1;
  const heights = new Float32Array(n * n);
  const cell = size / segments;
  const half = size / 2;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      heights[iz * n + ix] = height(-half + ix * cell, -half + iz * cell);
    }
  }
  return { size, segments, heights };
}

/**
 * Fast height lookup that matches the rendered triangles exactly: each cell is
 * split along the diagonal from (ix, iz) to (ix + 1, iz + 1).
 */
export function sampleHeightGrid(grid: HeightGrid, x: number, z: number): number {
  const { size, segments, heights } = grid;
  const cell = size / segments;
  const gx = clamp((x + size / 2) / cell, 0, segments);
  const gz = clamp((z + size / 2) / cell, 0, segments);
  const ix = Math.min(Math.floor(gx), segments - 1);
  const iz = Math.min(Math.floor(gz), segments - 1);
  const u = gx - ix;
  const v = gz - iz;
  const n = segments + 1;
  const a = heights[iz * n + ix];
  const d = heights[iz * n + ix + 1];
  const b = heights[(iz + 1) * n + ix];
  const c = heights[(iz + 1) * n + ix + 1];
  return v >= u ? a + (c - b) * u + (b - a) * v : a + (d - a) * u + (c - d) * v;
}

/**
 * Rapier heightfields want column-major data (x columns of z rows); our grid is
 * row-major, so this transposes it.
 */
export function toRapierHeights(rowMajor: Float32Array, segments: number): Float32Array {
  const n = segments + 1;
  const out = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      out[ix * n + iz] = rowMajor[iz * n + ix];
    }
  }
  return out;
}

/** Steepness of the ground in degrees (0 = flat). */
export function slopeDegrees(height: HeightFunction, x: number, z: number, epsilon = 0.5): number {
  const dx = (height(x + epsilon, z) - height(x - epsilon, z)) / (2 * epsilon);
  const dz = (height(x, z + epsilon) - height(x, z - epsilon)) / (2 * epsilon);
  return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
}
