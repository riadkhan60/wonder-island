/**
 * The marble run: a wide channel sunk into the meadow that goes right round
 * the fair, with a fork in the east. There a ball can go the long way, which
 * swings out and drops early, or the short way, which stays up on the grassy
 * hilltop and drops only at its end. Here is where it goes, how high it lies,
 * how wide it is and how its bends lean. The ground is shaped from this, its
 * painted lining is laid on it, and the race goes round it.
 */
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { bendAt, groundTrack, nearestOnTrack, poseAt, roundedLoop, wrapAlong, type Track } from "../track";
import type { Point2 } from "../types";
import { LEAN, RUN, RUN_BOWL, RUN_CORNERS, RUN_HEIGHTS, SHORT_HEIGHTS, SHORT_LINE } from "./sites";

/** The middle of the run, once round: the long way at the fork. */
export const RUN_TRACK: Track = roundedLoop(RUN_CORNERS, 1);
/** The middle of the short way, from where it leaves the run to where it joins it again. */
export const SHORT_TRACK: Track = groundTrack(SHORT_LINE, 10);

/** One of the two ways: the run itself, long way and all, or the short way at the fork. */
export type RunWay = "run" | "short";

export const trackOf = (way: RunWay): Track => (way === "run" ? RUN_TRACK : SHORT_TRACK);

// ---------------------------------------------------------------------------
// How high it lies
// ---------------------------------------------------------------------------

/** A smooth line through heights at distances along a track, which never goes above or below the two it is between. */
interface Profile {
  at: readonly number[];
  y: readonly number[];
  /** How much it climbs at each of them. */
  climb: readonly number[];
  /** How long the loop is that it goes round, or null for a way with two ends. */
  round: number | null;
}

function profile(track: Track, points: readonly (Point2 & { y: number })[]): Profile {
  const marks = points
    .map((p) => ({ at: nearestOnTrack(track, p.x, p.z)!.along, y: p.y }))
    .sort((a, b) => a.at - b.at);
  const n = marks.length;
  const round = track.closed ? track.length : null;
  /** How much it climbs from one mark to the next. */
  const rise = (i: number): number | null => {
    if (round === null && (i < 0 || i >= n - 1)) return null;
    const a = marks[(i + n) % n];
    const b = marks[(i + 1 + n) % n];
    const gap = round === null ? b.at - a.at : (b.at - a.at + round) % round;
    return (b.y - a.y) / gap;
  };
  const climb = marks.map((_, i) => {
    const before = rise(i - 1);
    const after = rise(i);
    if (before === null || after === null) return 0;
    // Level at the top of every rise and the bottom of every dip, so that it never swings past them.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return { at: marks.map((m) => m.at), y: marks.map((m) => m.y), climb, round };
}

function heightOn(p: Profile, along: number): number {
  const n = p.at.length;
  if (p.round === null) {
    if (along <= p.at[0]) return p.y[0];
    if (along >= p.at[n - 1]) return p.y[n - 1];
  }
  let i = n - 1;
  while (i > 0 && p.at[i] > along) i--;
  if (p.at[i] > along) i = n - 1;
  const next = (i + 1) % n;
  const span = p.round === null ? p.at[next] - p.at[i] : (p.at[next] - p.at[i] + p.round) % p.round;
  const far = p.round === null ? along - p.at[i] : (along - p.at[i] + p.round) % p.round;
  const t = far / span;
  const s = 1 - t;
  return s * s * (1 + 2 * t) * p.y[i] + t * t * (3 - 2 * t) * p.y[next] + t * s * span * (s * p.climb[i] - t * p.climb[next]);
}

const RUN_PROFILE = profile(RUN_TRACK, RUN_HEIGHTS);
const SHORT_PROFILE = profile(SHORT_TRACK, SHORT_HEIGHTS);

/** How high the bottom of the channel is, so far along one of the two ways. */
export function runFloor(way: RunWay, along: number): number {
  return way === "run" ? heightOn(RUN_PROFILE, wrapAlong(RUN_TRACK, along)) : heightOn(SHORT_PROFILE, along);
}

// ---------------------------------------------------------------------------
// How wide it is, and how it leans
// ---------------------------------------------------------------------------

/** What the channel is like at each metre along a way, worked out once: how it leans, and how much of a bowl it is. */
interface Shape {
  lean: Float32Array;
  bowl: Float32Array;
}

function shapeOf(track: Track): Shape {
  const n = Math.ceil(track.length) + 1;
  const bends = Array.from({ length: n }, (_, i) => bendAt(track, i, 2));
  const at = (i: number) => (track.closed ? bends[((i % (n - 1)) + (n - 1)) % (n - 1)] : bends[clamp(i, 0, n - 1)]);
  const lean = new Float32Array(n);
  const bowl = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // Spread over some metres either way, so that a bend begins to lean before it begins to turn.
    let sum = 0;
    let weight = 0;
    for (let k = -7; k <= 7; k++) {
      const w = 1 - Math.abs(k) / 8;
      sum += at(i + k) * w;
      weight += w;
    }
    lean[i] = clamp(sum / weight / LEAN.tightest, -1, 1) * LEAN.most;
    const spot = poseAt(track, i);
    bowl[i] = track === RUN_TRACK ? smoothstep(RUN_BOWL.reach + 7, RUN_BOWL.reach - 1, Math.hypot(spot.x - RUN_BOWL.x, spot.z - RUN_BOWL.z)) : 0;
  }
  return { lean, bowl };
}

const SHAPES: Readonly<Record<RunWay, Shape>> = { run: shapeOf(RUN_TRACK), short: shapeOf(SHORT_TRACK) };

function sampled(values: Float32Array, along: number): number {
  const i = clamp(Math.floor(along), 0, values.length - 2);
  return lerp(values[i], values[i + 1], clamp(along - i, 0, 1));
}

/** How much of a bowl the channel is, from 0 to 1. */
export const bowlShare = (way: RunWay, along: number): number => sampled(SHAPES[way].bowl, along);

/** How far the channel's sides reach from its middle. */
export const runHalf = (way: RunWay, along: number): number => lerp(RUN.half, RUN.bowlHalf, bowlShare(way, along));

/**
 * How high the channel is over the bottom of it, `side` metres to the right
 * of its middle: a round trough whose outer side is higher in a bend.
 */
export function troughHeight(way: RunWay, along: number, side: number): number {
  const half = runHalf(way, along);
  const high = lerp(RUN.side, RUN.bowlSide, bowlShare(way, along));
  // A bend to the right leans to the right: its left side, the outer one, is the higher.
  const lean = -sampled(SHAPES[way].lean, along) * side;
  const t = Math.abs(side) / half;
  // Past its side it goes on up a little and rounds off into the lip.
  const wall = t <= 1 ? high * t * t : high + (1 - Math.exp(-(Math.abs(side) - half) * 1.6)) * high * 0.18;
  // The bottom of a leaning trough is moved towards the inside; it is no lower than the middle of a level one.
  const lowest = -(sampled(SHAPES[way].lean, along) ** 2 * half * half) / (4 * high);
  return wall + lean - lowest;
}

// ---------------------------------------------------------------------------
// Finding the nearest part of it
// ---------------------------------------------------------------------------

/** How far from its middle the run shapes the ground at all. */
export const RUN_REACH = RUN.bowlHalf + RUN.lip + RUN.meet;

/** Where a spot is against one of the two ways. */
export interface OnRun {
  way: RunWay;
  along: number;
  /** To the right of the middle, going the way the run goes; less than nothing to the left. */
  side: number;
  distance: number;
}

/** The stretches of a track near each square of the ground, so that finding the nearest looks at a few and not at all of them. */
interface Buckets {
  track: Track;
  cells: Map<number, number[]>;
}
const CELL = 8;
const cellKey = (i: number, j: number) => (i + 64) * 256 + (j + 64);

function buckets(track: Track): Buckets {
  const cells = new Map<number, number[]>();
  const pad = RUN_REACH + CELL * 0.75;
  for (let k = 0; k + 1 < track.xs.length; k++) {
    const x = (track.xs[k] + track.xs[k + 1]) / 2;
    const z = (track.zs[k] + track.zs[k + 1]) / 2;
    for (let i = Math.floor((x - pad) / CELL); i <= Math.floor((x + pad) / CELL); i++) {
      for (let j = Math.floor((z - pad) / CELL); j <= Math.floor((z + pad) / CELL); j++) {
        if (Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z) > pad) continue;
        const key = cellKey(i, j);
        const list = cells.get(key);
        if (list) list.push(k);
        else cells.set(key, [k]);
      }
    }
  }
  return { track, cells };
}

const BUCKETS: Readonly<Record<RunWay, Buckets>> = { run: buckets(RUN_TRACK), short: buckets(SHORT_TRACK) };

/** The nearest spot on one of the two ways, if it is near enough for the run to shape the ground there. */
export function nearestOnWay(way: RunWay, x: number, z: number): OnRun | null {
  const { track, cells } = BUCKETS[way];
  const near = cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!near) return null;
  let distance = Infinity;
  let along = 0;
  let side = 0;
  for (const i of near) {
    const ax = track.xs[i];
    const az = track.zs[i];
    const ex = track.xs[i + 1] - ax;
    const ez = track.zs[i + 1] - az;
    const lengthSq = ex * ex + ez * ez || 1;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / lengthSq, 0, 1);
    const px = x - ax - ex * t;
    const pz = z - az - ez * t;
    const d = Math.hypot(px, pz);
    if (d >= distance) continue;
    distance = d;
    along = track.along[i] + (track.along[i + 1] - track.along[i]) * t;
    side = d * Math.sign(px * -ez + pz * ex || 1);
  }
  return distance > RUN_REACH ? null : { way, along, side, distance };
}

/** The way a spot is in or nearest to: whichever channel's side it is further inside. */
export function nearestOnRun(x: number, z: number): OnRun | null {
  const run = nearestOnWay("run", x, z);
  const short = nearestOnWay("short", x, z);
  if (!run || !short) return run ?? short;
  return short.distance - runHalf("short", short.along) < run.distance - runHalf("run", run.along) ? short : run;
}

/** True inside the channel, up to the top of its sides. */
export function onRun(x: number, z: number): boolean {
  const near = nearestOnRun(x, z);
  return near !== null && near.distance <= runHalf(near.way, near.along);
}
