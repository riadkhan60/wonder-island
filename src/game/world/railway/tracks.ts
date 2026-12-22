/**
 * The rails of Whistle Junction: two loops side by side right round the
 * island, a branch line that forks and forks again to seven halts, and the
 * short line to the turntable. All of it lies level. Milo's engine runs on
 * the inner loop and everything joined to it; the outer loop is the fast
 * line, for the other engines in the race.
 */
import { polylineDistance } from "../curves";
import { groundTrack, nearestOnTrack, poseAt, roundedLoop, type Track, type TrackPose } from "../track";
import type { Point2 } from "../types";
import type { RailEdge, RailGraph, RailNode } from "./graph";
import { NUMBER_LINE, TURNTABLE } from "./sites";

/** The rails are this far apart, and the ballast under a track reaches this far from its middle. */
export const GAUGE = 1.1;
export const BALLAST = 1.25;
/** Nothing that stands comes nearer the middle of a track than this, so an engine passes it with room to spare. */
export const RAIL_CLEAR = 2;

/** The inner loop: its corners, where its straights would meet, and the radius of every bend. The outer loop lies `gap` outside it. */
export const LOOP = { west: -54, east: 54, north: -46, south: 38, radius: 15, gap: 4 } as const;

function loop(out: number): Track {
  const { west, east, north, south, radius } = LOOP;
  const r = radius + out;
  // From the middle of the south side eastwards, so it starts at the level crossing.
  return roundedLoop([
    { x: east + out, z: south + out, radius: r },
    { x: east + out, z: north - out, radius: r },
    { x: west - out, z: north - out, radius: r },
    { x: west - out, z: south + out, radius: r },
  ]);
}

/** Milo's loop, and the fast line outside it. Both start at the level crossing and run east first. */
export const INNER_LOOP: Track = loop(0);
export const OUTER_LOOP: Track = loop(LOOP.gap);

/** How far a point is outside the inner loop: less than nothing inside it. The outer loop is where this is `LOOP.gap`. */
export function outsideLoop(x: number, z: number): number {
  const { west, east, north, south, radius } = LOOP;
  const qx = Math.abs(x - (west + east) / 2) - (east - west) / 2 + radius;
  const qz = Math.abs(z - (north + south) / 2) - (south - north) / 2 + radius;
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - radius;
}

/** Where the branch and the shed line leave the loop, as distances along it. */
export const BRANCH_AT = 6;
export const SHED_AT = nearestOnTrack(INNER_LOOP, LOOP.west, -4)!.along;

/** A part of a track as a track of its own, going past the end of a loop if it has to. */
function cut(track: Track, from: number, to: number): Track {
  const length = to > from ? to - from : to - from + track.length;
  const steps = Math.ceil(length);
  return line(Array.from({ length: steps + 1 }, (_, i) => poseAt(track, from + (length * i) / steps)));
}

/** A track straight from point to point. */
function line(points: readonly Point2[]): Track {
  return groundTrack(points, 1);
}

/** A smooth bend from one spot to another, leaving the first along `out` and coming into the second along `into` (unit directions). */
function sweep(from: Point2, out: Point2, to: Point2, into: Point2, reach: number): Point2[] {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.8);
  const ax = from.x + out.x * reach;
  const az = from.z + out.z * reach;
  const bx = to.x - into.x * reach;
  const bz = to.z - into.z * reach;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const mix = (p: number, q: number, r: number, s: number) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s;
    return { x: mix(from.x, ax, bx, to.x), z: mix(from.z, az, bz, to.z) };
  });
}

const NORTH: Point2 = { x: 0, z: -1 };
const EAST: Point2 = { x: 1, z: 0 };
const SOUTH: Point2 = { x: 0, z: 1 };

/** The seven halts at the ends of the branch, by number from west to east, and the two short ones. */
export const HALT_IDS = ["halt-1", "halt-2", "halt-3", "halt-4", "halt-5", "halt-6", "halt-7"] as const;
export type HaltId = (typeof HALT_IDS)[number];

const node = (id: string, x: number, z: number): RailNode => ({ id, x, z });

const NODES: Record<string, RailNode> = Object.fromEntries(
  [
    node("branch", BRANCH_AT, LOOP.south),
    node("shed-points", LOOP.west, -4),
    { ...node("turntable", TURNTABLE.x, TURNTABLE.z), turntable: true as const },
    node("fork", 20, 20),
    node("left", 4, 4),
    node("middle", 20, 4),
    node("right", 36, 4),
    node("north-1", -10, -10),
    node("north-2", 4, -10),
    node("north-3", 20, -10),
    node("halt-1", -24, -27),
    node("halt-2", -10, -27),
    node("halt-3", 4, -27),
    node("halt-4", 12, -27),
    node("halt-5", 20, -27),
    node("halt-6", 28, -10),
    node("halt-7", 36, -12),
  ].map((n) => [n.id, n]),
);

function edge(id: string, from: string, to: string, track: Track): RailEdge {
  return { id, from: { node: from, side: "b" }, to: { node: to, side: "a" }, track };
}

/**
 * A stretch of the branch, which always leaves one node northwards and comes
 * into the next northwards: straight, or a double bend made of two equal
 * arcs, one to each side, which is the gentlest there is room for.
 */
function north(from: string, to: string): RailEdge {
  const a = NODES[from];
  const b = NODES[to];
  const across = b.x - a.x;
  const down = a.z - b.z;
  if (across === 0) return edge(`${from}>${to}`, from, to, line([a, b]));
  const radius = (across * across + down * down) / (4 * Math.abs(across));
  const sweepBy = Math.atan2(down / 2, radius - Math.abs(across) / 2);
  const steps = Math.ceil((radius * sweepBy) / 0.8);
  const side = Math.sign(across);
  const half = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (sweepBy * i) / steps;
    return { x: side * radius * (1 - Math.cos(angle)), z: -radius * Math.sin(angle) };
  });
  const points = [
    ...half.map((p) => ({ x: a.x + p.x, z: a.z + p.z })),
    // The second arc is the first, turned about: walked backwards from the far end.
    ...half
      .slice(0, -1)
      .reverse()
      .map((p) => ({ x: b.x - p.x, z: b.z - p.z })),
  ];
  return edge(`${from}>${to}`, from, to, line(points));
}

const EDGES: readonly RailEdge[] = [
  // The loop, in two parts, the way it runs.
  edge("loop-far", "branch", "shed-points", cut(INNER_LOOP, BRANCH_AT, SHED_AT)),
  edge("loop-near", "shed-points", "branch", cut(INNER_LOOP, SHED_AT, BRANCH_AT)),
  edge("shed", "shed-points", "turntable", line(sweep(NODES["shed-points"], SOUTH, NODES.turntable, EAST, 6.4))),
  edge("stem", "branch", "fork", line(sweep(NODES.branch, EAST, NODES.fork, NORTH, 8.8))),
  north("fork", "left"),
  north("fork", "middle"),
  north("fork", "right"),
  north("left", "north-1"),
  north("left", "north-2"),
  north("middle", "north-3"),
  north("middle", "halt-6"),
  north("right", "halt-6"),
  north("right", "halt-7"),
  north("north-1", "halt-1"),
  north("north-1", "halt-2"),
  north("north-2", "halt-3"),
  north("north-2", "halt-4"),
  north("north-3", "halt-4"),
  north("north-3", "halt-5"),
];

/** Every line Milo's engine can run on. */
export const RAILS: RailGraph = { nodes: NODES, edges: Object.fromEntries(EDGES.map((e) => [e.id, e])) };

/** The lines inside the loop: the branch and the shed line. */
export const BRANCH_EDGES: readonly RailEdge[] = EDGES.filter((e) => !e.id.startsWith("loop"));

const BRANCH_LINES = BRANCH_EDGES.map((e) => ({
  minX: e.track.minX,
  maxX: e.track.maxX,
  minZ: e.track.minZ,
  maxZ: e.track.maxZ,
  points: Array.from(e.track.xs, (x, i) => ({ x, z: e.track.zs[i] })),
}));

/** Distance from a point to the middle of the nearest track of any line, looking no further than `reach`. */
export function trackDistance(x: number, z: number, reach = 12): number {
  const out = outsideLoop(x, z);
  let best = Math.min(Math.abs(out), Math.abs(out - LOOP.gap));
  if (out > 0) return best;
  for (const branch of BRANCH_LINES) {
    const near = Math.min(best, reach);
    if (x < branch.minX - near || x > branch.maxX + near || z < branch.minZ - near || z > branch.maxZ + near) continue;
    best = Math.min(best, polylineDistance(branch.points, x, z));
  }
  return best;
}

// ---------------------------------------------------------------------------
// The number line
// ---------------------------------------------------------------------------

/** How many units of ground there are from one number to the next. */
export const NUMBER_STEP = (NUMBER_LINE.to - NUMBER_LINE.from) / NUMBER_LINE.top;

/** Where a number is on the line, and the number at a spot along it (with a part of one between two). */
export const numberX = (number: number): number => NUMBER_LINE.from + number * NUMBER_STEP;
export const numberAt = (x: number): number => (x - NUMBER_LINE.from) / NUMBER_STEP;

/** Where an engine on one of the lines is, and which way the line runs there. */
export function onRails(edgeId: string, along: number, out?: TrackPose): TrackPose {
  return poseAt(RAILS.edges[edgeId].track, along, out);
}
