/**
 * Where the corners of a rock go to give it dents and ridges: further out or
 * further in, and a little aside.
 *
 * A corner moves by where it IS, never by which triangle it belongs to: two
 * triangles that meet there move their corners alike, so nothing can crack.
 * As much of a rock goes out as in, so on the whole it stays where what stops
 * Milo is.
 */
import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import type { Vec3 } from "../lib/geometry";
import { pieceOf, type Apart } from "./apart";
import { swell } from "./noise";

/** So far, in metres, does what Milo can touch move at most, each way: any more, and he would sink into a rock, or stop in the air before it. */
export const REACH = 0.12;
/** And so far what is high above him, on something big. */
export const HIGH_UP = 0.45;
/** And so far up or down the tops he may stand on. */
export const TREAD = 0.03;

/** What is known of a rock where it is drawn. All of it in metres, as it is drawn. */
export interface Standing {
  /** How big its largest copy is: so many metres for each metre of the model, along each of its axes. */
  scale?: Readonly<Vec3>;
  /** Whether Milo climbs it, and has all of it within his reach from the foot to the top; or where he does. */
  climbed?: boolean | ((x: number, y: number, z: number) => boolean);
  /** Places where it stays as it is, as something is hung there that does not move along. */
  still?: readonly Readonly<Vec3>[];
  /** How high the ground is, for what is laid over it or built where it stands in the world. Without it the ground is level, at the model's own nought. */
  ground?: (x: number, z: number) => number;
}

/** The thickness of a rock counts this much for how far it moves, within Milo's reach and high above him. */
const SHARE = { near: 0.06, high: 0.075 } as const;
/** So much of it a place may go aside, where the most of it is out of the rock or into it: high up as much again. */
const ASIDE = { near: 0.45, high: 1 } as const;
/** What is so high up, in metres, he can still touch from a rock beside it; and from here on nobody can. */
const OUT_OF_REACH = { from: 2.6, to: 4.2 } as const;
/** How wide the swells are that a rock moves in: a share of its thickness, and in metres at least and at most. */
const SWELL = { share: 0.42, least: 0.45, most: 3.2 } as const;
/** So near to anything that stays, in metres, rock stays as well; from there on it gives way little by little, and is free so far off. */
const HOLD = { still: 0.25, free: 0.85 } as const;
/** No corner is moved so that it stands more steeply over those around it than this, height against distance, unless it did: it would be a thorn. And how many times over they are looked through for that, as each that is taken back leaves another standing out. */
const THORN = { steep: 0.35, rounds: 2 } as const;
/** Moss at the top of a boulder, or the deck of a mesa: from here on, and wholly from there on, does a place face up enough to be stood on. */
const TOP = { from: 0.55, to: 0.85 } as const;

/** How near a place is to any that stays, up to where it is free of them; those are kept by the cube of space they lie in, so that only the cubes around are looked through. */
function nearnessTo(places: readonly Readonly<Vec3>[]): (x: number, y: number, z: number) => number {
  const cubes = new Map<number, Readonly<Vec3>[]>();
  const cube = (x: number, y: number, z: number) => Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
  const of = (value: number) => Math.floor(value / HOLD.free);
  for (const place of places) {
    const key = cube(of(place[0]), of(place[1]), of(place[2]));
    const others = cubes.get(key);
    if (others) others.push(place);
    else cubes.set(key, [place]);
  }
  return (x, y, z) => {
    let nearest = HOLD.free * HOLD.free;
    if (!cubes.size) return HOLD.free;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (let k = -1; k <= 1; k++) {
          for (const p of cubes.get(cube(of(x) + i, of(y) + j, of(z) + k)) ?? []) nearest = Math.min(nearest, (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2);
        }
      }
    }
    return Math.sqrt(nearest);
  };
}

/**
 * How far a place moves one way, from -1 to 1: in wide swells with smaller
 * ones on them. `size` is how wide the wide ones are. A loose rock has them
 * steep, with ledges between what is out as far as it may be and what is in;
 * a cliff has them softer and less of the small ones, or it would look like
 * crumpled paper.
 */
function sway(x: number, y: number, z: number, size: number, seed: number): number {
  const big = smoothstep(1.2, SWELL.most, size);
  const wide = lerp(3, 1.7, big) * swell(x / size, y / size, z / size, seed);
  const small = lerp(1.3, 0.5, big) * swell((x / size) * 2.3 + 5.1, (y / size) * 2.3, (z / size) * 2.3 - 3.7, seed + 7);
  return clamp(wide + small, -1, 1);
}

/** A bit of the work is done, and the next may wait for another turn, after so many places or triangles. */
const BIT = 160;

const cornerA = new THREE.Vector3();
const cornerB = new THREE.Vector3();
const cornerC = new THREE.Vector3();

/** The way a triangle faces, as long as twice its size, in a vector that is used again for the next. */
export function facing({ places }: Apart, spots: ArrayLike<number>, t: number): THREE.Vector3 {
  cornerA.fromArray(spots as number[], places[t * 3] * 3);
  cornerB.fromArray(spots as number[], places[t * 3 + 1] * 3).sub(cornerA);
  cornerC.fromArray(spots as number[], places[t * 3 + 2] * 3).sub(cornerA);
  return cornerB.cross(cornerC);
}

/** The way out of the rock at each place: that of the triangles around it, taken together. */
function* waysOut(model: Apart): Generator<void, Float64Array> {
  const { spots, places, whole } = model;
  const outward = new Float64Array(spots.length);
  for (let t = 0; t < whole.length; t++) {
    if (t % BIT === BIT - 1) yield;
    const { x, y, z } = facing(model, spots, t);
    for (let k = 0; k < 3; k++) {
      const i = places[t * 3 + k] * 3;
      outward[i] += x;
      outward[i + 1] += y;
      outward[i + 2] += z;
    }
  }
  for (let i = 0; i < outward.length; i += 3) {
    const long = Math.hypot(outward[i], outward[i + 1], outward[i + 2]) || 1;
    for (let k = 0; k < 3; k++) outward[i + k] /= long;
  }
  return outward;
}

/** Takes back into the rock whatever would stand out of the places around it like a thorn. `by` is how far each goes, `outward` which way is out, and `most` how far it may go at all. */
function* blunted({ spots, places, whole }: Apart, by: Float64Array, outward: Float64Array, most: Float64Array): Generator<void, void> {
  // How many places there are around each, how far away, and how high it stands over them, as it is and as it will.
  const [around, away, was, will] = [new Uint16Array(most.length), new Float64Array(most.length), new Float64Array(most.length), new Float64Array(most.length)];
  for (let t = 0; t < whole.length; t++) {
    if (t % BIT === BIT - 1) yield;
    for (let k = 0; k < 3; k++) {
      const place = places[t * 3 + k];
      for (let next = 1; next < 3; next++) {
        const [i, j] = [place * 3, places[t * 3 + ((k + next) % 3)] * 3];
        let far = 0;
        for (let c = 0; c < 3; c++) {
          const way = spots[i + c] - spots[j + c];
          far += way * way;
          was[place] += way * outward[i + c];
          will[place] += (way + by[i + c] - by[j + c]) * outward[i + c];
        }
        away[place] += Math.sqrt(far);
        around[place]++;
      }
    }
  }
  for (let place = 0; place < most.length; place++) {
    const over = will[place] - Math.max(was[place], THORN.steep * away[place]);
    if (over > 0 && most[place]) for (let c = 0; c < 3; c++) by[place * 3 + c] -= (over / around[place]) * outward[place * 3 + c];
  }
}

/** How wide and how deep a piece of a model is, and how far out of it all of its places would go, taken together, of how far they may. */
interface Extent {
  left: number;
  right: number;
  back: number;
  front: number;
  out: number;
  free: number;
}

/** Where each place of a model goes, and how far out of the rock that is, from -1 to 1. */
export function* dented(model: Apart, { scale = [1, 1, 1], ground, climbed = false, still = [] }: Standing): Generator<void, { moved: Float64Array; out: Float64Array }> {
  const { spots, held, piece, under } = model;
  const count = held.length;
  const outward = yield* waysOut(model);
  const extents = new Map<number, Extent>();
  const kept: Readonly<Vec3>[] = still.map(([x, y, z]) => [x * scale[0], y * scale[1], z * scale[2]]);
  for (let place = 0; place < count; place++) {
    const [x, y, z] = [spots[place * 3], spots[place * 3 + 1], spots[place * 3 + 2]];
    const one = pieceOf(piece, place);
    const extent = extents.get(one);
    if (extent) {
      extent.left = Math.min(extent.left, x);
      extent.right = Math.max(extent.right, x);
      extent.back = Math.min(extent.back, z);
      extent.front = Math.max(extent.front, z);
    } else extents.set(one, { left: x, right: x, back: z, front: z, out: 0, free: 0 });
    if (held[place]) kept.push([x, y, z]);
  }
  const nearest = nearnessTo(kept);
  yield;

  /** How far each place may go, how far it is out of Milo's reach, and how far it would go. */
  const [most, high, by] = [new Float64Array(count), new Float64Array(count), new Float64Array(count * 3)];
  for (let place = 0; place < count; place++) {
    if (place % BIT === BIT - 1) yield;
    if (held[place] || under[place] !== place) continue;
    const i = place * 3;
    const [x, y, z] = [spots[i], spots[i + 1], spots[i + 2]];
    const extent = extents.get(pieceOf(piece, place))!;
    const thick = Math.min(extent.right - extent.left, extent.front - extent.back);
    if (!(typeof climbed === "function" ? climbed(x, y, z) : climbed)) high[place] = smoothstep(OUT_OF_REACH.from, OUT_OF_REACH.to, y - (ground ? ground(x, z) : 0));
    most[place] = smoothstep(HOLD.still, HOLD.free, nearest(x, y, z)) * lerp(Math.min(REACH, SHARE.near * thick), Math.min(HIGH_UP, SHARE.high * thick), high[place]);
    if (!most[place]) continue;
    // Out of the rock or into it; and aside as well, or every facet would keep its outline.
    const wide = clamp(SWELL.share * thick, SWELL.least, SWELL.most);
    const push = most[place] * sway(x, y, z, wide, 5);
    const aside = most[place] * lerp(ASIDE.near, ASIDE.high, high[place]);
    by[i] = push * outward[i] + aside * sway(x, y, z, wide, 11);
    by[i + 1] = push * outward[i + 1] + aside * sway(x, y, z, wide, 83);
    by[i + 2] = push * outward[i + 2] + aside * sway(x, y, z, wide, 47);
  }
  for (let round = 0; round < THORN.rounds; round++) yield* blunted(model, by, outward, most);
  const outOf = (i: number): number => by[i] * outward[i] + by[i + 1] * outward[i + 1] + by[i + 2] * outward[i + 2];
  for (let place = 0; place < count; place++) {
    if (!most[place]) continue;
    const extent = extents.get(pieceOf(piece, place))!;
    extent.out += outOf(place * 3);
    extent.free += most[place];
  }

  const moved = new Float64Array(spots);
  const out = new Float64Array(count);
  for (let place = 0; place < count; place++) {
    if (place % BIT === BIT - 1) yield;
    if (!most[place]) continue;
    const i = place * 3;
    const [x, y, z] = [spots[i], spots[i + 1], spots[i + 2]];
    // As much of a piece goes out as in.
    const { out: all, free } = extents.get(pieceOf(piece, place))!;
    for (let c = 0; c < 3; c++) by[i + c] -= (all / free) * most[place] * outward[i + c];
    // No further aslant than straight.
    const far = Math.min(1, most[place] / Math.hypot(by[i], by[i + 1], by[i + 2]));
    const [dx, dz] = [by[i] * far, by[i + 2] * far];
    let dy = by[i + 1] * far;
    // A top is one he may stand on, unless it is out of his reach.
    const top = smoothstep(TOP.from, TOP.to, outward[i + 1]) * (1 - high[place]);
    dy = lerp(dy, clamp(dy, -TREAD, TREAD), top);
    // What is on the ground does not lift off it.
    const height = y - (ground ? ground(x, z) : 0);
    dy = Math.min(dy, Math.max(0, height) * 0.5);
    by[i] = dx;
    by[i + 1] = dy;
    by[i + 2] = dz;
    out[place] = outOf(i) / most[place];
    moved[i] = x + dx;
    moved[i + 1] = y + dy;
    moved[i + 2] = z + dz;
    if (ground) {
      // Along a slope it keeps as far above the ground as it was, on a top, and never goes under it.
      const below = ground(x + dx, z + dz);
      moved[i + 1] = Math.max(lerp(moved[i + 1], below + height + dy, top), below + Math.min(height, TREAD));
    }
  }
  // A thin cover goes wherever what is under it goes.
  for (let place = 0; place < count; place++) {
    const low = under[place];
    if (low === place) continue;
    for (let c = 0; c < 3; c++) moved[place * 3 + c] = spots[place * 3 + c] + moved[low * 3 + c] - spots[low * 3 + c];
    out[place] = out[low];
  }
  return { moved, out };
}
