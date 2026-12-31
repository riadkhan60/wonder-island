/**
 * The race road as a track: its line, how to find the road from anywhere in
 * the city quickly, where the racers line up, where the boost strips lie and
 * where to hop the canal.
 */
import { bendAt, poseAt, roundedLoop, type Track, type TrackNearest } from "../track";
import { WORLD } from "./config";
import { CANAL, CIRCUIT } from "./sites";

/** The middle of the road, all the way round, from the start line. */
export const CIRCUIT_TRACK: Track = roundedLoop(CIRCUIT.corners, 1);

/** How far one lap is. */
export const LAP_LENGTH = CIRCUIT_TRACK.length;

/** The city is cut into squares this wide, and each remembers the stretches of road that may be the nearest to a spot in it. */
const SQUARE = 4;
const HALF = WORLD.size / 2;
const ACROSS = Math.ceil(WORLD.size / SQUARE);

/** The stretch of road from point `i` to the next, at its nearest to a spot. */
function nearestOf(i: number, x: number, z: number): TrackNearest {
  const { xs, zs, along } = CIRCUIT_TRACK;
  const ex = xs[i + 1] - xs[i];
  const ez = zs[i + 1] - zs[i];
  const lengthSq = ex * ex + ez * ez || 1;
  const t = Math.min(1, Math.max(0, ((x - xs[i]) * ex + (z - zs[i]) * ez) / lengthSq));
  const dx = x - xs[i] - ex * t;
  const dz = z - zs[i] - ez * t;
  return { along: along[i] + (along[i + 1] - along[i]) * t, distance: Math.hypot(dx, dz), side: (dx * -ez + dz * ex) / Math.sqrt(lengthSq) };
}

/** The stretches near enough to the middle of a square that one of them is the nearest to any spot in it. */
function stretchesNear(square: number): readonly number[] {
  const x = ((square % ACROSS) + 0.5) * SQUARE - HALF;
  const z = (Math.floor(square / ACROSS) + 0.5) * SQUARE - HALF;
  const { xs, zs } = CIRCUIT_TRACK;
  const count = xs.length - 1;
  let nearest = Infinity;
  for (let i = 0; i < count; i++) nearest = Math.min(nearest, Math.hypot(xs[i] - x, zs[i] - z));
  // A stretch is a unit long, and a spot is never further from the middle of its square than half across it from corner to corner.
  const reach = nearest + SQUARE * Math.SQRT2 + 2;
  const list: number[] = [];
  for (let i = 0; i < count; i++) if (Math.hypot(xs[i] - x, zs[i] - z) <= reach) list.push(i);
  return list;
}

/** What each square remembers, from when a spot in it is first asked about. */
const STRETCHES: (readonly number[] | undefined)[] = Array.from({ length: ACROSS * ACROSS }, () => undefined);

const squareOf = (v: number) => Math.min(ACROSS - 1, Math.max(0, Math.floor((v + HALF) / SQUARE)));

/**
 * The nearest point of the road's middle to a spot: how far round the lap it
 * is, how far away, and on which side (more than nothing on the right of the
 * way the race goes). Quick, since it only looks at the road close by.
 */
export function roadNearest(x: number, z: number): TrackNearest {
  const square = squareOf(z) * ACROSS + squareOf(x);
  const list = (STRETCHES[square] ??= stretchesNear(square));
  let best = nearestOf(list[0], x, z);
  for (let k = 1; k < list.length; k++) {
    const next = nearestOf(list[k], x, z);
    if (next.distance < best.distance) best = next;
  }
  return best;
}

/** True on the race road itself. */
export function onRoad(x: number, z: number): boolean {
  return roadNearest(x, z).distance <= CIRCUIT.halfWidth;
}

/** How far round the lap the nearest point of the road to a spot is. */
export function lapAlong(x: number, z: number): number {
  return roadNearest(x, z).along;
}

/** A place on the road: `side` to the right of its middle at `along`, facing the way the race goes. */
export function roadSpot(along: number, side: number): { x: number; z: number; yaw: number } {
  const pose = poseAt(CIRCUIT_TRACK, along);
  // The right of the way it runs is (-dirZ, dirX).
  return { x: pose.x - pose.dirZ * side, z: pose.z + pose.dirX * side, yaw: Math.atan2(pose.dirX, pose.dirZ) };
}

/** The road's bends, at every metre. */
const BENDS: readonly number[] = Array.from({ length: Math.ceil(LAP_LENGTH) }, (_, s) => bendAt(CIRCUIT_TRACK, (s * LAP_LENGTH) / Math.ceil(LAP_LENGTH), 2));

/** A value kept for so many places evenly round the lap, at any place between them. */
export function roundTheLap(values: readonly number[], along: number): number {
  const at = ((along / LAP_LENGTH) % 1 + 1) % 1 * values.length;
  const i = Math.floor(at) % values.length;
  return values[i] + (values[(i + 1) % values.length] - values[i]) * (at - Math.floor(at));
}

/** How sharply the road bends at a place: one over the radius of the bend, more than nothing to the right. */
export function roadBend(along: number): number {
  return roundTheLap(BENDS, along);
}

/** How far to either side of the middle the quick way round may go, and the posts it is drawn through, so many to the lap. */
const LINE_REACH = CIRCUIT.halfWidth - 1.4;
const LINE_POSTS = 72;

/**
 * The quick way round: how far to the right of the middle of the road it runs
 * at each post. A thin springy rod laid along the road, free to lie anywhere
 * between its edges, bends as little as it can: so it goes wide into a bend
 * and close by the inside. It is let go of here, and comes to rest.
 */
const LINE: readonly number[] = (() => {
  const posts = Array.from({ length: LINE_POSTS }, (_, i) => poseAt(CIRCUIT_TRACK, (i * LAP_LENGTH) / LINE_POSTS));
  const sides = posts.map(() => 0);
  const x = (i: number) => posts[(i + LINE_POSTS) % LINE_POSTS].x - posts[(i + LINE_POSTS) % LINE_POSTS].dirZ * sides[(i + LINE_POSTS) % LINE_POSTS];
  const z = (i: number) => posts[(i + LINE_POSTS) % LINE_POSTS].z + posts[(i + LINE_POSTS) % LINE_POSTS].dirX * sides[(i + LINE_POSTS) % LINE_POSTS];
  for (let round = 0; round < 600; round++) {
    for (let i = 0; i < LINE_POSTS; i++) {
      // Where the rod would lie straightest, given where it is at the two posts on either side.
      const px = (4 * (x(i - 1) + x(i + 1)) - x(i - 2) - x(i + 2)) / 6;
      const pz = (4 * (z(i - 1) + z(i + 1)) - z(i - 2) - z(i + 2)) / 6;
      const side = (px - posts[i].x) * -posts[i].dirZ + (pz - posts[i].z) * posts[i].dirX;
      sides[i] = Math.min(LINE_REACH, Math.max(-LINE_REACH, side));
    }
  }
  return sides;
})();

/** How far to the right of the middle of the road the quick way round runs, at any place on the lap. */
export function raceLine(along: number): number {
  return roundTheLap(LINE, along);
}

/** A bend Jett calls out on the first lap: where a racer is when he does, and which way the road goes. */
export interface RoadCall {
  along: number;
  way: "left" | "right" | "zigzag";
}

/** The bends worth calling: the first one, by the hangar; the zigzag up the east side; and the long one round behind the Tower of Mirrors. */
export const ROAD_CALLS: readonly RoadCall[] = [
  { along: 14, way: "left" },
  { along: 64, way: "zigzag" },
  { along: 187, way: "left" },
];

/** Where a racer waits for the start: how far before the line (less than nothing), and how far to the right of the middle. */
export interface GridSlot {
  along: number;
  side: number;
}

/** A place for Milo and each of his seven friends: two abreast, row behind row, the front row first. */
export const GRID: readonly GridSlot[] = Array.from({ length: 8 }, (_, i) => ({
  along: -4 - Math.floor(i / 2) * 4.2 - (i % 2) * 1.4,
  side: i % 2 === 0 ? -1.9 : 1.9,
}));

/**
 * The hop over the canal: where the painted run-up to it begins, where the
 * near bank starts to fall away, and where the far bank is level again.
 */
export const HOP_LINE = (() => {
  // The canal crosses the long straight in the west, where the road runs south.
  const west = CIRCUIT.corners[CIRCUIT.corners.length - 1].x;
  const reach = CANAL.halfWidth + CANAL.bank;
  const edge = lapAlong(west, CANAL.z - reach);
  // A second and a half of road at full speed: time for a child to see it and to press.
  return { from: edge - 22, edge, far: lapAlong(west, CANAL.z + reach) } as const;
})();

/** A strip of the road that pushes a racer along: where it begins, how far to the right of the middle its own middle is, and how big it is. */
export interface BoostStrip {
  along: number;
  side: number;
  length: number;
  halfWidth: number;
}

const strip = (along: number, side: number): BoostStrip => ({ along, side, length: 3.6, halfWidth: 1.25 });

/** The boost strips, in the order a lap meets them: each where a racer who took the bend before it well is going anyway. */
export const BOOST_STRIPS: readonly BoostStrip[] = [
  strip(20, -2.2),
  strip(74, 2.4),
  strip(131, -2.4),
  strip(163, 2.4),
  strip(214, 0),
  strip(282, 2.4),
  strip(306, 0),
  strip(402, 2.2),
];

/** Which boost strip a place on the road is on, so far round the lap and to the right of its middle, or -1. */
export function stripOn(along: number, side: number): number {
  return BOOST_STRIPS.findIndex((at) => along >= at.along && along <= at.along + at.length && Math.abs(side - at.side) <= at.halfWidth);
}

/** Which boost strip a spot is on, or -1. */
export function stripAt(x: number, z: number): number {
  const road = roadNearest(x, z);
  return road.distance > CIRCUIT.halfWidth ? -1 : stripOn(road.along, road.side);
}
