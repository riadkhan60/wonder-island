/**
 * The way for a boat over the harbour's water: round a jetty, the Rock or a
 * buoy where one is in between, and straight on where nothing is. It is what
 * the arrows of the two sailed games point along, so that a child who follows
 * one is never led nose on into a jetty.
 *
 * The karts' way (`kartWay.ts`) keeps well away from deep water; a boat may
 * lie right up against a jetty and still be shown the way off it.
 */
import { BOAT, type BoatWater } from "./boat";

type Spot = { x: number; z: number };

export const SEA_WAY = {
  /** How wide a square of the water is, in metres, and how far past the spots sailed to it is looked over. */
  cell: 2,
  past: 30,
  /** The least room past its own reach the boat is led by, and the room below which a place counts as narrow. */
  room: 0.4,
  wide: 2,
  /** How much longer a way through a narrow place counts as. */
  narrow: 1.6,
  /** How many squares along the way the arrow looks at the most, and how finely it looks along a straight run. */
  look: 14,
  step: 0.7,
} as const;

interface Sea {
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  /** How far the middle of every square is from the nearest thing in the way of a boat: less than nothing inside it. */
  room: Float64Array;
  /** For each spot sailed to, how far every square is from it by water. */
  far: Map<string, Float64Array>;
}

/** Looked over once for each water. */
const SEAS = new WeakMap<BoatWater, Sea>();

/** How much room a boat has at a point, past its own reach. */
function roomAt(water: BoatWater, x: number, z: number): number {
  let room = -water.edge(x, z);
  for (const thing of water.obstacles) room = Math.min(room, Math.hypot(thing.x - x, thing.z - z) - thing.reach);
  return room - BOAT.reach;
}

const middle = (sea: Sea, k: number): Spot => ({ x: sea.minX + ((k % sea.cols) + 0.5) * SEA_WAY.cell, z: sea.minZ + (Math.floor(k / sea.cols) + 0.5) * SEA_WAY.cell });

function lookOver(water: BoatWater, spots: readonly Spot[]): Sea {
  const minX = Math.min(...spots.map((s) => s.x)) - SEA_WAY.past;
  const minZ = Math.min(...spots.map((s) => s.z)) - SEA_WAY.past;
  const cols = Math.ceil((Math.max(...spots.map((s) => s.x)) + SEA_WAY.past - minX) / SEA_WAY.cell);
  const rows = Math.ceil((Math.max(...spots.map((s) => s.z)) + SEA_WAY.past - minZ) / SEA_WAY.cell);
  const sea: Sea = { minX, minZ, cols, rows, room: new Float64Array(cols * rows), far: new Map() };
  for (let k = 0; k < sea.room.length; k++) {
    const m = middle(sea, k);
    sea.room[k] = roomAt(water, m.x, m.z);
  }
  return sea;
}

/** Looks over a game's water as the game begins, while Milo is getting ready, rather than on the way. */
export function readySea(water: BoatWater, spots: readonly Spot[]): void {
  seaOf(water, spots);
}

function seaOf(water: BoatWater, spots: readonly Spot[]): Sea {
  let sea = SEAS.get(water);
  if (!sea) SEAS.set(water, (sea = lookOver(water, spots)));
  return sea;
}

/** Whether a boat can go straight from `a` to within `short` of `b`. */
function clear(water: BoatWater, a: Spot, b: Spot, short: number): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const run = length - short;
  if (run <= 0) return true;
  const steps = Math.ceil(run / SEA_WAY.step);
  for (let i = 1; i <= steps; i++) {
    const t = (run * i) / steps;
    if (roomAt(water, a.x + ((b.x - a.x) * t) / length, a.z + ((b.z - a.z) * t) / length) < SEA_WAY.room) return false;
  }
  return true;
}

/** The squares round a square that a boat can go to from it, and how far each is. Never corner to corner past a shut one. */
function around(sea: Sea, k: number, each: (n: number, far: number) => void): void {
  const i = k % sea.cols;
  const j = Math.floor(k / sea.cols);
  const open = (a: number, b: number) => a >= 0 && b >= 0 && a < sea.cols && b < sea.rows && sea.room[b * sea.cols + a] >= SEA_WAY.room;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      if ((di === 0 && dj === 0) || !open(i + di, j + dj) || !open(i + di, j) || !open(i, j + dj)) continue;
      const n = (j + dj) * sea.cols + i + di;
      each(n, SEA_WAY.cell * Math.hypot(di, dj) * (sea.room[n] < SEA_WAY.wide ? SEA_WAY.narrow : 1));
    }
  }
}

/** How far every square is from a spot by water: spread outwards from it until nothing gets nearer. */
function spread(sea: Sea, spot: Spot, within: number): Float64Array {
  const far = new Float64Array(sea.room.length).fill(Infinity);
  let edge: number[] = [];
  for (let k = 0; k < far.length; k++) {
    const m = middle(sea, k);
    if (sea.room[k] < SEA_WAY.room || Math.hypot(m.x - spot.x, m.z - spot.z) > within) continue;
    far[k] = 0;
    edge.push(k);
  }
  while (edge.length > 0) {
    const next: number[] = [];
    for (const k of edge) {
      around(sea, k, (n, step) => {
        if (far[k] + step >= far[n] - 1e-9) return;
        far[n] = far[k] + step;
        next.push(n);
      });
    }
    edge = next;
  }
  return far;
}

/** The square to join the way at: the best of those near the boat, one it can go straight to if there is any. */
function joinAt(water: BoatWater, sea: Sea, far: Float64Array, from: Spot): number {
  const i = Math.floor((from.x - sea.minX) / SEA_WAY.cell);
  const j = Math.floor((from.z - sea.minZ) / SEA_WAY.cell);
  let best = -1;
  let score = Infinity;
  for (let b = Math.max(0, j - 2); b <= Math.min(sea.rows - 1, j + 2); b++) {
    for (let a = Math.max(0, i - 2); a <= Math.min(sea.cols - 1, i + 2); a++) {
      const k = b * sea.cols + a;
      if (far[k] === Infinity) continue;
      const m = middle(sea, k);
      const all = far[k] + Math.hypot(m.x - from.x, m.z - from.z);
      // One it cannot go straight to counts as a long way off, and is taken only when there is no other.
      const counted = all + (all < score && !clear(water, from, m, 0) ? 1000 : 0);
      if (counted < score) {
        score = counted;
        best = k;
      }
    }
  }
  return best;
}

/** How far every square is from `spots[index]`, worked out once for each spot sailed to. */
function farFrom(sea: Sea, spot: Spot, within: number): Float64Array {
  const name = `${spot.x},${spot.z},${within}`;
  let far = sea.far.get(name);
  if (!far) sea.far.set(name, (far = spread(sea, spot, within)));
  return far;
}

/** The squares on the way from one of them, `most` at the most: each the nearest to the spot of those round the last. */
function squaresOn(sea: Sea, far: Float64Array, start: number, most: number): number[] {
  const way = [start];
  while (way.length < most && far[way[way.length - 1]] > 0) {
    let next = way[way.length - 1];
    around(sea, next, (n) => {
      if (far[n] < far[next]) next = n;
    });
    if (next === way[way.length - 1]) break;
    way.push(next);
  }
  return way;
}

/** The whole way by water from `from` to `spots[index]`, square by square, from the one and to the other; nothing where there is none. */
export function seaPath(water: BoatWater, spots: readonly Spot[], index: number, within: number, from: Spot): Spot[] {
  const sea = seaOf(water, spots);
  const far = farFrom(sea, spots[index], within);
  const start = joinAt(water, sea, far, from);
  if (start < 0) return [];
  return [{ x: from.x, z: from.z }, ...squaresOn(sea, far, start, Infinity).map((k) => middle(sea, k)), { x: spots[index].x, z: spots[index].z }];
}

/**
 * Which way to head from `from` for `spots[index]`, which is reached once
 * `within` of it: straight for it when nothing is in between, or else for the
 * farthest part of the way there that can be sailed straight to. `spots` are
 * all the places the game sails to on this water.
 */
export function seaYaw(water: BoatWater, spots: readonly Spot[], index: number, within: number, from: Spot): number {
  const spot = spots[index];
  const heading = (to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);
  if (clear(water, from, spot, within)) return heading(spot);
  const sea = seaOf(water, spots);
  const far = farFrom(sea, spot, within);
  const start = joinAt(water, sea, far, from);
  if (start < 0) return heading(spot);
  const way = squaresOn(sea, far, start, SEA_WAY.look);
  for (let i = way.length - 1; i > 0; i--) if (clear(water, from, middle(sea, way[i]), 0)) return heading(middle(sea, way[i]));
  return heading(middle(sea, start));
}
