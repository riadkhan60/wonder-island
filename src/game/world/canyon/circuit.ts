/**
 * The kart circuit as a track: its line, how to find the road from anywhere
 * on the island quickly, where the karts line up for a race and where the
 * rows of number gates stand.
 */
import { nearestOnTrack, poseAt, roundedLoop, type Track, type TrackNearest } from "../track";
import { CIRCUIT } from "./sites";

/** The middle of the road, all the way round, from the start line. */
export const CIRCUIT_TRACK: Track = roundedLoop(CIRCUIT.corners, 1);

/** How far one lap is. */
export const LAP_LENGTH = CIRCUIT_TRACK.length;

// ---------------------------------------------------------------------------
// Finding the road
// ---------------------------------------------------------------------------

/** The island is cut into squares this wide, and each remembers which stretches of the road cross it. */
const SQUARE = 8;
const SQUARES_ACROSS = 64;

function squareOf(v: number): number {
  return Math.floor(v / SQUARE) + SQUARES_ACROSS / 2;
}

/** For each square of the island, the stretches of road whose middle lies in it. */
const STRETCHES: ReadonlyMap<number, readonly number[]> = (() => {
  const squares = new Map<number, number[]>();
  const { xs, zs } = CIRCUIT_TRACK;
  for (let i = 0; i < xs.length - 1; i++) {
    const key = squareOf((xs[i] + xs[i + 1]) / 2) * SQUARES_ACROSS + squareOf((zs[i] + zs[i + 1]) / 2);
    const list = squares.get(key);
    if (list) list.push(i);
    else squares.set(key, [i]);
  }
  return squares;
})();

/** The nearest point of the road found so far by a search. */
const found = { distance: Infinity, along: 0, side: 0 };

/**
 * The nearest point of the road's middle to a spot, if it is within `reach`:
 * how far round the lap it is, how far away, and on which side (positive on
 * the right of the way the circuit is driven). Quick enough to ask for every
 * point of the ground, since it only looks at the road close by.
 */
export function roadNearest(x: number, z: number, reach: number): TrackNearest | null {
  // A stretch is a unit long, so its middle is never more than half a unit from its nearest point.
  const margin = reach + 1;
  const x0 = squareOf(x - margin);
  const x1 = squareOf(x + margin);
  const z0 = squareOf(z - margin);
  const z1 = squareOf(z + margin);
  found.distance = Infinity;
  found.along = 0;
  found.side = 0;
  // The square the spot is in first: then every square too far away to hold anything nearer can be passed by.
  const ownX = squareOf(x);
  const ownZ = squareOf(z);
  const own = STRETCHES.get(ownX * SQUARES_ACROSS + ownZ);
  if (own) tryStretches(own, x, z);
  for (let ix = x0; ix <= x1; ix++) {
    const west = (ix - SQUARES_ACROSS / 2) * SQUARE;
    const across = Math.max(0, west - x, x - west - SQUARE);
    for (let iz = z0; iz <= z1; iz++) {
      if (ix === ownX && iz === ownZ) continue;
      const list = STRETCHES.get(ix * SQUARES_ACROSS + iz);
      if (!list) continue;
      const north = (iz - SQUARES_ACROSS / 2) * SQUARE;
      const down = Math.max(0, north - z, z - north - SQUARE);
      if (Math.hypot(across, down) - 1 > found.distance) continue;
      tryStretches(list, x, z);
    }
  }
  if (found.distance > reach) return null;
  return { along: found.along, distance: found.distance, side: found.side };
}


/** Tries each stretch in a list, and keeps any nearer than the nearest found so far. */
function tryStretches(list: readonly number[], x: number, z: number): void {
  const { xs, zs, along } = CIRCUIT_TRACK;
  for (const i of list) {
    const ax = xs[i];
    const az = zs[i];
    const ex = xs[i + 1] - ax;
    const ez = zs[i + 1] - az;
    const lengthSq = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / lengthSq));
    const px = ax + ex * t;
    const pz = az + ez * t;
    const d = Math.hypot(x - px, z - pz);
    // Ties go to the stretch met first on a lap, as in a search of the whole track, whatever order they are met in here.
    if (d < found.distance || (d === found.distance && along[i] < found.along)) {
      found.distance = d;
      found.along = along[i] + (along[i + 1] - along[i]) * t;
      found.side = ((x - px) * -ez + (z - pz) * ex) / Math.sqrt(lengthSq);
    }
  }
}

/**
 * Whether some point of the road's middle is no further than `within` from a
 * spot: the same as finding the nearest and asking how far it is, but quicker,
 * since it stops at the first stretch near enough.
 */
export function roadWithin(x: number, z: number, within: number): boolean {
  const ownX = squareOf(x);
  const ownZ = squareOf(z);
  const own = STRETCHES.get(ownX * SQUARES_ACROSS + ownZ);
  if (own && anyWithin(own, x, z, within)) return true;
  const margin = within + 1;
  const x0 = squareOf(x - margin);
  const x1 = squareOf(x + margin);
  const z0 = squareOf(z - margin);
  const z1 = squareOf(z + margin);
  for (let ix = x0; ix <= x1; ix++) {
    const west = (ix - SQUARES_ACROSS / 2) * SQUARE;
    const across = Math.max(0, west - x, x - west - SQUARE);
    for (let iz = z0; iz <= z1; iz++) {
      if (ix === ownX && iz === ownZ) continue;
      const list = STRETCHES.get(ix * SQUARES_ACROSS + iz);
      if (!list) continue;
      const north = (iz - SQUARES_ACROSS / 2) * SQUARE;
      const down = Math.max(0, north - z, z - north - SQUARE);
      if (Math.hypot(across, down) - 1 > within) continue;
      if (anyWithin(list, x, z, within)) return true;
    }
  }
  return false;
}

/** Whether any stretch in a list comes within a distance of a spot. */
function anyWithin(list: readonly number[], x: number, z: number, within: number): boolean {
  const { xs, zs } = CIRCUIT_TRACK;
  for (const i of list) {
    const ax = xs[i];
    const az = zs[i];
    const ex = xs[i + 1] - ax;
    const ez = zs[i + 1] - az;
    const lengthSq = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / lengthSq));
    if (Math.hypot(x - (ax + ex * t), z - (az + ez * t)) <= within) return true;
  }
  return false;
}

/** How far a spot is from the middle of the road, or Infinity when it is further than `reach`. */
export function roadDistance(x: number, z: number, reach = 16): number {
  return roadNearest(x, z, reach)?.distance ?? Infinity;
}

/** True on the road itself. */
export function onRoad(x: number, z: number): boolean {
  return roadWithin(x, z, CIRCUIT.halfWidth);
}

/** How far round the lap the nearest point of the road to a spot is, wherever the spot is. */
export function lapAlong(x: number, z: number): number {
  return nearestOnTrack(CIRCUIT_TRACK, x, z)!.along;
}

// ---------------------------------------------------------------------------
// The starting grid
// ---------------------------------------------------------------------------

/** Where a kart waits for the start: how far before the line (negative), and how far to the right of the middle of the road. */
export interface GridSlot {
  along: number;
  side: number;
}

/** The lanes the karts line up in across the road, left to right. */
export const GRID_ACROSS: readonly number[] = [-3.5, -1.75, 0, 1.75, 3.5];

/** How far back from the line the front row waits, and how far behind each kart the next in its lane. */
const GRID_FRONT = -3.4;
const GRID_ROW = 2.65;

/** The lanes of a row in the order of its places: the three that stand in front, left to right, and then the two between them, half a row further back. */
const ROW_LANES = [0, 2, 4, 1, 3] as const;

/**
 * A place for everyone in the Cup: a hundred and five friends, six racers,
 * and Milo. Five lanes of karts, every other lane half a row behind the ones
 * beside it, as real racing karts line up: five lanes would be too close side
 * by side, and this way every kart has as much room as four abreast would
 * give it. The front comes first, and left to right across each row. The
 * start straight reaches forty metres back from the line, so the last nine
 * rows wait round the last bend, the very last just in front of the stripe
 * in the middle of it: there is no room for another row.
 */
export const GRID: readonly GridSlot[] = Array.from({ length: 112 }, (_, i) => {
  const lane = ROW_LANES[i % ROW_LANES.length];
  const back = Math.floor(i / ROW_LANES.length) + (lane % 2) / 2;
  return { along: GRID_FRONT - back * GRID_ROW, side: GRID_ACROSS[lane] };
});

/** A place on the road: `side` to the right of its middle at `along`, facing the way the circuit is driven. */
export function roadSpot(along: number, side: number): { x: number; z: number; yaw: number } {
  const pose = poseAt(CIRCUIT_TRACK, along);
  // The right of the way it runs is (-dirZ, dirX).
  return { x: pose.x - pose.dirZ * side, z: pose.z + pose.dirX * side, yaw: Math.atan2(pose.dirX, pose.dirZ) };
}

/** Where on the ground a slot of the grid is, and which way a kart on it points. */
export function gridSpot(slot: number): { x: number; z: number; yaw: number } {
  return roadSpot(GRID[slot].along, GRID[slot].side);
}

/**
 * Where the karts pull up after a race, in the order they come home: along
 * the pit side of the start straight, the first home furthest along, so
 * nobody has to pass a kart that has already stopped.
 */
export const HOME_SLOTS: readonly GridSlot[] = [31, 25, 19, 13].map((along) => ({ along, side: 3.6 }));

// ---------------------------------------------------------------------------
// The stripes a lap is counted by
// ---------------------------------------------------------------------------

/**
 * How far round the lap each of the stripes painted across the road is. A lap
 * counts once a kart has crossed them all in turn, so there is no short way
 * round: the start line, the east straight, the rock arch at the mouth of the
 * canyon, the sweep down the west side, and half way round each of the two
 * bends where the road doubles back, which a kart could otherwise skip across
 * the sand.
 */
export const LAP_MARKS: readonly number[] = [
  0,
  ...[
    { x: 62, z: 4 },
    { x: 21, z: -60 },
    { x: -49.3, z: -47.1 },
    { x: -22, z: 5 },
    { x: -56, z: 31 },
  ].map((p) => lapAlong(p.x, p.z)),
];

// ---------------------------------------------------------------------------
// The number gates
// ---------------------------------------------------------------------------

/** Three gates stand side by side across the road in each row: how far each is to the right of the middle. */
export const GATE_OFFSETS: readonly number[] = [-3.2, 0, 3.2];

/**
 * How far round the lap each row of gates stands, in the order a kart meets
 * them: on the start straight, on the east straight, in the canyon, on the
 * way out of it, on the way into the hairpin and on the start straight again.
 * None is in a bend, where a child is busy steering.
 */
export const GATE_ROWS: readonly number[] = [
  { x: 32, z: 46 },
  { x: 62, z: 4 },
  { x: 0, z: -60 },
  { x: -50.8, z: -45.9 },
  { x: -42, z: -6 },
  { x: -24, z: 46 },
].map((p) => lapAlong(p.x, p.z));

/** Where a gate stands, counted from the left of the way a kart drives, and which way a kart goes through it. */
export function gateSpot(row: number, gate: number): { x: number; z: number; yaw: number } {
  return roadSpot(GATE_ROWS[row], GATE_OFFSETS[gate]);
}
