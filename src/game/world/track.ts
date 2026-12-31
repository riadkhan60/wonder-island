/**
 * Smooth lines that something travels along: the sled run, the eagle's loop
 * through the sky, the kart circuit. A track is sampled once into closely spaced points, with
 * the distance along it at each, so that finding a point by how far along it
 * is, or the nearest point to somewhere, is quick and the same everywhere.
 */
import type { Point2, Point3 } from "./types";

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** A track on the ground, or in the sky: closely spaced points and how far along each one is. */
export interface Track {
  xs: Float64Array;
  zs: Float64Array;
  /** Heights, for a track in the sky; zeros for one on the ground. */
  ys: Float64Array;
  /** Distance along the track at each point, from 0 at the first. */
  along: Float64Array;
  length: number;
  /** True for a loop: travelling past its end carries on from its start. */
  closed: boolean;
  /** A box round every point, for a quick "nowhere near" answer. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function finish(xs: number[], zs: number[], ys: number[], closed: boolean): Track {
  const n = xs.length;
  const along = new Float64Array(n);
  for (let i = 1; i < n; i++) along[i] = along[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1], ys[i] - ys[i - 1]);
  return {
    xs: Float64Array.from(xs),
    zs: Float64Array.from(zs),
    ys: Float64Array.from(ys),
    along,
    length: along[n - 1],
    closed,
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

/** A smooth open track on the ground through every point, from the first to the last. */
export function groundTrack(points: readonly Point2[], samplesPerSegment = 16): Track {
  const xs: number[] = [];
  const zs: number[] = [];
  const last = points.length - 1;
  for (let i = 0; i < last; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(last, i + 2)];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      xs.push(catmullRom(p0.x, p1.x, p2.x, p3.x, t));
      zs.push(catmullRom(p0.z, p1.z, p2.z, p3.z, t));
    }
  }
  xs.push(points[last].x);
  zs.push(points[last].z);
  return finish(xs, zs, new Array<number>(xs.length).fill(0), false);
}

/** A smooth loop on the ground, through every point and back to the first: a circuit to drive round. */
export function groundLoop(points: readonly Point2[], samplesPerSegment = 16): Track {
  const xs: number[] = [];
  const zs: number[] = [];
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      xs.push(catmullRom(p0.x, p1.x, p2.x, p3.x, t));
      zs.push(catmullRom(p0.z, p1.z, p2.z, p3.z, t));
    }
  }
  // Back to the very first point, so the loop closes.
  xs.push(points[0].x);
  zs.push(points[0].z);
  return finish(xs, zs, new Array<number>(xs.length).fill(0), true);
}

/** A corner of a circuit: where two of its straights would meet, and how wide the bend that rounds it off is. */
export interface RoundedCorner extends Point2 {
  radius: number;
}

/**
 * A loop on the ground made of straights joined by round bends, as a race
 * circuit is: each corner is rounded off by a part of a circle of its own
 * radius, so every bend is exactly as sharp as asked for and the straights
 * are truly straight. It starts in the middle of the straight that leads to
 * its first corner. Points are laid about `spacing` apart.
 */
export function roundedLoop(corners: readonly RoundedCorner[], spacing = 1): Track {
  const n = corners.length;
  const at = (i: number) => corners[((i % n) + n) % n];
  /** For each corner: where its bend begins and ends, the middle of its circle, and how far it turns (to the right is positive). */
  const bends = corners.map((corner, i) => {
    const before = at(i - 1);
    const after = at(i + 1);
    const inLength = Math.hypot(corner.x - before.x, corner.z - before.z);
    const outLength = Math.hypot(after.x - corner.x, after.z - corner.z);
    const inX = (corner.x - before.x) / inLength;
    const inZ = (corner.z - before.z) / inLength;
    const outX = (after.x - corner.x) / outLength;
    const outZ = (after.z - corner.z) / outLength;
    const turn = Math.atan2(inX * outZ - inZ * outX, inX * outX + inZ * outZ);
    const cut = corner.radius * Math.tan(Math.abs(turn) / 2);
    const side = turn >= 0 ? 1 : -1;
    const startX = corner.x - inX * cut;
    const startZ = corner.z - inZ * cut;
    return {
      startX,
      startZ,
      endX: corner.x + outX * cut,
      endZ: corner.z + outZ * cut,
      // The right of the way in is (-inZ, inX).
      centreX: startX - inZ * corner.radius * side,
      centreZ: startZ + inX * corner.radius * side,
      turn,
      cut,
      radius: corner.radius,
      outLength,
    };
  });
  for (let i = 0; i < n; i++) {
    const next = bends[(i + 1) % n];
    if (bends[i].cut + next.cut > bends[i].outLength + 1e-9) {
      throw new Error(`The bends at corners ${i} and ${(i + 1) % n} do not fit between them.`);
    }
  }

  const xs: number[] = [];
  const zs: number[] = [];
  const push = (x: number, z: number) => {
    const last = xs.length - 1;
    if (last >= 0 && Math.hypot(x - xs[last], z - zs[last]) < 1e-6) return;
    xs.push(x);
    zs.push(z);
  };
  /** A straight from one point to another, the last point left for whatever comes next. */
  const straight = (ax: number, az: number, bx: number, bz: number) => {
    const length = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(length / spacing));
    for (let k = 0; k < steps; k++) push(ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps);
  };

  const lastBend = bends[n - 1];
  const startX = (lastBend.endX + bends[0].startX) / 2;
  const startZ = (lastBend.endZ + bends[0].startZ) / 2;
  straight(startX, startZ, bends[0].startX, bends[0].startZ);
  for (let i = 0; i < n; i++) {
    const bend = bends[i];
    const steps = Math.max(1, Math.ceil((bend.radius * Math.abs(bend.turn)) / spacing));
    const fromX = bend.startX - bend.centreX;
    const fromZ = bend.startZ - bend.centreZ;
    for (let k = 0; k < steps; k++) {
      const a = (bend.turn * k) / steps;
      push(bend.centreX + fromX * Math.cos(a) - fromZ * Math.sin(a), bend.centreZ + fromX * Math.sin(a) + fromZ * Math.cos(a));
    }
    if (i < n - 1) straight(bend.endX, bend.endZ, bends[i + 1].startX, bends[i + 1].startZ);
    else straight(bend.endX, bend.endZ, startX, startZ);
  }
  // Back to the very first point, so the loop closes.
  xs.push(xs[0]);
  zs.push(zs[0]);
  return finish(xs, zs, new Array<number>(xs.length).fill(0), true);
}

/**
 * A loop of straights and round bends up in the air: laid out as one on the
 * ground is, going smoothly up and down between the heights given for places
 * near it, and level at each of them.
 */
export function roundedSkyLoop(corners: readonly RoundedCorner[], heights: readonly Point3[], spacing = 1): Track {
  const flat = roundedLoop(corners, spacing);
  const marks = heights.map((h) => ({ along: nearestOnTrack(flat, h.x, h.z)!.along, y: h.y })).sort((a, b) => a.along - b.along);
  const last = marks.length - 1;
  const ys = Array.from(flat.along, (d) => {
    let next = marks.findIndex((m) => m.along > d);
    if (next < 0) next = 0;
    const from = marks[next === 0 ? last : next - 1];
    const to = marks[next];
    const span = (to.along - from.along + flat.length) % flat.length || flat.length;
    const t = ((d - from.along + flat.length) % flat.length) / span;
    return from.y + (to.y - from.y) * t * t * (3 - 2 * t);
  });
  return finish(Array.from(flat.xs), Array.from(flat.zs), ys, true);
}

/** A smooth loop through the sky, through every point and back to the first. */
export function skyLoop(points: readonly Point3[], samplesPerSegment = 16): Track {
  const xs: number[] = [];
  const zs: number[] = [];
  const ys: number[] = [];
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      xs.push(catmullRom(p0.x, p1.x, p2.x, p3.x, t));
      zs.push(catmullRom(p0.z, p1.z, p2.z, p3.z, t));
      ys.push(catmullRom(p0.y, p1.y, p2.y, p3.y, t));
    }
  }
  // Back to the very first point, so the loop closes.
  xs.push(points[0].x);
  zs.push(points[0].z);
  ys.push(points[0].y);
  return finish(xs, zs, ys, true);
}

/** Where a point a distance `s` along a track is, and which way the track runs there. */
export interface TrackPose {
  x: number;
  y: number;
  z: number;
  /** Unit direction along the track, on the ground. */
  dirX: number;
  dirZ: number;
  /** How much the track climbs per unit along the ground (negative going down). */
  climb: number;
}

/** Wraps a distance into a loop's length; clamps it to an open track's ends. */
export function wrapAlong(track: Track, s: number): number {
  if (track.closed) return ((s % track.length) + track.length) % track.length;
  return Math.min(track.length, Math.max(0, s));
}

/**
 * How far ahead along a track one place is of another: less than nothing if it
 * is behind. Round a loop it is measured the shorter way, so a place just past
 * the start line is a little ahead of one just before it.
 */
export function aheadAlong(track: Track, from: number, to: number): number {
  const gap = to - from;
  if (!track.closed) return gap;
  const lap = track.length;
  // Into the half lap either side of nothing.
  return gap - lap * Math.round(gap / lap);
}

/** The point `s` along a track (wrapping round a loop), into `out`. */
export function poseAt(track: Track, s: number, out: TrackPose = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, climb: 0 }): TrackPose {
  const { along, xs, ys, zs } = track;
  const n = along.length;
  const d = wrapAlong(track, s);
  // Binary search for the segment that holds d.
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (along[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = along[hi] - along[lo] || 1;
  const t = Math.min(1, Math.max(0, (d - along[lo]) / span));
  out.x = xs[lo] + (xs[hi] - xs[lo]) * t;
  out.y = ys[lo] + (ys[hi] - ys[lo]) * t;
  out.z = zs[lo] + (zs[hi] - zs[lo]) * t;
  // Which way it runs: the way of this stretch at its middle, turning steadily
  // towards the way of the stretch on either side, so a thing going along it
  // turns a little at a time rather than all at once at each of its points.
  const lastStretch = n - 2;
  let other = t < 0.5 ? lo - 1 : lo + 1;
  if (track.closed) other = other < 0 ? lastStretch : other > lastStretch ? 0 : other;
  const share = other < 0 || other > lastStretch ? 0 : Math.abs(t - 0.5);
  const flat = Math.hypot(xs[hi] - xs[lo], zs[hi] - zs[lo]) || 1;
  let wayX = (xs[hi] - xs[lo]) / flat;
  let wayZ = (zs[hi] - zs[lo]) / flat;
  let climb = (ys[hi] - ys[lo]) / flat;
  if (share > 0) {
    const otherFlat = Math.hypot(xs[other + 1] - xs[other], zs[other + 1] - zs[other]) || 1;
    const blendX = wayX * (1 - share) + ((xs[other + 1] - xs[other]) / otherFlat) * share;
    const blendZ = wayZ * (1 - share) + ((zs[other + 1] - zs[other]) / otherFlat) * share;
    const blend = Math.hypot(blendX, blendZ);
    if (blend > 1e-9) {
      wayX = blendX / blend;
      wayZ = blendZ / blend;
    }
    climb = climb * (1 - share) + ((ys[other + 1] - ys[other]) / otherFlat) * share;
  }
  out.dirX = wayX;
  out.dirZ = wayZ;
  out.climb = climb;
  return out;
}

/** The nearest point of a track to a spot on the ground: how far along it is, how far away, and on which side. */
export interface TrackNearest {
  along: number;
  distance: number;
  /** Signed distance across the track: positive on the right of something travelling along it. */
  side: number;
}

/** The best answer so far of a search along a track's stretches. */
interface Search {
  distance: number;
  square: number;
  along: number;
  side: number;
}

/** Tries the stretch from point `i` to the next, keeps it if it is nearer than the best so far, and tells how near it is. */
function tryStretch(track: Track, i: number, x: number, z: number, best: Search): number {
  const { xs, zs, along } = track;
  const ax = xs[i];
  const az = zs[i];
  const ex = xs[i + 1] - ax;
  const ez = zs[i + 1] - az;
  const lengthSq = ex * ex + ez * ez || 1;
  const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / lengthSq));
  const px = ax + ex * t;
  const pz = az + ez * t;
  // Most stretches are farther off by their squares already: Math.hypot makes a new number to throw away each time, and a race
  // asks this many thousand times a second. It is asked only of one that is nearer, or as near but for the last digit.
  const square = (x - px) * (x - px) + (z - pz) * (z - pz);
  if (square > best.square * (1 + 1e-12)) return Math.sqrt(square);
  const d = Math.hypot(x - px, z - pz);
  if (d < best.distance) {
    best.square = square;
    best.distance = d;
    best.along = along[i] + (along[i + 1] - along[i]) * t;
    // Right of the direction of travel: (-dirZ, dirX).
    best.side = ((x - px) * -ez + (z - pz) * ex) / Math.sqrt(lengthSq);
  }
  return d;
}

/**
 * The nearest point of a track to (x, z), looking only within `reach` of it;
 * null when the track is further away than that.
 */
export function nearestOnTrack(track: Track, x: number, z: number, reach = Infinity): TrackNearest | null {
  if (x < track.minX - reach || x > track.maxX + reach || z < track.minZ - reach || z > track.maxZ + reach) return null;
  const best: Search = { distance: Infinity, square: Infinity, along: 0, side: 0 };
  for (let i = 0; i < track.xs.length - 1; i++) tryStretch(track, i, x, z, best);
  if (best.distance > reach) return null;
  return { along: best.along, distance: best.distance, side: best.side };
}

/** The stretch of a track that holds a distance along it. */
function stretchAt(track: Track, d: number): number {
  const { along } = track;
  let lo = 0;
  let hi = along.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (along[mid] <= d) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * The nearest point of a track to (x, z), looking only at the part of the
 * track within `window` either side of the distance `hint` along it: where
 * something was a moment ago. Unlike a search of the whole track, this keeps
 * a kart on the stretch of road it is driving, even where the circuit comes
 * back past itself close by. Round a loop it looks both ways past the start
 * line; on an open track it stops at the ends.
 */
export function nearestNear(track: Track, x: number, z: number, hint: number, window: number): TrackNearest {
  const stretches = track.xs.length - 1;
  const best: Search = { distance: Infinity, square: Infinity, along: 0, side: 0 };
  // The stretches looked at, in turn from the first, going round a loop past its end.
  const centre = wrapAlong(track, hint);
  let first = 0;
  let count = stretches;
  if (track.closed && window * 2 < track.length) {
    first = stretchAt(track, wrapAlong(track, centre - window));
    count = ((stretchAt(track, wrapAlong(track, centre + window)) - first + stretches) % stretches) + 1;
  } else if (!track.closed) {
    first = stretchAt(track, Math.max(0, centre - window));
    count = Math.max(0, stretchAt(track, Math.min(track.length, centre + window)) - first + 1);
  }
  // The stretch at the hint is one of them, so the nearest is never further away than it is. A stretch much further
  // away than that cannot have a nearer one for a while after it: no point of a stretch is further from a point of
  // the one before than two of the longest stretches, and so on.
  const longest = longestStretch(track);
  const middle = stretchAt(track, centre);
  const turn = track.closed ? (middle - first + stretches) % stretches : middle - first;
  const bound = window >= 0 && turn >= 0 && turn < count ? tryStretch(track, middle, x, z, { distance: Infinity, square: Infinity, along: 0, side: 0 }) : Infinity;
  for (let k = 0; k < count; k++) {
    const i = track.closed ? (first + k) % stretches : first + k;
    const d = tryStretch(track, i, x, z, best);
    const beyond = d - Math.min(bound, best.distance) - 1e-9 * (1 + d);
    if (beyond > 0 && longest > 0) k += Math.max(0, Math.ceil(beyond / longest) - 2);
  }
  return { along: best.along, distance: best.distance, side: best.side };
}

/** For each track, the longest of its stretches, and on a loop the step from its last point back to its first as well. */
const LONGEST = new WeakMap<Track, number>();

function longestStretch(track: Track): number {
  let longest = LONGEST.get(track);
  if (longest === undefined) {
    const { xs, zs } = track;
    const last = xs.length - 1;
    longest = 0;
    for (let i = 0; i < last; i++) longest = Math.max(longest, Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]));
    if (track.closed) longest += Math.hypot(xs[last] - xs[0], zs[last] - zs[0]);
    LONGEST.set(track, longest);
  }
  return longest;
}

/**
 * How sharply a track bends at a distance along it, as one over the radius of
 * the bend: 0 on a straight, positive where it bends to the right of the way
 * it runs and negative to the left. Measured over a few units, so a single
 * point of the track never makes it jump.
 */
export function bendAt(track: Track, s: number, span = 1.5): number {
  const before = poseAt(track, s - span);
  const after = poseAt(track, s + span);
  // Turning to the right swings the way it runs from +x towards +z.
  const turn = Math.atan2(before.dirX * after.dirZ - before.dirZ * after.dirX, before.dirX * after.dirX + before.dirZ * after.dirZ);
  return turn / (2 * span);
}
