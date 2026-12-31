/**
 * What lies flat on the ground of Storybook Castle: the mown course of the
 * Gallop in its stripes, the paths of honey flagstones, the paving round the
 * well, the floors of the hall and the library, and the water of the two
 * brooks. All of it is a skin a finger's width over the ground; what holds
 * anybody up is the ground itself.
 *
 * The ground is drawn in squares of two flat triangles, folded along their
 * edges. A flat shape laid over a fold would dip under the ground beside it,
 * so wherever the ground is not level each shape is first cut along the folds
 * (see `folded`), and then every piece lies on one flat triangle.
 */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/castle/config";
import { WELL } from "@/game/world/castle/layout";
import { BROOKS, type BrookLine, COURSE_HALF, HALL_SITE, HILL, LIBRARY_SITE, PATHS } from "@/game/world/castle/sites";
import { BASE_HEIGHT, COURSE, COURSE_LAP, brookDistance, courseDistance, moatDistance } from "@/game/world/castle/terrain";
import { poseAt } from "@/game/world/track";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { COURSE_PAINT, PAVING } from "./palette";

/** How far over the ground each layer lies: the sand between the flagstones, the stones, the mown grass, its lines, and a rug on a floor. All of them lie under the soft shadow at anybody's feet. */
const LIFT = { bed: 0.02, stone: 0.026, course: 0.031, line: 0.035, rug: 0.038 } as const;
/** Where one path runs into another it goes in under it, sand and stones and all: how much lower each of the paths lies, in the order of `PATHS`, and the paving round the well. */
const UNDER = 0.0085;
const LEVELS = [0, 1, 1, 0, 0, 1, 2, 1] as const;
const WELL_LEVEL = 2;

type Flat = readonly Point2[];

const ground = () => getWorld("castle");
const CELL = WORLD.size / WORLD.segments;
const EDGE = WORLD.size / 2;

/** Where two of the paths go on to when they are laid: up to the steps of the great hall, and in under the edge of the library's floor. */
const LEADS_ON: Partial<Record<number, Point2>> = {
  4: { x: HALL_SITE.x, z: HALL_SITE.z + HALL_SITE.halfZ - 0.1 },
  6: { x: LIBRARY_SITE.x, z: LIBRARY_SITE.z + LIBRARY_SITE.radius - 0.7 },
};
/** The paths as they are laid. */
export const LAID: readonly Flat[] = PATHS.map((line, order) => {
  const on = LEADS_ON[order];
  return on ? [...line, on] : line;
});

/** What is left of a flat shape with straight sides, and no dent in it, on one side of a line: where `x * nx + z * nz` is at least `from`. */
function keep(shape: Flat, nx: number, nz: number, from: number): Point2[] {
  const over = (p: Point2) => p.x * nx + p.z * nz - from;
  return shape.flatMap((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [here, next] = [over(p), over(q)];
    const kept = here >= 0 ? [p] : [];
    if (here >= 0 === next >= 0) return kept;
    const t = here / (here - next);
    return [...kept, { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }];
  });
}

/** A flat shape as pieces that each lie on one flat triangle of the ground; the whole of it, where the ground under it is level. */
function folded(shape: Flat): Flat[] {
  const square = (v: number) => Math.floor((v + EDGE) / CELL);
  const [x0, x1] = [square(Math.min(...shape.map((p) => p.x))), square(Math.max(...shape.map((p) => p.x)))];
  const [z0, z1] = [square(Math.min(...shape.map((p) => p.z))), square(Math.max(...shape.map((p) => p.z)))];
  const pieces: Flat[] = [];
  for (let iz = z0; iz <= z1; iz++) {
    for (let ix = x0; ix <= x1; ix++) {
      const [west, north] = [-EDGE + ix * CELL, -EDGE + iz * CELL];
      const piece = keep(keep(keep(keep(shape, 1, 0, west), -1, 0, -west - CELL), 0, 1, north), 0, -1, -north - CELL);
      if (piece.length < 3) continue;
      // The fold across the square, from its north-west corner to its south-east.
      for (const half of [keep(piece, -1, 1, north - west), keep(piece, 1, -1, west - north)]) if (half.length >= 3) pieces.push(half);
    }
  }
  const level = pieces.every((piece) => piece.every((p) => Math.abs(ground().groundHeight(p.x, p.z) - BASE_HEIGHT) < 0.002));
  return level ? [shape] : pieces;
}

/** Twice the size of a flat shape, in square metres: more than nothing when its corners go round the way that shows it from above. */
const turn = (shape: Flat) =>
  shape.reduce((sum, p, i) => {
    const q = shape[(i + 1) % shape.length];
    return sum + p.z * q.x - p.x * q.z;
  }, 0);

/** A brush for flat paint: every shape it lays follows the ground, faces the sky and is one colour. */
class Brush {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly colour = new THREE.Color();

  /** A flat shape with straight sides and no dent in it, its corners going round either way. */
  lay(shape: Flat, lift: number, colour: string): void {
    this.colour.set(colour);
    for (const piece of folded(shape)) {
      const round = turn(piece) > 0 ? piece : [...piece].reverse();
      for (let i = 1; i + 1 < round.length; i++) {
        const corners = [round[0], round[i], round[i + 1]];
        // Crumbs left over by the cutting are too small to see.
        if (turn(corners) < 1e-4) continue;
        for (const p of corners) {
          this.positions.push(p.x, ground().groundHeight(p.x, p.z) + lift, p.z);
          this.colours.push(this.colour.r, this.colour.g, this.colour.b);
        }
      }
    }
  }

  build(): THREE.BufferGeometry {
    const count = this.positions.length / 3;
    const normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) normals[i * 3 + 1] = 1;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute("traits", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// ---------------------------------------------------------------------------
// The course
// ---------------------------------------------------------------------------

/** How many stripes go round the lap, one light and one dark in turn, and how many pieces each is laid in, to follow the bends. */
const STRIPES = 2 * Math.round(COURSE_LAP / 10);
const PIECES = 4;
/** How wide the line of chalk along each side is. */
const CHALK = 0.17;
/** How far from the middle of a brook the mown grass stops: the bank begins there. */
const BROOK_EDGE = 2.4;

/** A shape cut off where a brook's bank begins, on whichever side of the brook it lies. */
function offTheBank(shape: Flat): Flat {
  let left = shape;
  for (const { points } of BROOKS) {
    for (let i = 1; i < points.length && left.length >= 3; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const [nx, nz] = [-(b.z - a.z) / long, (b.x - a.x) / long];
      const middle = left.reduce((sum, p) => ({ x: sum.x + p.x / left.length, z: sum.z + p.z / left.length }), { x: 0, z: 0 });
      const along = ((middle.x - a.x) * (b.x - a.x) + (middle.z - a.z) * (b.z - a.z)) / long;
      if (along < -4 || along > long + 4) continue;
      const side = (middle.x - a.x) * nx + (middle.z - a.z) * nz;
      if (Math.abs(side) > 9) continue;
      const sign = side < 0 ? -1 : 1;
      left = keep(left, nx * sign, nz * sign, (a.x * nx + a.z * nz) * sign + BROOK_EDGE);
    }
  }
  return left;
}

/** The mown course, once round the castle. */
export function buildCourse(): THREE.BufferGeometry {
  const brush = new Brush();
  const step = COURSE_LAP / STRIPES / PIECES;
  const corner = (along: number, side: number): Point2 => {
    const { x, z, dirX, dirZ } = poseAt(COURSE, along);
    return { x: x - dirZ * side, z: z + dirX * side };
  };
  const strip = (from: number, to: number, left: number, right: number, lift: number, colour: string) => {
    const shape = offTheBank([corner(from, left), corner(to, left), corner(to, right), corner(from, right)]);
    if (shape.length >= 3) brush.lay(shape, lift, colour);
  };
  for (let i = 0; i < STRIPES * PIECES; i++) {
    const [from, to] = [i * step, (i + 1) * step];
    const middle = poseAt(COURSE, (from + to) / 2);
    const colour = Math.floor(i / PIECES) % 2 ? COURSE_PAINT.dark : COURSE_PAINT.light;
    // By a brook the grass is laid in narrower strips, so that each lies clearly on one side of it or the other.
    const strips = brookDistance(middle.x, middle.z) < 9 ? 6 : 1;
    for (let k = 0; k < strips; k++) strip(from, to, -COURSE_HALF + (2 * COURSE_HALF * k) / strips, -COURSE_HALF + (2 * COURSE_HALF * (k + 1)) / strips, LIFT.course, colour);
    for (const side of [-1, 1]) strip(from, to, side * (COURSE_HALF - CHALK), side * COURSE_HALF, LIFT.line, COURSE_PAINT.line);
  }
  return brush.build();
}

// ---------------------------------------------------------------------------
// The paths and the floors
// ---------------------------------------------------------------------------

/** Half the width of a path's sandy bed, and of the flagstones in it. */
const PATH = { bed: 1.36, stones: 1.24, row: 0.86, joint: 0.07 } as const;

/** A line with its corners rounded off, as points no further apart than `step`. */
function smoothed(line: readonly Point2[], round: number, step: number): Point2[] {
  const points: Point2[] = [line[0]];
  const towards = (from: Point2, to: Point2, far: number): Point2 => {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    return { x: from.x + ((to.x - from.x) * far) / long, z: from.z + ((to.z - from.z) * far) / long };
  };
  const straight = (to: Point2) => {
    const from = points[points.length - 1];
    const pieces = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step));
    for (let k = 1; k <= pieces; k++) points.push({ x: from.x + ((to.x - from.x) * k) / pieces, z: from.z + ((to.z - from.z) * k) / pieces });
  };
  for (let i = 1; i < line.length - 1; i++) {
    const reach = Math.min(round, Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z) / 2.1, Math.hypot(line[i].x - line[i + 1].x, line[i].z - line[i + 1].z) / 2.1);
    const [a, b] = [towards(line[i], line[i - 1], reach), towards(line[i], line[i + 1], reach)];
    straight(a);
    for (let k = 1; k <= 5; k++) {
      const t = k / 5;
      points.push({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * line[i].x + t * t * b.x, z: (1 - t) ** 2 * a.z + 2 * t * (1 - t) * line[i].z + t * t * b.z });
    }
  }
  straight(line[line.length - 1]);
  return points;
}

/** A line to be walked along by distance: where it is, and which way it runs, a given way along it. */
function walked(points: readonly Point2[]) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  const long = far[far.length - 1];
  /** The spot this far along the line and this far to the right of it. */
  const spot = (along: number, side: number): Point2 => {
    let i = 1;
    while (i < points.length - 1 && far[i] < along) i++;
    const t = (along - far[i - 1]) / (far[i] - far[i - 1]);
    // Which way it runs is eased from one stretch to the next, so that rows of stones fan out round a bend and never cross.
    const way = (k: number) => {
      const [a, b] = [points[Math.max(0, k - 1)], points[Math.min(points.length - 1, k + 1)]];
      const size = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: (b.x - a.x) / size, z: (b.z - a.z) / size };
    };
    const [from, to] = [way(i - 1), way(i)];
    const [dx, dz] = [from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t];
    const size = Math.hypot(dx, dz);
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t - (dz / size) * side, z: points[i - 1].z + (points[i].z - points[i - 1].z) * t + (dx / size) * side };
  };
  return { long, spot };
}

/** True where a path is laid: not on the course, where the ponies come first, nor down the bank of the moat, where a bridge or the stones carry on. */
const paved = (p: Point2) => courseDistance(p.x, p.z) > COURSE_HALF + 0.1 && moatDistance(p.x, p.z) > 2.2 && brookDistance(p.x, p.z) > BROOK_EDGE;

function layPath(brush: Brush, line: readonly Point2[], order: number, under: number): void {
  const rng = createRng(WORLD.seed + 71 + order);
  const { long, spot } = walked(smoothed(line, 3, 1.2));
  const rows = Math.round(long / PATH.row);
  const step = long / rows;
  for (let r = 0; r < rows; r++) {
    const [from, to] = [r * step, (r + 1) * step];
    const bed = [spot(from, -PATH.bed), spot(to, -PATH.bed), spot(to, PATH.bed), spot(from, PATH.bed)];
    if (!bed.every(paved)) continue;
    brush.lay(bed, LIFT.bed - under, PAVING.bed);
    // Three stones across, their joints never in line with the row before.
    const lean = (r % 2 ? 0.2 : -0.2) + (rng() - 0.5) * 0.16;
    const cuts = [-PATH.stones, (-0.36 + lean) * PATH.stones, (0.36 + lean) * PATH.stones, PATH.stones];
    for (let k = 0; k < 3; k++) {
      const [left, right] = [cuts[k] + PATH.joint / 2, cuts[k + 1] - PATH.joint / 2];
      const [near, far] = [from + PATH.joint / 2, to - PATH.joint / 2];
      brush.lay([spot(near, left), spot(far, left), spot(far, right), spot(near, right)], LIFT.stone - under, PAVING.stones[Math.floor(rng() * PAVING.stones.length)]);
    }
  }
}

/** Rings of stones round a middle, from one radius out to another; `from` and `to` are the angles it goes from and to. */
function layRings(brush: Brush, at: Point2, rings: readonly (readonly [inner: number, outer: number, stones: number])[], colours: readonly string[], joint: number, lift: number, from = 0, to = Math.PI * 2): void {
  const rng = createRng(WORLD.seed + 90);
  const spot = (radius: number, angle: number): Point2 => ({ x: at.x + Math.cos(angle) * radius, z: at.z + Math.sin(angle) * radius });
  rings.forEach(([inner, outer, stones], ring) => {
    for (let k = 0; k < stones; k++) {
      const wide = (to - from) / stones;
      const [a, b] = [from + (k + (ring % 2) * 0.5) * wide, from + (k + 1 + (ring % 2) * 0.5) * wide];
      const gap = (radius: number) => joint / 2 / Math.max(radius, 0.2);
      const colour = colours[Math.floor(rng() * colours.length)];
      // Each stone is laid in two halves, so that its outer edge follows the ring.
      const middle = (a + b) / 2;
      brush.lay([spot(inner + joint / 2, a + gap(inner)), spot(outer - joint / 2, a + gap(outer)), spot(outer - joint / 2, middle), spot(inner + joint / 2, middle)], lift, colour);
      brush.lay([spot(inner + joint / 2, middle), spot(outer - joint / 2, middle), spot(outer - joint / 2, b - gap(outer)), spot(inner + joint / 2, b - gap(inner))], lift, colour);
    }
  });
}

/** The floor of the great hall: big tiles, light and dark in turn like a board, and a long plum rug up the middle to the tapestry. */
function layHall(brush: Brush): void {
  const { x, z, halfX, halfZ } = HALL_SITE;
  const across = 14;
  const deep = 7;
  const [wide, long] = [(halfX * 2 - 0.3) / across, (halfZ * 2 - 0.2) / deep];
  const [west, north] = [x - (wide * across) / 2, z - (long * deep) / 2];
  for (let i = 0; i < across; i++) {
    for (let k = 0; k < deep; k++) {
      const [x0, z0] = [west + i * wide, north + k * long];
      brush.lay([{ x: x0, z: z0 }, { x: x0 + wide, z: z0 }, { x: x0 + wide, z: z0 + long }, { x: x0, z: z0 + long }], LIFT.stone, PAVING.tiles[(i + k) % 2]);
    }
  }
  const rug = (half: number, end: number, lift: number, colour: string) =>
    brush.lay([{ x: x - half, z: z - halfZ + 0.9 }, { x: x + half, z: z - halfZ + 0.9 }, { x: x + half, z: z + halfZ - end }, { x: x - half, z: z + halfZ - end }], lift, colour);
  rug(1.5, 0.3, LIFT.line, PAVING.rugEdge);
  rug(1.28, 0.52, LIFT.rug, PAVING.rug);
}

/** The floor of the library: rings of boards, and a round rug with a gold edge. */
function layLibrary(brush: Brush): void {
  const at = LIBRARY_SITE;
  const reach = at.radius - 0.2;
  layRings(brush, at, [[0, 1.9, 10], [1.9, 3.2, 20], [3.2, 4.5, 28], [4.5, reach, 34]], PAVING.boards, 0.03, LIFT.stone);
  layRings(brush, at, [[0, 2.5, 16]], [PAVING.rugEdge], 0, LIFT.line);
  layRings(brush, at, [[0, 2.24, 16]], [PAVING.rug], 0, LIFT.rug);
}

/** Every path, the paving round the well and on top of the hill, and the two floors. */
export function buildPaths(): THREE.BufferGeometry {
  const brush = new Brush();
  LAID.forEach((line, order) => layPath(brush, line, order, LEVELS[order] * UNDER));
  layRings(brush, WELL, [[1.1, 4.3, 24]], [PAVING.bed], 0, LIFT.bed - WELL_LEVEL * UNDER);
  layRings(brush, WELL, [[1.2, 2.2, 10], [2.2, 3.2, 16], [3.2, 4.2, 22]], PAVING.stones, PATH.joint, LIFT.stone - WELL_LEVEL * UNDER);
  // The way up Orchard Hill ends in a small round place on the top of it.
  layRings(brush, HILL, [[0, 2.36, 14]], [PAVING.bed], 0, LIFT.bed + UNDER);
  layRings(brush, HILL, [[0, 1.1, 6], [1.1, 2.24, 13]], PAVING.stones, PATH.joint, LIFT.stone + UNDER);
  layHall(brush);
  layLibrary(brush);
  return brush.build();
}

// ---------------------------------------------------------------------------
// The brooks
// ---------------------------------------------------------------------------

/** How deep the water stands over the bed of a brook, and how deep where it runs out over the sand; half how wide it is, and how far apart it is measured along the way. */
const STREAM = { deep: 0.13, thin: 0.05, half: 1.42, step: 1 } as const;

export interface BrookLevel extends Point2 {
  /** How high the water stands. */
  y: number;
  /** How far down the brook it is, and which way it runs to the right of. */
  along: number;
  rightX: number;
  rightZ: number;
}

/** How high the water stands all down a brook, from its spring to the sea: over the bed everywhere, and never higher than it was further up. */
export function brookLevels(brook: BrookLine): BrookLevel[] {
  const { long, spot } = walked(smoothed(brook.points, 3, 1));
  const count = Math.ceil(long / STREAM.step);
  const levels = Array.from({ length: count + 1 }, (_, i): BrookLevel => {
    const along = (long * i) / count;
    const [middle, right] = [spot(along, 0), spot(along, 1)];
    const bed = Math.max(...[-0.8, -0.4, 0, 0.4, 0.8].map((side) => ground().groundHeight(spot(along, side).x, spot(along, side).z)));
    return { ...middle, y: bed + lerp(STREAM.thin, STREAM.deep, smoothstep(0.55, 1.1, bed)), along, rightX: right.x - middle.x, rightZ: right.z - middle.z };
  });
  // From the sea upwards: the water backs up behind any rise in the bed.
  for (let i = levels.length - 2; i >= 0; i--) levels[i].y = Math.max(levels[i].y, levels[i + 1].y);
  // Where it is lower than the sea, it is the sea.
  const end = levels.findIndex((level) => level.y < 0.01);
  return end < 0 ? levels : levels.slice(0, end + 1);
}

/** The water of both brooks. Its `flow` says how far down the brook each point is, in metres, and how far across it from -1 to 1: the light on the water moves along it. */
export function buildBrooks(): THREE.BufferGeometry {
  const positions: number[] = [];
  const flow: number[] = [];
  const index: number[] = [];
  const across = [-1, -0.5, 0, 0.5, 1];
  for (const brook of BROOKS) {
    const first = positions.length / 3;
    const levels = brookLevels(brook);
    for (const { x, z, y, along, rightX, rightZ } of levels) {
      // At its spring it wells up in a round pool, and runs out from there.
      const half = STREAM.half * Math.min(1, 0.35 + along * 0.4);
      for (const side of across) {
        positions.push(x + rightX * side * half, y, z + rightZ * side * half);
        flow.push(along, side);
      }
    }
    for (let i = 0; i + 1 < levels.length; i++) {
      for (let k = 0; k + 1 < across.length; k++) {
        const a = first + i * across.length + k;
        const b = a + across.length;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("flow", new THREE.Float32BufferAttribute(flow, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

