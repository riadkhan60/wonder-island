/**
 * The race road as a track: its line, how to find the road from anywhere in
 * the city quickly, where the racers line up, where the boost strips lie and
 * where to hop the canal.
 */
import { poseAt, roundedLoop, type Track, type TrackNearest } from "../track";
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

/** For each square, the stretches near enough to its middle that one of them is the nearest to any spot in it. */
const STRETCHES: readonly (readonly number[])[] = Array.from({ length: ACROSS * ACROSS }, (_, square) => {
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
});

const squareOf = (v: number) => Math.min(ACROSS - 1, Math.max(0, Math.floor((v + HALF) / SQUARE)));

/**
 * The nearest point of the road's middle to a spot: how far round the lap it
 * is, how far away, and on which side (more than nothing on the right of the
 * way the race goes). Quick, since it only looks at the road close by.
 */
export function roadNearest(x: number, z: number): TrackNearest {
  const list = STRETCHES[squareOf(z) * ACROSS + squareOf(x)];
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
  return { from: edge - 13, edge, far: lapAlong(west, CANAL.z + reach) } as const;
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

/** Which boost strip a spot is on, or -1. */
export function stripAt(x: number, z: number): number {
  const road = roadNearest(x, z);
  if (road.distance > CIRCUIT.halfWidth) return -1;
  return BOOST_STRIPS.findIndex((at) => road.along >= at.along && road.along <= at.along + at.length && Math.abs(road.side - at.side) <= at.halfWidth);
}
