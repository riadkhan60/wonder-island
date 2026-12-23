/**
 * The streets of Cogwheel City and its race road, as flat paint a finger's
 * width above the ground. The streets are a honeycomb of pale stone, cut off
 * along whatever they come to; a copper cogwheel is laid into Switch Square,
 * and the robots' yard and the light's court have floors of their own. The
 * race road is a smooth deep blue, with everything on it a racer needs to
 * see: its edges, the start, the boost strips and the run-up to the canal.
 */
import type * as THREE from "three";
import { BOOST_STRIPS, GRID, HOP_LINE, LAP_LENGTH, roadBend, roadNearest, roadSpot } from "@/game/world/city/circuit";
import { BAY, CIRCUIT, PARK_GEAR_SITE, PAVEMENT, ROBOT_YARD, SQUARE_SITE, TOWER_SITE } from "@/game/world/city/sites";
import { pathDistance } from "@/game/world/city/terrain";
import type { Point2 } from "@/game/world/types";
import { FlatPaint, trimmed } from "./flatPaint";
import { PAVING, RACE } from "./palette";
import { BORDER, COURTS, YARDS, yardDistance } from "@/game/world/city/paving";

/** How far above the ground the stones and the race road lie, and what is painted on the road. */
export const LIFT = { stone: 0.03, road: 0.025, paint: 0.04 } as const;

// ---------------------------------------------------------------------------
// The streets
// ---------------------------------------------------------------------------

/** A stone of the honeycomb: how wide it is from side to side, and how wide the joints are. */
export const TILE = { across: 1.24, joint: 0.07 } as const;
/** From the middle of a stone to each of its corners, and the least a whole one of them has to lie inside the edge of a street. */
const CORNER = (TILE.across - TILE.joint) / Math.sqrt(3);
const INSIDE = 0.2;
/** How far to every side of the middle of the city there may be paving. */
const EXTENT = 76;

/** A line to cut stones along, near a place: a spot on it, and the way out from what it goes round. */
interface Edge extends Point2 {
  outX: number;
  outZ: number;
  /** How far the place is outside it. */
  outside: number;
}

/** The nearest edge of an upright box of ground. */
function boxEdge(x: number, z: number, at: { x: number; z: number; halfX: number; halfZ: number }): Edge {
  const [dx, dz] = [x - at.x, z - at.z];
  const [overX, overZ] = [Math.abs(dx) - at.halfX, Math.abs(dz) - at.halfZ];
  const [sx, sz] = [Math.sign(dx) || 1, Math.sign(dz) || 1];
  if (overX > 0 && overZ > 0) {
    const far = Math.hypot(overX, overZ);
    return { x: at.x + sx * at.halfX, z: at.z + sz * at.halfZ, outX: (sx * overX) / far, outZ: (sz * overZ) / far, outside: far };
  }
  return overX > overZ ? { x: at.x + sx * at.halfX, z, outX: sx, outZ: 0, outside: overX } : { x, z: at.z + sz * at.halfZ, outX: 0, outZ: sz, outside: overZ };
}

function roundEdge(x: number, z: number, at: { x: number; z: number; radius: number }): Edge {
  const far = Math.hypot(x - at.x, z - at.z) || 1e-6;
  const [outX, outZ] = [(x - at.x) / far, (z - at.z) / far];
  return { x: at.x + outX * at.radius, z: at.z + outZ * at.radius, outX, outZ, outside: far - at.radius };
}

/** The frames the two moving pavements lie in: no stone goes under them. */
const BELTS = [-1, 1].map((side) => ({ x: side * PAVEMENT.x, z: (PAVEMENT.from + PAVEMENT.to) / 2, halfX: PAVEMENT.halfWidth + 0.1, halfZ: (PAVEMENT.from - PAVEMENT.to) / 2 + 0.3 }));
/** What stands or lies on the paving and hides it: the tower, and the big flat gear in the park. */
const HIDDEN = [{ ...TOWER_SITE, radius: TOWER_SITE.radius - 1 }, { ...PARK_GEAR_SITE, radius: PARK_GEAR_SITE.radius - 0.9 }];

/** Everything the honeycomb is cut off along: the race road, Switch Square, the two courts and the moving pavements. */
function edgesNear(x: number, z: number): Edge[] {
  const road = roadNearest(x, z);
  const spot = roadSpot(road.along, 0);
  const far = road.distance || 1e-6;
  const [outX, outZ] = [(x - spot.x) / far, (z - spot.z) / far];
  return [
    { x: spot.x + outX * CIRCUIT.halfWidth, z: spot.z + outZ * CIRCUIT.halfWidth, outX, outZ, outside: road.distance - CIRCUIT.halfWidth },
    roundEdge(x, z, SQUARE_SITE),
    boxEdge(x, z, COURTS.robots),
    boxEdge(x, z, COURTS.light),
    ...BELTS.map((belt) => boxEdge(x, z, belt)),
  ];
}

/** A number for a stone that looks as if nobody had chosen it, but is the same every time. */
function pick(row: number, column: number, of: number): number {
  let n = Math.imul(row + 517, 374761393) ^ Math.imul(column + 1031, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) % of;
}

function layHoneycomb(paint: FlatPaint): void {
  const rowStep = (TILE.across * Math.sqrt(3)) / 2;
  const rows = Math.ceil(EXTENT / rowStep);
  const columns = Math.ceil(EXTENT / TILE.across);
  for (let row = -rows; row <= rows; row++) {
    const z = row * rowStep;
    for (let column = -columns; column <= columns; column++) {
      const x = (column + (row % 2 === 0 ? 0 : 0.5)) * TILE.across;
      let inside = pathDistance(x, z);
      for (const yard of YARDS) inside = Math.min(inside, yardDistance(yard, x, z));
      if (inside > -INSIDE || HIDDEN.some((thing) => Math.hypot(x - thing.x, z - thing.z) < thing.radius)) continue;
      let stone: Point2[] = Array.from({ length: 6 }, (_, i) => {
        const angle = (i * Math.PI) / 3 + Math.PI / 6;
        return { x: x + Math.cos(angle) * CORNER, z: z + Math.sin(angle) * CORNER };
      });
      for (const edge of edgesNear(x, z)) {
        if (edge.outside > CORNER + TILE.joint) continue;
        stone = trimmed(stone, { x: edge.x + edge.outX * TILE.joint, z: edge.z + edge.outZ * TILE.joint }, edge.outX, edge.outZ);
      }
      paint.lay(stone, PAVING.tiles[pick(row, column, PAVING.tiles.length)], LIFT.stone);
    }
  }
}

/** The cogwheel in Switch Square, from its hub out to the stones round its teeth. */
const COG = { hub: 1.1, collar: 1.6, rings: [[1.6, 3.5, 12], [3.5, 5.5, 18], [5.5, 7.5, 24], [7.5, 9.6, 30]], rim: [9.6, 10.4], teeth: 24, tip: 11.4 } as const;

function laySquare(paint: FlatPaint): void {
  const joint = TILE.joint;
  const spot = (radius: number, angle: number): Point2 => ({ x: SQUARE_SITE.x + Math.cos(angle) * radius, z: SQUARE_SITE.z + Math.sin(angle) * radius });
  /** A stone of a ring, between two distances from the middle and two angles, with half a joint left free all round it. */
  const stone = (inner: number, outer: number, from: number, to: number, colour: string, gap: number = joint) => {
    const [near, far] = [inner + gap / 2, outer - gap / 2];
    const [a, b] = [(radius: number) => from + gap / 2 / radius, (radius: number) => to - gap / 2 / radius];
    const steps = Math.max(1, Math.ceil(((to - from) * far) / 0.5));
    for (let s = 0; s < steps; s++) {
      const at = (radius: number, k: number) => spot(radius, a(radius) + ((b(radius) - a(radius)) * k) / steps);
      paint.lay([at(near, s), at(far, s), at(far, s + 1), at(near, s + 1)], colour, LIFT.stone);
    }
  };
  const turn = Math.PI * 2;
  paint.lay(Array.from({ length: 24 }, (_, i) => spot(COG.hub - joint / 2, (i * turn) / 24)), PAVING.copper, LIFT.stone);
  stone(COG.hub, COG.collar, 0, turn, PAVING.teal, 0.001);
  COG.rings.forEach(([inner, outer, count], ring) => {
    for (let i = 0; i < count; i++) stone(inner, outer, (i * turn) / count, ((i + 1) * turn) / count, PAVING.tiles[(i + ring) % 2 === 0 ? 0 : 2]);
  });
  stone(COG.rim[0], COG.rim[1], 0, turn, PAVING.copper, 0.001);
  const pitch = turn / COG.teeth;
  for (let i = 0; i < COG.teeth; i++) {
    // Straight ahead of the middle of every side there is a tooth; each is narrower at its tip.
    const middle = i * pitch;
    const [low, high] = [pitch * 0.3, pitch * 0.21];
    // Its foot is straight and the rim is round, so it starts a hair further out.
    const foot = COG.rim[1] + 0.035;
    paint.lay([spot(foot, middle - low), spot(COG.tip, middle - high), spot(COG.tip, middle + high), spot(foot, middle + low)], PAVING.copper, LIFT.stone);
    // And a stone between each and the next, that leaves room for both.
    const next = middle + pitch;
    const edge = (radius: number, side: -1 | 1) => {
      const half = low + ((high - low) * (radius - COG.rim[1])) / (COG.tip - COG.rim[1]) + joint / radius;
      return side < 0 ? middle + half : next - half;
    };
    const [near, far] = [COG.rim[1] + joint, COG.tip];
    const steps = 2;
    for (let s = 0; s < steps; s++) {
      const at = (radius: number, k: number) => spot(radius, edge(radius, -1) + ((edge(radius, 1) - edge(radius, -1)) * k) / steps);
      paint.lay([at(near, s), at(far, s), at(far, s + 1), at(near, s + 1)], PAVING.tiles[1], LIFT.stone);
    }
  }
  for (let i = 0; i < 36; i++) stone(COG.tip + joint / 2, SQUARE_SITE.radius, (i * turn) / 36, ((i + 1) * turn) / 36, PAVING.tiles[i % 2 === 0 ? 0 : 2]);
}

/** A floor of its own for a court: slabs in two shades by turns, and a border round them. */
function layCourt(paint: FlatPaint, court: (typeof COURTS)[keyof typeof COURTS], columns: number, rows: number, shades: readonly string[], border: string): void {
  const [west, north] = [court.x - court.halfX + BORDER, court.z - court.halfZ + BORDER];
  const [wide, deep] = [((court.halfX - BORDER) * 2) / columns, ((court.halfZ - BORDER) * 2) / rows];
  const half = TILE.joint / 2;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, z] = [west + column * wide, north + row * deep];
      paint.box(x + half, x + wide - half, z + half, z + deep - half, shades[(row + column) % shades.length], LIFT.stone);
    }
  }
  const { x, z, halfX, halfZ } = court;
  paint.box(x - halfX, x + halfX, z - halfZ, z - halfZ + BORDER - half, border, LIFT.stone);
  paint.box(x - halfX, x + halfX, z + halfZ - BORDER + half, z + halfZ, border, LIFT.stone);
  for (const [a, b] of [[x - halfX, x - halfX + BORDER - half], [x + halfX - BORDER + half, x + halfX]]) paint.box(a, b, z - halfZ + BORDER - half, z + halfZ - BORDER + half, border, LIFT.stone);
}

/** All the paving but the race road. */
export function buildStreets(): THREE.BufferGeometry {
  const paint = new FlatPaint();
  layHoneycomb(paint);
  laySquare(paint);
  layCourt(paint, COURTS.robots, ROBOT_YARD.cols, ROBOT_YARD.rows, PAVING.yard, PAVING.yardEdge);
  layCourt(paint, COURTS.light, 10, 8, PAVING.court, PAVING.courtEdge);
  return paint.build();
}

// ---------------------------------------------------------------------------
// The race road
// ---------------------------------------------------------------------------

const HALF = CIRCUIT.halfWidth;
/** How many blocks the road is laid in: a whole number of fours, a dash being two blocks long and the gap after it two more. */
const BLOCKS = 4 * Math.round(LAP_LENGTH / 6);
const BLOCK = LAP_LENGTH / BLOCKS;
/** How wide the pale line along each edge is, the kerb round a bend, and a dash down the middle. */
const MARK = { line: 0.4, kerb: 0.85, dash: 0.34 } as const;
/** A road that turns at least this sharply, as one over the radius of the bend, has kerbs. */
const KERB_BEND = 0.025;

/** Where the arrows that show the way round have their points, well clear of everything else that is painted on the road. */
export const ARROWS = [46, 100, 147, 188, 236, 259, 362, 384] as const;
/** Where the arrows before the canal have theirs, from where the run-up to it begins: closer and closer together. */
const HOP_ARROWS = [1.7, 6.6, 10.9, 14.6, 17.7, 20.2] as const;

/** A patch of the road between two distances round the lap and two distances across it. */
function patch(paint: FlatPaint, from: number, to: number, left: number, right: number, colour: string, lift: number): void {
  paint.lay([roadSpot(from, left), roadSpot(to, left), roadSpot(to, right), roadSpot(from, right)], colour, lift);
}

/** An arrowhead on the road, its point at a distance round the lap and a distance across it, its two arms swept back from there. */
function arrow(paint: FlatPaint, tip: number, middle: number, reach: number, back: number, thick: number, colour: string, lift: number): void {
  for (const side of [-1, 1]) {
    const end = middle + side * reach;
    paint.lay([roadSpot(tip, middle), roadSpot(tip - back, end), roadSpot(tip - back - thick, end), roadSpot(tip - thick, middle)], colour, lift);
  }
}

/** The road in blocks, each cut into the same bands from its left edge to its right, with the canal left open. */
function layRoad(paint: FlatPaint): void {
  const across = [-HALF, -HALF + MARK.line, -HALF + MARK.kerb, -MARK.dash / 2, MARK.dash / 2, HALF - MARK.kerb, HALF - MARK.line, HALF];
  const { edge, far } = HOP_LINE;
  for (let k = 0; k < BLOCKS; k++) {
    let [from, to] = [k * BLOCK, (k + 1) * BLOCK];
    if (from >= edge && to <= far) continue;
    if (from < edge && to > edge) to = edge;
    if (from < far && to > far) from = far;
    const bend = Math.abs(roadBend((k + 0.5) * BLOCK)) > KERB_BEND;
    const kerb = RACE.kerb[k % 2];
    const road = k % 8 < 4 ? RACE.road : RACE.roadPale;
    const colours = [bend ? kerb : RACE.edge, bend ? kerb : road, road, k % 4 < 2 ? RACE.dash : road, road, bend ? kerb : road, bend ? kerb : RACE.edge];
    colours.forEach((colour, band) => patch(paint, from, to, across[band], across[band + 1], colour, LIFT.road));
  }
}

/** The start: two rows of squares right across the road, and a place on the grid for each racer, open behind. */
function layStart(paint: FlatPaint): void {
  const many = 9;
  const square = (HALF * 2) / many;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < many; i++) patch(paint, (row - 1) * square, row * square, -HALF + i * square, -HALF + (i + 1) * square, (row + i) % 2 === 0 ? RACE.start : RACE.edge, LIFT.paint);
  }
  const [ahead, half, arm, line] = [1.4, 0.95, 1.2, 0.16];
  for (const { along, side } of GRID) {
    const front = along + ahead;
    patch(paint, front - line, front + line, side - half - line, side + half + line, RACE.edge, LIFT.paint);
    for (const s of [-1, 1]) patch(paint, front - arm, front - line, side + s * half - line, side + s * half + line, RACE.edge, LIFT.paint);
  }
}

/** The strips that push a racer along: dark, with three bright arrows. */
function layBoosts(paint: FlatPaint): void {
  const [reach, back, thick] = [0.95, 0.7, 0.42];
  for (const { along, side, length, halfWidth } of BOOST_STRIPS) {
    const steps = 3;
    for (let s = 0; s < steps; s++) patch(paint, along + (length * s) / steps, along + (length * (s + 1)) / steps, side - halfWidth, side + halfWidth, RACE.boostPad, LIFT.paint);
    for (let i = 0; i < 3; i++) arrow(paint, along + 1.35 + i * 1.02, side, reach, back, thick, RACE.boost, LIFT.paint + 0.015);
  }
}

/** The run-up to the canal, and a bright line on either bank. */
function layHop(paint: FlatPaint): void {
  for (const at of HOP_ARROWS) arrow(paint, HOP_LINE.from + at, 0, 2.7, 1.5, 0.7, RACE.hop, LIFT.paint);
  const inner = HALF - MARK.line;
  patch(paint, HOP_LINE.edge - 0.95, HOP_LINE.edge - 0.1, -inner, inner, RACE.hop, LIFT.paint);
  patch(paint, HOP_LINE.far + 0.1, HOP_LINE.far + 0.6, -inner, inner, RACE.edge, LIFT.paint);
}

/** The pit lane by Jett's hangar, and the box in it where Milo's racer waits: open in front, to glide out of. */
function layPit(paint: FlatPaint): void {
  const south = 45 + HALF;
  paint.box(21, 45, south, 56.4, RACE.pit, LIFT.road);
  const [long, wide, line] = [1.7, 1.25, 0.1];
  paint.box(BAY.x - long - line, BAY.x - long + line, BAY.z - wide - line, BAY.z + wide + line, RACE.bay, LIFT.paint);
  for (const side of [-1, 1]) paint.box(BAY.x - long + line, BAY.x + long, BAY.z + side * wide - line, BAY.z + side * wide + line, RACE.bay, LIFT.paint);
}

/** The race road with everything painted on it, and the pit lane. */
export function buildRaceRoad(): THREE.BufferGeometry {
  const paint = new FlatPaint();
  layRoad(paint);
  layStart(paint);
  layBoosts(paint);
  layHop(paint);
  for (const along of ARROWS) for (const behind of [0, 1.3]) arrow(paint, along - behind, 0, 1.15, 1.05, 0.6, RACE.arrow, LIFT.paint);
  layPit(paint);
  return paint.build();
}
