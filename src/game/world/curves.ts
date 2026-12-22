/** Smooth lines through hand-placed points: rivers and footpaths. */
import { distanceToSegment2D } from "@/game/core/math";
import type { Point2 } from "./types";

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/** A smooth curve through every point, as a list of closely spaced points. */
export function sampleSpline(points: readonly Point2[], samplesPerSegment: number): Point2[] {
  const out: Point2[] = [];
  const last = points.length - 1;
  for (let i = 0; i < last; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(last, i + 2)];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      out.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  out.push({ ...points[last] });
  return out;
}

/** Distance from a point to a line drawn through `points`. */
export function polylineDistance(points: readonly Point2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const d = distanceToSegment2D(x, z, a.x, a.z, b.x, b.z);
    if (d < best) best = d;
  }
  return best;
}

/** Distance from a point to the nearest of several lines. */
export function pathsDistance(paths: readonly (readonly Point2[])[], x: number, z: number): number {
  let best = Infinity;
  for (const path of paths) {
    const d = polylineDistance(path, x, z);
    if (d < best) best = d;
  }
  return best;
}
