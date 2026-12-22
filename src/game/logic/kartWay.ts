/**
 * Finding the way for a kart over open ground, round whatever stands in it.
 *
 * The ground is cut into squares two metres across. A square is rough when
 * deep water is in it or near it, or when the ground between its middle and
 * a neighbour's climbs or drops too steeply to drive, or in a step too tall
 * for a kart's wheels; and it is shut when it is rough, or when anything
 * solid is within bumper reach of its middle with a little room to spare.
 * Two open squares side by side, or corner to corner, are joined when a kart
 * can drive straight from the middle of one to the middle of the other.
 *
 * The way to a spot is worked out once, from the spot outwards along those
 * joins, so that every square knows the next square on the shortest way
 * there. A kart anywhere is then pointed straight at the spot when nothing is
 * in between, and otherwise at the farthest square along the way it can see
 * in a straight line. A kart off the ground the way was found over is pointed
 * straight at the spot: nothing is known of what is in between.
 *
 * These are rules only: they know nothing of the canyon, of drawing or of
 * sound.
 */
import { KART, type KartWorld } from "./kart";

/** How the way is found, in metres. */
export const WAYS = {
  /** How wide a square is. */
  cell: 2,
  /** The room past bumper reach of anything solid that a square's middle needs, to be open. */
  room: 0.5,
  /** The room past bumper reach of anything solid that a straight run needs all the way along, to be in plain sight. */
  clear: 0.25,
  /** The steepest ground led over, as a rise in a metre. */
  steep: 0.7,
  /** How many squares deep water keeps the way off, all round. */
  shore: 2,
  /** How many squares along the way a kart is pointed past at the most. */
  look: 12,
  /** How finely a straight run is looked along. */
  step: 0.5,
  /** How near a kart's own spot the ground under a straight run from it is not looked at: it is where the kart already is. */
  own: 1,
} as const;

/** The ground the way is found over: from its smallest to its largest x and z. */
export interface WayArea {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Where a kart can go in an area of a world, square by square. */
export interface WayMap {
  world: KartWorld;
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
  /** 1 for a square of rough ground: deep water in it or near it, or too steep a climb or drop beside it. */
  rough: Uint8Array;
  /** 1 for a square a kart is never led into: rough, or too near something solid. */
  shut: Uint8Array;
  /** For every square, the places in the world's list of the solid things near enough to bar a straight run across it. */
  near: readonly (readonly number[])[];
  /** For every square, one bit for each of the eight squares round it that a kart can drive straight to, in the order of `STEPS`. */
  joins: Uint8Array;
}

/** The way to one spot over a map. */
export interface Way {
  map: WayMap;
  spot: { x: number; z: number };
  /** A kart is there once its middle is this near the spot. */
  within: number;
  /** For every square, the next square on the way to the spot: the square itself where the spot is in reach, -1 where there is no way. */
  next: Int32Array;
  /** For every square, how far it is to the spot along the way: from its middle to the middle of a square in reach of the spot. */
  far: Float64Array;
}

/** The eight squares round a square, in turn: across, then corner to corner. */
const STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

/** How much finer than a square the ground between two middles is looked at, for a step too tall for the wheels. */
const CLOSER = 8;

/** How many solid things are looked at in one go, when a map is worked out a little at a time. */
const FEW = 40;

/** The square a spot is in, or -1 off the map. */
function squareAt(map: WayMap, x: number, z: number): number {
  const i = Math.floor((x - map.minX) / WAYS.cell);
  const j = Math.floor((z - map.minZ) / WAYS.cell);
  if (i < 0 || j < 0 || i >= map.cols || j >= map.rows) return -1;
  return j * map.cols + i;
}

/** The middle of a square. */
function middleOf(map: { minX: number; minZ: number; cols: number }, k: number): { x: number; z: number } {
  return { x: map.minX + ((k % map.cols) + 0.5) * WAYS.cell, z: map.minZ + (Math.floor(k / map.cols) + 0.5) * WAYS.cell };
}

/**
 * True when a kart can drive straight from `a` towards `b`, as far as `short`
 * of it: the ground under the run is never rough (but for where the kart
 * already is), and nothing solid comes within its bumpers' reach with a
 * little room to spare. Something a kart is already up against is no bar to
 * driving away from it.
 */
function inSight(map: WayMap, a: { x: number; z: number }, b: { x: number; z: number }, short: number): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  const run = length - short;
  if (run <= 1e-9) return true;
  const ux = dx / length;
  const uz = dz / length;
  const things = map.world.obstacles;
  const count = Math.ceil(run / WAYS.step);
  let last = -2;
  for (let s = 0; s <= count; s++) {
    const t = Math.min(run, s * WAYS.step);
    const k = squareAt(map, a.x + ux * t, a.z + uz * t);
    if (k < 0) return false;
    if (k === last) continue;
    last = k;
    if (t > WAYS.own && map.rough[k]) return false;
    for (const index of map.near[k]) {
      const thing = things[index];
      const room = thing.reach + KART.radius + WAYS.clear;
      const ox = thing.x - a.x;
      const oz = thing.z - a.z;
      const along = Math.max(0, Math.min(run, ox * ux + oz * uz));
      if (Math.hypot(ox - ux * along, oz - uz * along) >= room) continue;
      // Already up against it, and driving away from it (or along it): no nearer than the kart already is.
      if (Math.hypot(ox, oz) < room && ox * ux + oz * uz <= 0) continue;
      return false;
    }
  }
  return true;
}

/** Works out which squares of an area of a world a kart can go in, and which it can drive straight between. */
export function wayMap(world: KartWorld, area: WayArea): WayMap {
  const work = mapWays(world, area);
  for (;;) {
    const go = work.next();
    if (go.done) return go.value;
  }
}

/**
 * The same, a little at a time: each go works on one row of squares, or on a
 * few of the solid things, and the last gives the map. A game with a wide area
 * to map spreads the goes over many frames, so that none is held up by it.
 */
export function* mapWays(world: KartWorld, area: WayArea): Generator<void, WayMap> {
  const minX = area.minX;
  const minZ = area.minZ;
  const cols = Math.max(1, Math.ceil((area.maxX - minX) / WAYS.cell));
  const rows = Math.max(1, Math.ceil((area.maxZ - minZ) / WAYS.cell));
  const size = cols * rows;
  const grid = { minX, minZ, cols };
  const height = new Float64Array(size);
  const deep = new Uint8Array(size);
  for (let k = 0; k < size; k++) {
    if (k % cols === 0) yield;
    const m = middleOf(grid, k);
    height[k] = world.support(m.x, m.z);
    deep[k] = world.ground(m.x, m.z) < world.deepWater ? 1 : 0;
  }

  const rough = new Uint8Array(size);
  // Deep water, and a shore round it.
  for (let k = 0; k < size; k++) {
    if (k % cols === 0) yield;
    if (!deep[k]) continue;
    const i = k % cols;
    const j = Math.floor(k / cols);
    for (let b = Math.max(0, j - WAYS.shore); b <= Math.min(rows - 1, j + WAYS.shore); b++) {
      for (let a = Math.max(0, i - WAYS.shore); a <= Math.min(cols - 1, i + WAYS.shore); a++) rough[b * cols + a] = 1;
    }
  }
  // Ground too steep between two middles, side by side or corner to corner, or with a step in it too tall for the wheels: rough on both sides.
  for (let k = 0; k < size; k++) {
    if (k % cols === 0) yield;
    const i = k % cols;
    const j = Math.floor(k / cols);
    for (const [di, dj] of [STEPS[0], STEPS[1], STEPS[4], STEPS[5]]) {
      if (i + di < 0 || i + di >= cols || j + dj >= rows) continue;
      const n = k + dj * cols + di;
      // Two squares already rough need no closer look: out at sea there are a great many.
      if (rough[k] && rough[n]) continue;
      const rise = Math.abs(height[n] - height[k]);
      if (rise <= KART.climb) continue;
      const across = WAYS.cell * Math.hypot(di, dj);
      let bad = rise > WAYS.steep * across;
      if (!bad) {
        const from = middleOf(grid, k);
        let before = height[k];
        for (let s = 1; s <= CLOSER && !bad; s++) {
          const h = s === CLOSER ? height[n] : world.support(from.x + (di * WAYS.cell * s) / CLOSER, from.z + (dj * WAYS.cell * s) / CLOSER);
          bad = Math.abs(h - before) > (WAYS.steep * across) / CLOSER;
          before = h;
        }
      }
      if (bad) rough[k] = rough[n] = 1;
    }
  }

  // Squares too near anything solid, and the solid things near enough to each square to bar a straight run across it.
  const shut = rough.slice();
  const near: number[][] = Array.from({ length: size }, () => []);
  for (const [index, thing] of world.obstacles.entries()) {
    if (index % FEW === 0) yield;
    const closed = thing.reach + KART.radius + WAYS.room;
    // Any spot of a run looked at is within half a step of a spot looked at, and that is within half a square's diagonal of its square's middle.
    const reach = thing.reach + KART.radius + WAYS.clear + WAYS.step / 2 + (WAYS.cell * Math.SQRT2) / 2;
    const i0 = Math.max(0, Math.floor((thing.x - reach - minX) / WAYS.cell));
    const i1 = Math.min(cols - 1, Math.floor((thing.x + reach - minX) / WAYS.cell));
    const j0 = Math.max(0, Math.floor((thing.z - reach - minZ) / WAYS.cell));
    const j1 = Math.min(rows - 1, Math.floor((thing.z + reach - minZ) / WAYS.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * cols + i;
        const m = middleOf(grid, k);
        const apart = Math.hypot(m.x - thing.x, m.z - thing.z);
        if (apart < closed) shut[k] = 1;
        if (apart < reach) near[k].push(index);
      }
    }
  }

  const map: WayMap = { world, minX, minZ, cols, rows, rough, shut, near, joins: new Uint8Array(size) };
  // Joins between open squares, side by side and corner to corner, wherever a kart can drive straight from middle to middle.
  for (let k = 0; k < size; k++) {
    if (k % cols === 0) yield;
    if (shut[k]) continue;
    const i = k % cols;
    const j = Math.floor(k / cols);
    STEPS.forEach(([di, dj], d) => {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= cols || b >= rows) return;
      const n = b * cols + a;
      if (shut[n]) return;
      if (inSight(map, middleOf(grid, k), middleOf(grid, n), 0)) map.joins[k] |= 1 << d;
    });
  }
  return map;
}

/** Works out the way to a spot from every square of a map: how far, and which square is next. `within` is at least half a square's diagonal, or no square may be in reach. */
export function wayTo(map: WayMap, spot: { x: number; z: number }, within: number): Way {
  const size = map.cols * map.rows;
  const next = new Int32Array(size).fill(-1);
  const far = new Float64Array(size).fill(Infinity);
  // A small heap of squares by how far they are, nearest first.
  const keys: number[] = [];
  const ids: number[] = [];
  const push = (key: number, id: number) => {
    keys.push(key);
    ids.push(id);
    let c = keys.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (keys[p] <= keys[c]) break;
      [keys[p], keys[c]] = [keys[c], keys[p]];
      [ids[p], ids[c]] = [ids[c], ids[p]];
      c = p;
    }
  };
  const pop = () => {
    const id = ids[0];
    const lastKey = keys.pop()!;
    const lastId = ids.pop()!;
    if (keys.length > 0) {
      keys[0] = lastKey;
      ids[0] = lastId;
      let p = 0;
      for (;;) {
        const l = 2 * p + 1;
        const r = l + 1;
        let m = p;
        if (l < keys.length && keys[l] < keys[m]) m = l;
        if (r < keys.length && keys[r] < keys[m]) m = r;
        if (m === p) break;
        [keys[p], keys[m]] = [keys[m], keys[p]];
        [ids[p], ids[m]] = [ids[m], ids[p]];
        p = m;
      }
    }
    return id;
  };

  for (let k = 0; k < size; k++) {
    if (map.shut[k]) continue;
    const m = middleOf(map, k);
    if (Math.hypot(m.x - spot.x, m.z - spot.z) > within) continue;
    far[k] = 0;
    next[k] = k;
    push(0, k);
  }
  const done = new Uint8Array(size);
  while (keys.length > 0) {
    const k = pop();
    if (done[k]) continue;
    done[k] = 1;
    const i = k % map.cols;
    const j = Math.floor(k / map.cols);
    STEPS.forEach(([di, dj], d) => {
      if (!(map.joins[k] & (1 << d))) return;
      const n = (j + dj) * map.cols + (i + di);
      if (done[n]) return;
      const cost = far[k] + WAYS.cell * (di !== 0 && dj !== 0 ? Math.SQRT2 : 1);
      if (cost < far[n]) {
        far[n] = cost;
        next[n] = k;
        push(cost, n);
      }
    });
  }
  return { map, spot: { x: spot.x, z: spot.z }, within, next, far };
}

/**
 * Where a kart at a spot should head for, to follow the way: straight at the
 * spot when nothing is in between, or else the farthest square along the way
 * that it can drive straight to. A kart where there is no way at all, or off
 * the ground the way was found over, is pointed straight at the spot.
 */
export function aimAlong(way: Way, x: number, z: number): { x: number; z: number } {
  const { map, spot, within } = way;
  const at = { x, z };
  if (squareAt(map, x, z) < 0 || Math.hypot(spot.x - x, spot.z - z) <= within || inSight(map, at, spot, within)) return { x: spot.x, z: spot.z };
  const start = startOf(way, at);
  if (start < 0) return { x: spot.x, z: spot.z };
  let best = -1;
  let k = start;
  for (let n = 0; n <= WAYS.look; n++) {
    if (inSight(map, at, middleOf(map, k), 0)) best = k;
    if (way.next[k] === k) break;
    k = way.next[k];
  }
  return middleOf(map, best >= 0 ? best : start);
}

/**
 * The square a kart at a spot joins the way at: its own square if that is
 * open and on the way, or else the nearest square round it that is, which it
 * can drive straight to if there is one. -1 when there is none.
 */
function startOf(way: Way, at: { x: number; z: number }): number {
  const { map } = way;
  const own = squareAt(map, at.x, at.z);
  if (own >= 0 && !map.shut[own] && way.next[own] >= 0) return own;
  const i = Math.floor((at.x - map.minX) / WAYS.cell);
  const j = Math.floor((at.z - map.minZ) / WAYS.cell);
  let seen = -1;
  let seenScore = Infinity;
  let any = -1;
  let anyScore = Infinity;
  for (let b = j - 2; b <= j + 2; b++) {
    for (let a = i - 2; a <= i + 2; a++) {
      if (a < 0 || b < 0 || a >= map.cols || b >= map.rows) continue;
      const k = b * map.cols + a;
      if (map.shut[k] || way.next[k] < 0) continue;
      const m = middleOf(map, k);
      const score = way.far[k] + Math.hypot(m.x - at.x, m.z - at.z);
      if (score < anyScore) {
        anyScore = score;
        any = k;
      }
      if (score < seenScore && inSight(map, at, m, 0)) {
        seenScore = score;
        seen = k;
      }
    }
  }
  return seen >= 0 ? seen : any;
}
