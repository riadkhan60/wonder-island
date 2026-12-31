/** Ways through a model, and the three of them, square to each other, in which a heap of weighted arrows spreads. */
import type { Vec3 } from "../lib/geometry";

export const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const crossed = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A way square to another: what is left of the first of these that is not nearly the same as it. */
export function squareTo(way: Readonly<Vec3>, ...wanted: readonly Readonly<Vec3>[]): Vec3 {
  let [best, most]: [Vec3, number] = [[1, 0, 0], 0.34];
  for (const each of wanted) {
    const off = dot(each, way);
    const left: Vec3 = [each[0] - off * way[0], each[1] - off * way[1], each[2] - off * way[2]];
    const long = Math.hypot(...left);
    if (long <= most) continue;
    best = [left[0] / long, left[1] / long, left[2] / long];
    most = 1;
  }
  return best;
}

export interface Axis {
  readonly way: Vec3;
  /** How much of the arrows goes that way. */
  readonly share: number;
}

/** Adds an arrow to a heap: six sums, of x by x, y by y, z by z, x by y, x by z and y by z. */
export function heap(sums: number[], x: number, y: number, z: number, weight = 1): void {
  sums[0] += weight * x * x;
  sums[1] += weight * y * y;
  sums[2] += weight * z * z;
  sums[3] += weight * x * y;
  sums[4] += weight * x * z;
  sums[5] += weight * y * z;
}

/** So many turns at the most: far fewer do, as each leaves next to nothing of what it turns away. */
const TURNS = 16;

/** The axes of a heap, the one with the most of it first. */
export function axesOf([xx, yy, zz, xy, xz, yz]: readonly number[]): Axis[] {
  // The table is turned, two axes at a time, until nothing is left in it but on its diagonal.
  const table = [xx, xy, xz, xy, yy, yz, xz, yz, zz];
  const ways = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let turn = 0; turn < TURNS; turn++) {
    let [p, q] = [0, 1];
    for (const [i, j] of [[0, 2], [1, 2]]) if (Math.abs(table[i * 3 + j]) > Math.abs(table[p * 3 + q])) [p, q] = [i, j];
    const beside = table[p * 3 + q];
    if (Math.abs(beside) <= 1e-9 * (table[0] + table[4] + table[8])) break;
    const lean = (table[q * 4] - table[p * 4]) / (2 * beside);
    const tan = (lean < 0 ? -1 : 1) / (Math.abs(lean) + Math.hypot(lean, 1));
    const cos = 1 / Math.hypot(tan, 1);
    const sin = tan * cos;
    const mix = (of: number[], i: number, j: number) => ([of[i], of[j]] = [cos * of[i] - sin * of[j], sin * of[i] + cos * of[j]]);
    for (let k = 0; k < 3; k++) mix(table, k * 3 + p, k * 3 + q);
    for (let k = 0; k < 3; k++) mix(table, p * 3 + k, q * 3 + k);
    for (let k = 0; k < 3; k++) mix(ways, k * 3 + p, k * 3 + q);
  }
  return [0, 1, 2].map((i): Axis => ({ way: [ways[i], ways[3 + i], ways[6 + i]], share: table[i * 4] })).sort((a, b) => b.share - a.share);
}
