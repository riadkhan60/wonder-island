/**
 * Finding the way for a pony: round the walls, over the bridges and out at
 * the gates, to a spot from wherever a child has ridden her.
 *
 * The ground is cut into squares a metre wide. A square is open when there is
 * a place in it for her to stand, clear of everything solid and out of the
 * deep water: the middle of it, or as near to that as there is room. She goes
 * from one open square to the next, side by side or corner to corner, when
 * she can ride straight from place to place.
 *
 * The way is found from the spot outwards, the nearest squares first, and no
 * further than to where she is; every square it has come by knows the next
 * one on the way to the spot. So a child who never gets lost costs nothing,
 * and for one who does the looking can be spread over the moments before the
 * way is shown. She is then pointed straight at the spot, or, when something
 * stands in between, at the farthest square of the way that she can ride
 * straight to.
 *
 * A way may lead to a whole road as well: from everywhere to wherever on it is
 * nearest by riding. One looking is enough for that, whoever is lost and
 * wherever, and the hover racers of Cogwheel City are led back by it.
 *
 * These are rules only: they know nothing of the castle, of drawing or of
 * sound.
 */
import { PONY, thingsNear, type PonyWorld } from "./pony";

/** How the way is found, in metres. */
export const TRAIL = {
  /** The room to spare on either side of her, where she stands in an open square and all along a straight ride. */
  room: 0.2,
  clear: 0.03,
  /** How finely a straight ride is looked along, and how near to her the ground under it does not matter: it is where she already is. */
  step: 0.5,
  own: 1,
  /** How many squares of the way she is pointed past, at the most. */
  ahead: 24,
  /** A way ends this near its spot; and, where nothing so near is open because the spot is something solid, no further from it than this. */
  near: 1.5,
  most: 5.5,
  /** How many ways are remembered. */
  kept: 4,
} as const;

/** How many squares are looked over in a second of the game, and for how much of a second at one time: so many that a whole island is known in a few seconds, and so few that no moment is held up by it. */
const LOOKS = { second: 9500, most: 0.1 } as const;

export type Spot = { x: number; z: number };
/** What a way is looked for over: how deep the water is, and what stands there. */
export type TrailGround = Pick<PonyWorld, "ground" | "deepWater" | "obstacles">;

/** The squares there are: so many each way, with the middle of the island in the middle. */
const WIDE = 256;
const HALF = WIDE / 2;
/** The squares round a square: the four beside it, then the four at its corners. */
const STEPS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
/** How far it is to one beside it and to one at a corner, in fifths of a metre. */
const BESIDE = 5;
const CORNER = 7;
/** What a square has been found to be. */
const OPEN = 1;
const TIGHT = 2;
const DEEP = 3;
/** Further than any way is long. */
const NOWHERE = 0xffff;

interface Squares {
  world: TrailGround;
  /** For every square 0 until it has been looked at, and then what it is; and her place in those where it is not the middle. */
  found: Uint8Array;
  aside: Map<number, Spot>;
  trails: readonly SpotTrail[];
  roads: readonly RoadTrail[];
}

/** A way, as far as it has been looked for. */
export interface Trail {
  readonly squares: Squares;
  /** For every square the next one on the way, itself at the end of it; and how far it is from there, in fifths of a metre. */
  readonly next: Uint16Array;
  readonly far: Uint16Array;
  /** The squares still to go on from, by how far they are, and how far the looking has got. */
  readonly rings: number[][];
  ring: number;
}

/** The way to one spot, and how near it the way ends. */
export interface SpotTrail extends Trail {
  readonly spot: Spot;
  readonly within: number;
}

/** The way to a road, told as places along the middle of it, no more than a metre apart. */
export interface RoadTrail extends Trail {
  readonly road: readonly Spot[];
}

const indexOf = (i: number, j: number) => (i < 0 || j < 0 || i >= WIDE || j >= WIDE ? -1 : i * WIDE + j);
const squareOf = ({ x, z }: Spot) => indexOf(Math.floor(x) + HALF, Math.floor(z) + HALF);
const middleOf = (k: number): Spot => ({ x: Math.floor(k / WIDE) - HALF + 0.5, z: (k % WIDE) - HALF + 0.5 });
/** Where she stands in a square. */
const placeIn = ({ aside }: Squares, k: number): Spot => aside.get(k) ?? middleOf(k);

/** What a square is, looked at the first time it is asked for. */
function kindOf({ world, found, aside }: Squares, k: number): number {
  if (k < 0) return DEEP;
  if (found[k] === 0) {
    const middle = middleOf(k);
    const deep = world.ground(middle.x, middle.z) < world.deepWater;
    const place = deep ? null : roomBy(world, middle);
    found[k] = deep ? DEEP : place ? OPEN : TIGHT;
    if (place && place !== middle) aside.set(k, place);
  }
  return found[k];
}

/** The place nearest the middle of a square where she has room to stand, or null when there is none in the square. */
function roomBy(world: TrailGround, middle: Spot): Spot | null {
  const things = thingsNear(world.obstacles, middle.x, middle.z);
  let at = middle;
  for (let goes = 0; goes < 4; goes++) {
    const thing = things.find((o) => Math.hypot(o.x - at.x, o.z - at.z) < o.reach + PONY.radius + TRAIL.room - 1e-3);
    if (!thing) return at === middle || world.ground(at.x, at.z) >= world.deepWater ? at : null;
    // Straight out from it, until there is room; and if that brings her too near something else, out from that as well.
    const [outX, outZ] = [at.x - thing.x, at.z - thing.z];
    const out = (thing.reach + PONY.radius + TRAIL.room) / (Math.hypot(outX, outZ) || 1);
    at = { x: thing.x + outX * out, z: thing.z + outZ * out };
    if (Math.abs(at.x - middle.x) > 0.5 || Math.abs(at.z - middle.z) > 0.5) return null;
  }
  return null;
}

/**
 * Whether she can ride straight from one place towards another, as far as
 * `short` of it: there is no deep water under the way, and it brings her no
 * nearer to anything solid than she may come, or than she is already.
 */
function rideable(squares: Squares, from: Spot, to: Spot, short = 0): boolean {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const run = length - short;
  if (run <= 0) return true;
  const headX = (to.x - from.x) / length;
  const headZ = (to.z - from.z) / length;
  const { obstacles } = squares.world;
  let looked: readonly unknown[] | null = null;
  for (let t = 0; ; t = Math.min(run, t + TRAIL.step)) {
    const at = { x: from.x + headX * t, z: from.z + headZ * t };
    if (t > TRAIL.own && kindOf(squares, squareOf(at)) === DEEP) return false;
    const things = thingsNear(obstacles, at.x, at.z);
    if (things !== looked) {
      looked = things;
      for (const o of things) {
        const [dx, dz] = [o.x - from.x, o.z - from.z];
        const along = Math.max(0, Math.min(run, dx * headX + dz * headZ));
        const room = Math.min(o.reach + PONY.radius + 2 * TRAIL.clear, Math.hypot(dx, dz)) - TRAIL.clear;
        if (Math.hypot(dx - headX * along, dz - headZ * along) < room) return false;
      }
    }
    if (t === run) return true;
  }
}

const KNOWN = new WeakMap<TrailGround, Squares>();

function squaresOf(world: TrailGround): Squares {
  let squares = KNOWN.get(world);
  if (!squares) KNOWN.set(world, (squares = { world, found: new Uint8Array(WIDE * WIDE), aside: new Map(), trails: [], roads: [] }));
  return squares;
}

/** A way that ends in some squares, with everything still to be looked for. */
function endingIn(squares: Squares, ends: readonly number[]): Trail {
  const next = new Uint16Array(WIDE * WIDE);
  const far = new Uint16Array(WIDE * WIDE).fill(NOWHERE);
  for (const k of ends) {
    next[k] = k;
    far[k] = 0;
  }
  return { squares, next, far, rings: [[...ends]], ring: 0 };
}

/** The way to a spot over a world's ground: the one that is known already, or a new one with everything still to be looked for. */
export function trailTo(world: TrailGround, spot: Spot): SpotTrail {
  const squares = squaresOf(world);
  const same = squares.trails.find((t) => t.spot.x === spot.x && t.spot.z === spot.z);
  if (same) return same;
  const ends = endsBy(squares, spot);
  const trail: SpotTrail = { ...endingIn(squares, ends.at), spot: { x: spot.x, z: spot.z }, within: ends.within };
  squares.trails = [trail, ...squares.trails].slice(0, TRAIL.kept);
  return trail;
}

/** The way to a road, from everywhere to where on it is nearest by riding. It is kept for as long as the ground is. */
export function trailToRoad(world: TrailGround, road: readonly Spot[]): RoadTrail {
  const squares = squaresOf(world);
  const same = squares.roads.find((t) => t.road === road);
  if (same) return same;
  const ends = new Set(road.map(squareOf).filter((k) => kindOf(squares, k) === OPEN));
  const trail: RoadTrail = { ...endingIn(squares, [...ends]), road };
  squares.roads = [trail, ...squares.roads];
  return trail;
}

/** The open squares a way to a spot ends in: those near it, or, when it is something solid, the nearest there are all round it. */
function endsBy(squares: Squares, spot: Spot): { at: number[]; within: number } {
  for (let within: number = TRAIL.near; within <= TRAIL.most; within++) {
    const at = squaresBy(squares, spot, Math.ceil(within)).filter((k) => {
      const m = placeIn(squares, k);
      return Math.hypot(m.x - spot.x, m.z - spot.z) <= within && (within > TRAIL.near || rideable(squares, m, spot));
    });
    if (at.length > 0) return { at, within };
  }
  return { at: [], within: TRAIL.near };
}

/** The open squares up to so many squares from a place, each way. */
function squaresBy(squares: Squares, { x, z }: Spot, reach: number): number[] {
  const [i, j] = [Math.floor(x) + HALF, Math.floor(z) + HALF];
  const by: number[] = [];
  for (let di = -reach; di <= reach; di++) {
    for (let dj = -reach; dj <= reach; dj++) {
      const k = indexOf(i + di, j + dj);
      if (kindOf(squares, k) === OPEN) by.push(k);
    }
  }
  return by;
}

/** The squares she may join a way at: the open ones round her that she can ride straight to. */
const joins = (squares: Squares, from: Spot): number[] => squaresBy(squares, from, 2).filter((k) => rideable(squares, from, placeIn(squares, k)));

/**
 * Looks further for a way, until it has come to where she is, over `most`
 * more squares at the longest. True once it is known, or known that there is
 * none.
 */
export function scout(trail: Trail, from: Spot, most = Infinity): boolean {
  const here = joins(trail.squares, from);
  let left = most;
  for (; trail.ring < trail.rings.length; trail.ring++) {
    if (here.some((k) => trail.far[k] < trail.ring)) return true;
    const ring = trail.rings[trail.ring] ?? [];
    while (ring.length > 0) {
      if (left-- <= 0) return false;
      goOn(trail, ring.pop()!);
    }
  }
  return true;
}

/** Looks further for a way for as long as a moment of the game allows. */
export const scoutFor = (trail: Trail, from: Spot, seconds: number): boolean => scout(trail, from, Math.ceil(LOOKS.second * Math.max(0, Math.min(LOOKS.most, seconds))));

/** From a square on to those round it that are nearer the spot by way of it than by any other so far. */
function goOn({ squares, next, far, rings, ring }: Trail, k: number): void {
  // It has been come to by a shorter way since.
  if (far[k] !== ring) return;
  const [i, j] = [Math.floor(k / WIDE), k % WIDE];
  STEPS.forEach(([di, dj], step) => {
    const n = indexOf(i + di, j + dj);
    const long = ring + (step < 4 ? BESIDE : CORNER);
    if (n < 0 || long >= far[n] || kindOf(squares, n) !== OPEN || !rideable(squares, placeIn(squares, n), placeIn(squares, k))) return;
    far[n] = long;
    next[n] = k;
    (rings[long] ??= []).push(n);
  });
}

/** Whether she can ride straight from one place to another. */
export const straightOn = (world: TrailGround, from: Spot, to: Spot): boolean => rideable(squaresOf(world), from, to);

/** The square she joins a way at: as near its end as she can from here. -1 when it has not been found as far as here, or there is none. */
function joined({ squares, far, ring }: Trail, from: Spot): number {
  let start = -1;
  for (const k of joins(squares, from)) if (far[k] < ring && (start < 0 || far[k] < far[start])) start = k;
  return start;
}

/** Where she is to head for to follow a way from a place: the farthest square of it that she can ride straight to. Null when it is not known from here. */
export function follow(trail: Trail, from: Spot): Spot | null {
  const { squares, next } = trail;
  const start = joined(trail, from);
  if (start < 0) return null;
  const way = [start];
  for (let k = start; next[k] !== k && way.length <= TRAIL.ahead; k = next[k]) way.push(next[k]);
  while (way.length > 1 && !rideable(squares, from, placeIn(squares, way[way.length - 1]))) way.pop();
  return placeIn(squares, way[way.length - 1]);
}

/** Where a way that she follows from a place comes to its end. Null when it is not known from here. */
export function comesOut(trail: Trail, from: Spot): Spot | null {
  let k = joined(trail, from);
  if (k < 0) return null;
  while (trail.next[k] !== k) k = trail.next[k];
  return placeIn(trail.squares, k);
}

/** Where she is to head for from a place, to come to the spot. Where no way is known to lead there it is the spot itself. */
export function headFor(trail: SpotTrail, from: Spot): Spot {
  if (rideable(trail.squares, from, trail.spot, trail.within)) return trail.spot;
  scout(trail, from);
  return follow(trail, from) ?? trail.spot;
}
