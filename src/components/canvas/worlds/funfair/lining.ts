/**
 * The paint on the ground of Lantern Fair. The marble run: lilac boards laid
 * along the channel, deeper up its sides, a painted edge on either side whose
 * colour changes from stretch to stretch, arrows that show the way round and
 * the starting line, and the white dabs down both sides of the short way over
 * the grass. And the paths: golden sand with a band along either edge. All of
 * it is laid on the ground itself, in one piece. No React in here: only shapes.
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { nearestOnRun, nearestOnWay, RUN_TRACK, runHalf, SHORT_TRACK } from "@/game/world/funfair/run";
import { PATH_HALF, PATHS, START_ARCH } from "@/game/world/funfair/sites";
import { bendAt, poseAt, wrapAlong, type Track } from "@/game/world/track";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { Drape, type Corner, type Wash } from "./drape";
import { EDGES, GROUND, LINING, SHORT_WAY } from "./palette";
import { lanternLight } from "./pools";

const LAP = RUN_TRACK.length;
/** How many blocks of the edge go round the lap: a whole number of fours, as two of them are as long as one board, and boards take turns too. */
const BLOCKS = 4 * Math.round(LAP / (4 * 2.15));

/** What is painted on the run, in metres. */
export const PAINT = {
  /** How long one block of the edge is, and one board of the floor. */
  block: LAP / BLOCKS,
  board: (LAP / BLOCKS) * 2,
  /** An arrow: how far back its arms sweep, how far out, and how thick they are along the run. */
  back: 1.9,
  out: 1.5,
  thick: 0.85,
  /** The side of one square of the starting line. */
  chequer: 0.9,
  /** The white dabs beside the short way: how far apart, and how big. */
  dabs: 2.6,
  dab: 0.17,
} as const;

/** The painted edge: how far it reaches in from the top of the channel's side, and out over its lip. */
export const EDGE = { in: 0.36, out: 0.24 } as const;

/** How far a path's edge band reaches past its sand. */
export const PATH_BAND = 0.2;

/** How high the paint lies over the ground, one coat over another: the bands of the paths, their sand, the boards of the run over both, and what is painted on the boards. */
const BAND_LIFT = 0.008;
const SAND_LIFT = 0.014;
const BOARD_LIFT = 0.021;
const MARK_LIFT = 0.03;

/** How far round the lap the starting line is, under the arch. */
const START = nearestOnRun(START_ARCH.x, (START_ARCH.north + START_ARCH.south) / 2)!.along;

/** Where the point of each arrow is: about every thirty metres, clear of the starting line, the grid behind it and the places where paths cross. */
export const ARROWS: readonly number[] = [24, 54, 84, 114, 144, 174, 204, 234, 270, 300, 330, 362, 392].map((far) => far + START);

/** A spot on a track: so far along it, and so far to the right of its middle. */
function spotOn(track: Track, along: number, side: number): Corner {
  const p = poseAt(track, track.closed ? wrapAlong(track, along) : along);
  return [p.x - p.dirZ * side, p.z + p.dirX * side];
}

/** Which board of the floor a distance round the lap falls on. */
export const boardOf = (along: number): number => Math.floor(wrapAlong(RUN_TRACK, along) / PAINT.board);

/** Whether the edge is left open at a block, on one side: where the short way goes out of the run or comes in. */
function openAt(block: number, hand: number): boolean {
  const along = (block + 0.5) * PAINT.block;
  const [x, z] = spotOn(RUN_TRACK, along, hand * runHalf("run", along));
  const short = nearestOnWay("short", x, z);
  return short !== null && short.along > 1 && short.along < SHORT_TRACK.length - 1 && short.distance < runHalf("short", short.along) - 0.3;
}

/** The colour of the run's edge at a distance round the lap, on its left (-1) or its right (1); null where it is open. */
export function edgeAt(along: number, hand: number): string | null {
  const block = Math.floor(wrapAlong(RUN_TRACK, along) / PAINT.block) % BLOCKS;
  if (openAt(block, hand)) return null;
  if (block % 2 === 1) return LINING.cream;
  return EDGES[Math.floor((block / BLOCKS) * EDGES.length)];
}

/** One stretch of the run between two distances along it and two across it, each across given as how far from the channel's side. */
function stretch(from: number, to: number, side: (half: number) => number, other: (half: number) => number): Corner[] {
  const near = runHalf("run", wrapAlong(RUN_TRACK, from));
  const far = runHalf("run", wrapAlong(RUN_TRACK, to));
  return [spotOn(RUN_TRACK, from, side(near)), spotOn(RUN_TRACK, to, side(far)), spotOn(RUN_TRACK, to, other(far)), spotOn(RUN_TRACK, from, other(near))];
}

const floors = LINING.floor.map((hex) => new THREE.Color(hex));
const sides = LINING.side.map((hex) => new THREE.Color(hex));

/** The wash of a board: its floor in the middle, and deeper the further up a side. */
function boardWash(tone: number): Wash {
  return (out, x, z) => {
    const near = nearestOnWay("run", x, z)!;
    out.copy(floors[tone]).lerp(sides[tone], smoothstep(0.42, 0.9, near.distance / runHalf("run", near.along)));
  };
}

/** Whether a whole board may be laid in one piece: the run is all but straight there, and closed on both sides. */
function whole(board: number): boolean {
  const blocks = [board * 2, board * 2 + 1];
  return blocks.every((block) => Math.abs(bendAt(RUN_TRACK, (block + 0.5) * PAINT.block, 2)) < 1 / 60 && !openAt(block, -1) && !openAt(block, 1));
}

function layBoards(drape: Drape): void {
  const washes = [boardWash(0), boardWash(1)];
  const inner = (hand: number) => (half: number) => hand * (half - EDGE.in);
  for (let board = 0; board < BLOCKS / 2; board++) {
    if (whole(board)) drape.lay(stretch(board * PAINT.board, (board + 1) * PAINT.board, inner(-1), inner(1)), washes[board % 2], BOARD_LIFT);
  }
  for (let block = 0; block < BLOCKS; block++) {
    const from = block * PAINT.block;
    const to = (block + 1) * PAINT.block;
    const wash = washes[boardOf(from + PAINT.block / 2) % 2];
    // Where the edge is open the board goes on out to where the edge would have ended.
    const [left, right] = [-1, 1].map((hand) => (openAt(block, hand) ? EDGE.out : -EDGE.in));
    if (!whole(Math.floor(block / 2))) drape.lay(stretch(from, to, (half) => -half - left, (half) => half + right), wash, BOARD_LIFT);
    for (const hand of [-1, 1]) {
      const colour = edgeAt(from + PAINT.block / 2, hand);
      if (colour) drape.lay(stretch(from, to, inner(hand), (half) => hand * (half + EDGE.out)), new THREE.Color(colour), BOARD_LIFT);
    }
  }
}

/** An arrow on the floor of a track, its point so far along it, the way the race goes. */
function layArrow(drape: Drape, track: Track, tip: number, colour: string): void {
  const paint = new THREE.Color(colour);
  const { back, out, thick } = PAINT;
  for (const hand of [-1, 1]) {
    drape.lay([spotOn(track, tip, 0), spotOn(track, tip - back, hand * out), spotOn(track, tip - back - thick, hand * out), spotOn(track, tip - thick, 0)], paint, MARK_LIFT);
  }
}

function layStart(drape: Drape): void {
  const half = runHalf("run", START) - EDGE.in;
  const across = 2 * Math.floor(half / PAINT.chequer);
  const wide = (half * 2) / across;
  const tones = [new THREE.Color(LINING.dark), new THREE.Color(LINING.cream)];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < across; i++) {
      const [from, left] = [START + (row - 1) * PAINT.chequer, -half + i * wide];
      drape.lay(
        [spotOn(RUN_TRACK, from, left), spotOn(RUN_TRACK, from + PAINT.chequer, left), spotOn(RUN_TRACK, from + PAINT.chequer, left + wide), spotOn(RUN_TRACK, from, left + wide)],
        tones[(row + i) % 2],
        MARK_LIFT,
      );
    }
  }
}

/** The dabs of white down both sides of the short way, wherever it is out on the grass. */
function layShortWay(drape: Drape): void {
  const white = new THREE.Color(SHORT_WAY.dab);
  for (let along = PAINT.dabs / 2; along < SHORT_TRACK.length; along += PAINT.dabs) {
    for (const hand of [-1, 1]) {
      const [x, z] = spotOn(SHORT_TRACK, along, hand * (runHalf("short", along) - 0.2));
      const run = nearestOnWay("run", x, z);
      if (run && run.distance < runHalf("run", run.along) + EDGE.out + PAINT.dab + 0.2) continue;
      drape.lay(
        Array.from({ length: 6 }, (_, k): Corner => [x + Math.cos((k * Math.PI) / 3) * PAINT.dab, z + Math.sin((k * Math.PI) / 3) * PAINT.dab]),
        white,
        MARK_LIFT,
      );
    }
  }
}

/** Whether a straight stretch of path goes through the run. */
function crossesRun(from: Point2, to: Point2, long: number): boolean {
  for (let far = 0; far <= long; far += 2) {
    const run = nearestOnRun(from.x + ((to.x - from.x) * far) / long, from.z + ((to.z - from.z) * far) / long);
    if (run && run.distance < runHalf(run.way, run.along)) return true;
  }
  return false;
}

/** A path as a strip of patches, `half` metres to either side of its middle, with its corners filled and its ends round. */
function strip(points: readonly Point2[], half: number): Corner[][] {
  const closed = Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z) < 0.01;
  const n = points.length - 1;
  const way = (i: number): Corner => {
    const [a, b] = [points[i], points[i + 1]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    return [(b.x - a.x) / long, (b.z - a.z) / long];
  };
  /** The two edges of the strip at a point of the path: straight across at an end, and shared by both stretches at a corner. */
  const across = (i: number): [Corner, Corner] => {
    const before = i > 0 ? way(i - 1) : closed ? way(n - 1) : way(0);
    const after = i < n ? way(i) : closed ? way(0) : way(n - 1);
    const [x, z] = [before[0] + after[0], before[1] + after[1]];
    const long = Math.hypot(x, z);
    const [ax, az] = [x / long, z / long];
    const reach = half / (ax * after[0] + az * after[1]);
    const p = points[i];
    return [
      [p.x + az * reach, p.z - ax * reach],
      [p.x - az * reach, p.z + ax * reach],
    ];
  };
  const patches: Corner[][] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [across(i), across(i + 1)];
    // A stretch that crosses the run is laid in pieces about a metre long, so that those under the run can be left out.
    const long = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    const pieces = crossesRun(points[i], points[i + 1], long) ? Math.round(long) : 1;
    const on = (from: Corner, to: Corner, t: number): Corner => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    for (let k = 0; k < pieces; k++) patches.push([on(a[0], b[0], k / pieces), on(a[0], b[0], (k + 1) / pieces), on(a[1], b[1], (k + 1) / pieces), on(a[1], b[1], k / pieces)]);
  }
  if (!closed) for (const end of [points[0], points[n]]) patches.push(Array.from({ length: 14 }, (_, k): Corner => [end.x + Math.cos((k / 14) * Math.PI * 2) * half, end.z + Math.sin((k / 14) * Math.PI * 2) * half]));
  return patches;
}

/** Whether a patch lies well under the run, where the boards hide it. */
function underRun(patch: readonly Corner[]): boolean {
  return patch.every(([x, z]) => {
    const run = nearestOnRun(x, z);
    return run !== null && run.way === "run" && run.distance < runHalf("run", run.along) - EDGE.in;
  });
}

/** The paths. The bands of all of them come first and the sand of all of them after, so that where two paths meet no band crosses the sand. */
function layPaths(drape: Drape): void {
  const band = new THREE.Color(GROUND.pathEdge);
  const sand = new THREE.Color(GROUND.path);
  const lit = new THREE.Color(GROUND.litPath);
  const wash: Wash = (out, x, z) => out.copy(sand).lerp(lit, lanternLight(x, z));
  for (const path of PATHS) for (const patch of strip(path, PATH_HALF + PATH_BAND)) if (!underRun(patch)) drape.lay(patch, band, BAND_LIFT);
  for (const path of PATHS) for (const patch of strip(path, PATH_HALF)) if (!underRun(patch)) drape.lay(patch, wash, SAND_LIFT);
}

/** All the paint on the ground, in one piece, ready for the roads' material. */
export function buildLining(): THREE.BufferGeometry {
  const drape = new Drape(getWorld("funfair").heightGrid());
  layPaths(drape);
  layBoards(drape);
  for (const tip of ARROWS) layArrow(drape, RUN_TRACK, tip, LINING.arrow);
  layStart(drape);
  layShortWay(drape);
  return drape.build();
}
