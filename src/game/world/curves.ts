/** Smooth lines through hand-placed points: rivers and footpaths. */
import { clamp, distanceToSegment2D } from "@/game/core/math";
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

/**
 * Writes the way from the nearest spot on any of several lines to a point, and
 * gives how much further off the next of the lines is: little where two of
 * them fork, for there the way soon leads from the other one.
 */
export function pathsOffset(paths: readonly (readonly Point2[])[], x: number, z: number, out: { x: number; z: number }): number {
  let best = Infinity;
  let next = Infinity;
  for (const path of paths) {
    const before = best;
    let own = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
      const [a, b] = [path[i], path[i + 1]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const long = dx * dx + dz * dz;
      const t = long > 0 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / long, 0, 1) : 0;
      const [ox, oz] = [x - a.x - dx * t, z - a.z - dz * t];
      const far = ox * ox + oz * oz;
      own = Math.min(own, far);
      if (far >= best) continue;
      best = far;
      out.x = ox;
      out.z = oz;
    }
    next = Math.min(next, Math.max(own, before));
  }
  return Math.sqrt(next) - Math.sqrt(best);
}

/** A little way stops this far before whoever stands at the end of it: its round end reaches their feet. */
const DOORSTEP = 0.9;

/**
 * Little ways from the nearest path to everybody who stands beside one, so
 * that every path is seen to arrive at somebody. Nobody further off than
 * `reach` gets one: they stand in the open, or have a path of their own.
 */
export function waysTo(paths: readonly (readonly Point2[])[], spots: readonly Point2[], reach = 8): Point2[][] {
  const away = { x: 0, z: 0 };
  return spots.flatMap(({ x, z }) => {
    pathsOffset(paths, x, z, away);
    const far = Math.hypot(away.x, away.z);
    if (far > reach || far < DOORSTEP * 2) return [];
    const short = DOORSTEP / far;
    return [[{ x: x - away.x, z: z - away.z }, { x: x - away.x * short, z: z - away.z * short }]];
  });
}
