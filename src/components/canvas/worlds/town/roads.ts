/**
 * The streets of Builder's Town as flat paint: tarmac edged with a concrete
 * kerb and a white line, the town square paved in slabs, a yellow line just
 * inside the ground of every game, and the box where the digger waits in its
 * bay beside the main street. All of it lies level, a finger's width above the
 * grass, and is drawn as one piece. No React in here: only shapes.
 */
import * as THREE from "three";
import { distanceToSegment2D } from "@/game/core/math";
import { pathsDistance } from "@/game/world/curves";
import { BRIDGES } from "@/game/world/town/layout";
import {
  CRANE_PLOT,
  DIGGER_BAY,
  DIGGER_BAY_GROUND,
  NEW_ROAD_GROUND,
  PAVED,
  PIPE_YARD,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SQUARE,
  STREET,
  STREETS,
  type LevelRect,
} from "@/game/world/town/sites";
import { BASE_HEIGHT } from "@/game/world/town/terrain";
import type { BridgeSpec } from "@/game/world/types";
import { ROAD } from "./palette";

/** How far above the level ground the tarmac and the paving lie, and how far above them the marks painted on them. */
export const ROAD_LIFT = 0.02;
export const PAINT_LIFT = 0.01;

/** How high the tarmac and the paving lie, and how high the marks on them. */
export const TARMAC_TOP = BASE_HEIGHT + ROAD_LIFT;
export const PAINT_TOP = TARMAC_TOP + PAINT_LIFT;

/**
 * The marks along every street, in metres: how wide the kerb along each edge
 * is, the strip of tarmac inside the kerb, and the white line inside that; and
 * how far short of the square, a game's ground, the digger's bay or a bridge
 * the kerbs and lines stop, leaving the way in open.
 */
export const ROAD_MARKS = { kerb: 0.35, gap: 0.25, line: 0.2, mouth: 0.3 } as const;

/** The square's paving: the side of a slab, and how wide the joint between two slabs is. */
export const SQUARE_PAINT = { slab: 2, joint: 0.08 } as const;

/** How wide the yellow line just inside the edge of every game's ground is. */
export const OUTLINE = 0.3;

/** The box painted where the digger waits: how far it reaches ahead of and behind the digger's middle, and to either side, and how wide its lines are. */
export const BAY_BOX = { halfLength: 1.8, halfWidth: 1.4, line: 0.2 } as const;

/** The ground of every game, each outlined in yellow: the quarry, the building plot, the new road, the weighbridge's yard, the ramp run and the pipe yard on the square. */
export const GAME_GROUNDS: readonly LevelRect[] = [QUARRY.ground, CRANE_PLOT.ground, NEW_ROAD_GROUND, SCALE_YARD.ground, RAMP_RUN.ground, PIPE_YARD.ground];

type Point = readonly [x: number, z: number];

/** Twice the area of a triangle seen from above: more than nothing when its corners go round the way that shows it from above. */
const upward = (a: Point, b: Point, c: Point) => (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);

/** A triangle thinner than this, as twice its area, is left out: too small to see, and a sliver can flicker. */
const SLIVER = 2e-4;

/** A brush for flat paint: every shape it lays is level, faces the sky and is one colour. */
class Brush {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly colour = new THREE.Color();

  /** A triangle at a height, its corners in any order. */
  triangle(a: Point, b: Point, c: Point, y: number, colour: string): void {
    const [second, third] = upward(a, b, c) > 0 ? [b, c] : [c, b];
    this.positions.push(a[0], y, a[1], second[0], y, second[1], third[0], y, third[1]);
    this.colour.set(colour);
    for (let corner = 0; corner < 3; corner++) this.colours.push(this.colour.r, this.colour.g, this.colour.b);
  }

  /** A four-cornered patch, its corners given going round it. */
  quad(a: Point, b: Point, c: Point, d: Point, y: number, colour: string): void {
    this.triangle(a, b, c, y, colour);
    this.triangle(a, c, d, y, colour);
  }

  /** A patch with its sides along the compass. */
  rect(west: number, east: number, north: number, south: number, y: number, colour: string): void {
    this.quad([west, north], [east, north], [east, south], [west, south], y, colour);
  }

  /** A patch with straight sides and no dent in it, its corners given going round it. */
  polygon(corners: readonly Point[], y: number, colour: string): void {
    for (let i = 1; i + 1 < corners.length; i++) {
      if (Math.abs(upward(corners[0], corners[i], corners[i + 1])) < SLIVER) continue;
      this.triangle(corners[0], corners[i], corners[i + 1], y, colour);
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
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// ---------------------------------------------------------------------------
// Where the streets stop
// ---------------------------------------------------------------------------

/** A patch the streets stop at, with straight sides and no dent in it, its corners going round the way that shows it from above. */
interface Stop {
  corners: readonly Point[];
  west: number;
  east: number;
  north: number;
  south: number;
}

function stop(corners: Point[]): Stop {
  const round = upward(corners[0], corners[1], corners[2]) > 0 ? corners : [...corners].reverse();
  const xs = round.map((corner) => corner[0]);
  const zs = round.map((corner) => corner[1]);
  return { corners: round, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) };
}

const groundStop = (r: LevelRect) =>
  stop([
    [r.west, r.north],
    [r.east, r.north],
    [r.east, r.south],
    [r.west, r.south],
  ]);

/** A bridge's deck, seen from above. */
function deckStop(b: BridgeSpec): Stop {
  const corner = (along: number, across: number): Point => [
    b.x + b.dirX * along * (b.length / 2) - b.dirZ * across * (b.width / 2),
    b.z + b.dirZ * along * (b.length / 2) + b.dirX * across * (b.width / 2),
  ];
  return stop([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]);
}

/** Where the streets stop: the square, the ground of every game, the digger's bay and the deck of every bridge. */
const STOPS: readonly Stop[] = [...PAVED.map(groundStop), ...BRIDGES.map(deckStop)];

/** How far a spot is from a patch the streets stop at: 0 on it. */
function stopDistance(s: Stop, x: number, z: number): number {
  let inside = true;
  let nearest = Infinity;
  for (let i = 0; i < s.corners.length; i++) {
    const p = s.corners[i];
    const q = s.corners[(i + 1) % s.corners.length];
    if (upward(p, q, [x, z]) < 0) inside = false;
    nearest = Math.min(nearest, distanceToSegment2D(x, z, p[0], p[1], q[0], q[1]));
  }
  return inside ? 0 : nearest;
}

/** Whether a spot is far enough from everywhere the streets stop for a kerb or a line to be painted there. */
const clearOfStops = (x: number, z: number) => STOPS.every((s) => stopDistance(s, x, z) >= ROAD_MARKS.mouth);

/** A patch with no corner twice and no corner on the straight between its neighbours, or nothing if that leaves no patch at all. */
function tidy(corners: Point[]): Point[] {
  let list = corners;
  for (let changed = true; changed && list.length >= 3; ) {
    changed = false;
    for (let i = 0; i < list.length; i++) {
      const before = list[(i + list.length - 1) % list.length];
      const here = list[i];
      const after = list[(i + 1) % list.length];
      const span = Math.hypot(after[0] - before[0], after[1] - before[1]);
      const twin = Math.hypot(here[0] - before[0], here[1] - before[1]) < 1e-6;
      if (twin || span < 1e-6 || Math.abs(upward(before, here, after)) / span < 1e-7) {
        list = list.filter((_, k) => k !== i);
        changed = true;
        break;
      }
    }
  }
  return list.length >= 3 ? list : [];
}

/** How far two pieces of tarmac reach over one another where they meet: with only a shared edge, what lies under them shines through in a row of dots. */
const LAP = 0.02;

/** The part of a patch on one side of the line through two corners of a stop, or up to `more` past it: inside the stop when `sense` is 1, outside it when -1. */
function halve(corners: readonly Point[], p: Point, q: Point, sense: number, more = 0): Point[] {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const side = (corner: Point) => (sense * upward(p, q, corner)) / length + more;
  const kept: Point[] = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const da = side(a);
    const db = side(b);
    if (da >= 0) kept.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db);
      kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return tidy(kept);
}

/** What is left of a patch once a stop is cut out of it: at most one piece beyond each side of the stop. */
function cutOut(corners: Point[], s: Stop): Point[][] {
  const xs = corners.map((corner) => corner[0]);
  const zs = corners.map((corner) => corner[1]);
  if (Math.max(...xs) <= s.west || Math.min(...xs) >= s.east || Math.max(...zs) <= s.north || Math.min(...zs) >= s.south) return [corners];
  const left: Point[][] = [];
  let rest = corners;
  for (let i = 0; i < s.corners.length && rest.length >= 3; i++) {
    const p = s.corners[i];
    const q = s.corners[(i + 1) % s.corners.length];
    const beyond = halve(rest, p, q, -1);
    if (beyond.length >= 3) left.push(beyond);
    rest = halve(rest, p, q, 1, LAP);
  }
  return left;
}

/** Lays tarmac over a patch, except where the streets stop. */
function tarmac(brush: Brush, corners: Point[]): void {
  let pieces = [corners];
  for (const s of STOPS) pieces = pieces.flatMap((piece) => cutOut(piece, s));
  for (const piece of pieces) brush.polygon(piece, TARMAC_TOP, ROAD.tarmac);
}

// ---------------------------------------------------------------------------
// The streets
// ---------------------------------------------------------------------------

const R = STREET.halfWidth;

/** A band painted along the edge of every street, between two distances from its middle. */
interface Band {
  inner: number;
  outer: number;
  colour: string;
}

const BANDS: readonly Band[] = [
  { inner: R - ROAD_MARKS.kerb, outer: R, colour: ROAD.kerb },
  { inner: R - ROAD_MARKS.kerb - ROAD_MARKS.gap - ROAD_MARKS.line, outer: R - ROAD_MARKS.kerb - ROAD_MARKS.gap, colour: ROAD.line },
];

/** How many straight sides a round end of a street has, all the way round, and so the angle between two corners of one. */
const ROUND = 24;
const ROUND_STEP = (Math.PI * 2) / ROUND;
/** How close together the spots are where a mark is tried along a street, and round a corner. */
const STEP = 0.05;
const ROUND_TRIES = 1440;
/** A mark shorter than this is left out: it would lie about loose, like a scrap of paper. */
const SHORTEST = 0.3;
/** The slack allowed when two distances ought to be the same. */
const HAIR = 1e-6;

/** Where between two spots, a test holding at one and not at the other, it changes. */
function edge(from: number, to: number, holds: (at: number) => boolean): number {
  const there = holds(from);
  let near = from;
  let far = to;
  for (let i = 0; i < 48; i++) {
    const middle = (near + far) / 2;
    if (holds(middle) === there) near = middle;
    else far = middle;
  }
  return (near + far) / 2;
}

/** The stretches from 0 to `length` where a test holds, tried every `step` and found to within a hair. */
function stretches(length: number, step: number, holds: (at: number) => boolean): [number, number][] {
  const count = Math.max(1, Math.ceil(length / step));
  const at = (k: number) => (length * k) / count;
  const found: [number, number][] = [];
  let start = 0;
  let before = false;
  for (let k = 0; k <= count; k++) {
    const now = holds(at(k));
    if (now && !before) start = k === 0 ? 0 : edge(at(k - 1), at(k), holds);
    if (!now && before) found.push([start, edge(at(k - 1), at(k), holds)]);
    before = now;
  }
  if (before) found.push([start, length]);
  return found;
}

/** The stretches of the way round a spot where a test holds, as angles, the second of each more than the first. */
function around(holds: (angle: number) => boolean): [number, number][] {
  const step = (Math.PI * 2) / ROUND_TRIES;
  let start = -1;
  for (let k = 0; k < ROUND_TRIES && start < 0; k++) if (!holds(k * step)) start = k;
  if (start < 0) return [[0, Math.PI * 2]];
  const offset = start * step;
  return stretches(Math.PI * 2, step, (angle) => holds(offset + angle)).map(([from, to]): [number, number] => [offset + from, offset + to]);
}

/** A ring of paint round a spot between two distances from it, from one angle round to another, its corners on the same angles as the round ends of the tarmac. */
function arc(brush: Brush, centre: Point, band: Band, from: number, to: number): void {
  const NEAR = 0.02;
  const angles = [from];
  for (let k = Math.ceil(from / ROUND_STEP); k * ROUND_STEP < to; k++) {
    const angle = k * ROUND_STEP;
    if (angle - from > NEAR && to - angle > NEAR) angles.push(angle);
  }
  angles.push(to);
  const spot = (angle: number, out: number): Point => [centre[0] + Math.cos(angle) * out, centre[1] + Math.sin(angle) * out];
  for (let i = 0; i + 1 < angles.length; i++) {
    const [a, b] = [angles[i], angles[i + 1]];
    brush.quad(spot(a, band.inner), spot(b, band.inner), spot(b, band.outer), spot(a, band.outer), PAINT_TOP, band.colour);
  }
}

function paintStreets(brush: Brush): void {
  for (const street of STREETS) {
    // The tarmac: a strip along every straight piece and a round patch at every corner and end, cut back to where the streets stop.
    for (let i = 0; i + 1 < street.length; i++) {
      const a = street[i];
      const b = street[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const nx = -(b.z - a.z) / length;
      const nz = (b.x - a.x) / length;
      tarmac(brush, [
        [a.x + nx * R, a.z + nz * R],
        [b.x + nx * R, b.z + nz * R],
        [b.x - nx * R, b.z - nz * R],
        [a.x - nx * R, a.z - nz * R],
      ]);
    }
    for (const c of street) {
      tarmac(
        brush,
        Array.from({ length: ROUND }, (_, k): Point => [c.x + Math.cos(k * ROUND_STEP) * R, c.z + Math.sin(k * ROUND_STEP) * R]),
      );
    }

    // The kerb and the line along each side of every straight piece, wherever no other street is nearer and no ground or bridge is in the way.
    for (let i = 0; i + 1 < street.length; i++) {
      const a = street[i];
      const b = street[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / length;
      const dz = (b.z - a.z) / length;
      for (const side of [-1, 1]) {
        const corner = (along: number, out: number): Point => [a.x + dx * along - dz * out * side, a.z + dz * along + dx * out * side];
        for (const band of BANDS) {
          const middle = (band.inner + band.outer) / 2;
          const holds = (along: number) => {
            const [x, z] = corner(along, middle);
            return pathsDistance(STREETS, x, z) >= band.inner - HAIR && clearOfStops(x, z);
          };
          for (const [from, to] of stretches(length, STEP, holds)) {
            if (to - from < SHORTEST) continue;
            brush.quad(corner(from, band.inner), corner(to, band.inner), corner(to, band.outer), corner(from, band.outer), PAINT_TOP, band.colour);
          }
        }
      }
    }

    // Round every corner and open end: only on the side where the corner itself is the nearest part of any street.
    for (const c of street) {
      for (const band of BANDS) {
        const middle = (band.inner + band.outer) / 2;
        const holds = (angle: number) => {
          const x = c.x + Math.cos(angle) * middle;
          const z = c.z + Math.sin(angle) * middle;
          return pathsDistance(STREETS, x, z) >= middle - HAIR && clearOfStops(x, z);
        };
        for (const [from, to] of around(holds)) if ((to - from) * middle >= SHORTEST) arc(brush, [c.x, c.z], band, from, to);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// The square, the grounds and the digger's bay
// ---------------------------------------------------------------------------

function paintSquare(brush: Brush): void {
  const yard = PIPE_YARD.ground;
  // The paving all round the pipe yard, which keeps its own ground.
  brush.rect(SQUARE.west, SQUARE.east, SQUARE.north, yard.north, TARMAC_TOP, ROAD.paving);
  brush.rect(SQUARE.west, SQUARE.east, yard.south, SQUARE.south, TARMAC_TOP, ROAD.paving);
  brush.rect(SQUARE.west, yard.west, yard.north, yard.south, TARMAC_TOP, ROAD.paving);
  brush.rect(yard.east, SQUARE.east, yard.north, yard.south, TARMAC_TOP, ROAD.paving);
  // A joint between every two slabs, each stopping at the pipe yard's edge.
  const { slab, joint } = SQUARE_PAINT;
  const half = joint / 2;
  for (let x = SQUARE.west + slab; x < SQUARE.east - slab / 2; x += slab) {
    const spans = x + half > yard.west && x - half < yard.east
      ? [
          [SQUARE.north, yard.north],
          [yard.south, SQUARE.south],
        ]
      : [[SQUARE.north, SQUARE.south]];
    for (const [north, south] of spans) brush.rect(x - half, x + half, north, south, PAINT_TOP, ROAD.joint);
  }
  for (let z = SQUARE.north + slab; z < SQUARE.south - slab / 2; z += slab) {
    const spans = z + half > yard.north && z - half < yard.south
      ? [
          [SQUARE.west, yard.west],
          [yard.east, SQUARE.east],
        ]
      : [[SQUARE.west, SQUARE.east]];
    for (const [west, east] of spans) brush.rect(west, east, z - half, z + half, PAINT_TOP, ROAD.joint);
  }
}

function paintGroundMarks(brush: Brush): void {
  // A line just inside each edge: the north and south ones right across, the west and east ones between them.
  for (const g of GAME_GROUNDS) {
    brush.rect(g.west, g.east, g.north, g.north + OUTLINE, PAINT_TOP, ROAD.mark);
    brush.rect(g.west, g.east, g.south - OUTLINE, g.south, PAINT_TOP, ROAD.mark);
    brush.rect(g.west, g.west + OUTLINE, g.north + OUTLINE, g.south - OUTLINE, PAINT_TOP, ROAD.mark);
    brush.rect(g.east - OUTLINE, g.east, g.north + OUTLINE, g.south - OUTLINE, PAINT_TOP, ROAD.mark);
  }
}

function paintDiggerBay(brush: Brush): void {
  const g = DIGGER_BAY_GROUND;
  brush.rect(g.west, g.east, g.north, g.south, TARMAC_TOP, ROAD.paving);
  // The digger faces north, towards the lane: a line behind it and one down each side, and the front left open to drive out of.
  const { halfLength, halfWidth, line } = BAY_BOX;
  const back = DIGGER_BAY.z + halfLength;
  brush.rect(DIGGER_BAY.x - halfWidth - line / 2, DIGGER_BAY.x + halfWidth + line / 2, back - line / 2, back + line / 2, PAINT_TOP, ROAD.mark);
  for (const side of [-1, 1]) {
    const middle = DIGGER_BAY.x + side * halfWidth;
    brush.rect(middle - line / 2, middle + line / 2, DIGGER_BAY.z - halfLength, back - line / 2, PAINT_TOP, ROAD.mark);
  }
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

function built(...paint: ((brush: Brush) => void)[]): THREE.BufferGeometry {
  const brush = new Brush();
  for (const lay of paint) lay(brush);
  return brush.build();
}

export const buildStreets = () => built(paintStreets);
export const buildSquare = () => built(paintSquare);
export const buildGroundMarks = () => built(paintGroundMarks);
export const buildDiggerBay = () => built(paintDiggerBay);

/** Every street and paved ground of the town in one piece. */
export const buildRoads = () => built(paintStreets, paintSquare, paintGroundMarks, paintDiggerBay);
