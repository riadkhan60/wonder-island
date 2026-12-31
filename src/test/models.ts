/**
 * Measuring painted models in tests: their corners, how far they reach, what
 * they are painted with, how their faces lie, and whether the writing on
 * them reads the right way round.
 */
import * as THREE from "three";
import { expect } from "vitest";
import { topAt } from "@/components/canvas/lib/geometry";
import { MILO } from "@/components/canvas/lib/palette";
import { flatGlyph, glyphStrokes } from "@/components/canvas/minigames/glyphs";

export const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

export function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

export function bounds(points: readonly THREE.Vector3[]): THREE.Box3 {
  return new THREE.Box3().setFromPoints([...points]);
}

/** How far a point is from the upright line through the origin. */
export const out = (point: THREE.Vector3) => Math.hypot(point.x, point.z);
export const reach = (points: readonly THREE.Vector3[]) => Math.max(...points.map(out));

const TOLERANCE = 0.004;
const same = (a: THREE.Color, b: THREE.Color) => Math.abs(a.r - b.r) < TOLERANCE && Math.abs(a.g - b.g) < TOLERANCE && Math.abs(a.b - b.b) < TOLERANCE;

function paints(geometry: THREE.BufferGeometry): THREE.Color[] {
  const colors = geometry.attributes.color;
  return Array.from({ length: colors.count }, (_, i) => new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i)));
}

/** The corners of a model painted in any of these colours. */
export function paintedIn(geometry: THREE.BufferGeometry, ...hexes: string[]): THREE.Vector3[] {
  const wanted = hexes.map((hex) => new THREE.Color(hex));
  const mine = paints(geometry);
  return corners(geometry).filter((_, i) => wanted.some((colour) => same(mine[i], colour)));
}

/** The corners of a model painted somewhere between two colours, as a shape painted darker at the bottom is. */
export function paintedBetween(geometry: THREE.BufferGeometry, from: string, to: string): THREE.Vector3[] {
  const a = new THREE.Color(from);
  const b = new THREE.Color(to);
  const within = (value: number, one: number, other: number) => value > Math.min(one, other) - TOLERANCE && value < Math.max(one, other) + TOLERANCE;
  const mine = paints(geometry);
  return corners(geometry).filter((_, i) => within(mine[i].r, a.r, b.r) && within(mine[i].g, a.g, b.g) && within(mine[i].b, a.b, b.b));
}

/** Whether a model is painted and lit, ready for the material of the props. */
export function ready(geometry: THREE.BufferGeometry) {
  expect(geometry.attributes.color).toBeDefined();
  expect(geometry.attributes.normal).toBeDefined();
  expect(geometry.attributes.traits).toBeDefined();
  expect(geometry.attributes.color.count).toBe(geometry.attributes.position.count);
  expect(geometry.attributes.traits.count).toBe(geometry.attributes.position.count);
}

/** One flat face of a model: its three corners, the middle of them, and whether it is painted a colour. */
export interface Face {
  corners: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  middle: THREE.Vector3;
  /** The way the face looks, by the order of its corners (the side that is drawn). */
  looks: THREE.Vector3;
  /** What it is painted, at the first of its corners. */
  colour: THREE.Color;
  is: (hex: string) => boolean;
}

/** The faces of a model, in the order they were made. */
export function facesOf(geometry: THREE.BufferGeometry): Face[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const points = corners(flat);
  const mine = paints(flat);
  const faces: Face[] = [];
  for (let i = 0; i + 2 < points.length; i += 3) {
    const [a, b, c] = [points[i], points[i + 1], points[i + 2]];
    const colour = mine[i];
    faces.push({
      corners: [a, b, c],
      middle: new THREE.Vector3().add(a).add(b).add(c).divideScalar(3),
      looks: new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(),
      colour,
      is: (hex) => same(colour, new THREE.Color(hex)),
    });
  }
  return faces;
}

/** A closed piece of a model: how much it holds, less than nothing if its faces look inward, and the room it takes up. */
interface Closed {
  holds: number;
  box: THREE.Box3;
}

/** The closed pieces of a model: faces belong together if they share a corner, and a piece is closed if every side of a face has another face beyond it. */
function closedPieces(geometry: THREE.BufferGeometry): Closed[] {
  const spots: THREE.Vector3[] = [];
  const numbers = new Map<string, number>();
  const all = corners(geometry).map((p) => {
    const key = `${Math.round(p.x * 2000)},${Math.round(p.y * 2000)},${Math.round(p.z * 2000)}`;
    if (!numbers.has(key)) numbers.set(key, spots.push(p) - 1);
    return numbers.get(key)!;
  });
  const { index } = geometry;
  const count = index ? index.count : all.length;
  const above = spots.map((_, i) => i);
  const root = (i: number) => {
    while (above[i] !== i) i = above[i] = above[above[i]];
    return i;
  };
  const faces: [number, number, number][] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => all[index ? index.getX(i + k) : i + k]);
    if (a === b || b === c || c === a) continue;
    faces.push([a, b, c]);
    above[root(a)] = root(b);
    above[root(b)] = root(c);
  }
  const groups = new Map<number, [number, number, number][]>();
  for (const face of faces) {
    const group = groups.get(root(face[0]));
    if (group) group.push(face);
    else groups.set(root(face[0]), [face]);
  }
  return [...groups.values()].flatMap((group) => {
    // Each side is walked one way by its own face and the other way by the next one.
    const sides = new Map<string, number>();
    for (const [a, b, c] of group) {
      for (const [from, to] of [[a, b], [b, c], [c, a]]) {
        const key = from < to ? `${from},${to}` : `${to},${from}`;
        sides.set(key, (sides.get(key) ?? 0) + (from < to ? 1 : -1));
      }
    }
    if ([...sides.values()].some((left) => left !== 0)) return [];
    const box = new THREE.Box3();
    let holds = 0;
    for (const face of group) {
      const [a, b, c] = face.map((i) => spots[i]);
      for (const corner of [a, b, c]) box.expandByPoint(corner);
      holds += a.dot(b.clone().cross(c)) / 6;
    }
    return [{ holds, box }];
  });
}

/**
 * The closed pieces of a model that are inside out: their faces look inward,
 * so a child would see their far side from within and nothing of the near one.
 * Each is told by where it is and how big.
 */
export function insideOutPieces(geometry: THREE.BufferGeometry): string[] {
  const told = (v: THREE.Vector3) => v.toArray().map((n) => n.toFixed(2)).join(", ");
  return closedPieces(geometry)
    .filter(({ holds }) => holds < -1e-6)
    .map(({ box }) => `at (${told(box.getCenter(new THREE.Vector3()))}), ${told(box.getSize(new THREE.Vector3()))} big`);
}

/** Whether a spot, seen from above, is inside a face. */
function holds({ corners: [a, b, c] }: Face, x: number, z: number): boolean {
  const side = (p: THREE.Vector3, q: THREE.Vector3) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
  const [s, t, u] = [side(a, b), side(b, c), side(c, a)];
  return (s >= -1e-9 && t >= -1e-9 && u >= -1e-9) || (s <= 1e-9 && t <= 1e-9 && u <= 1e-9);
}

/** How high a face is over a spot in it. */
function heightIn({ corners: [a], looks }: Face, x: number, z: number): number {
  return a.y - ((x - a.x) * looks.x + (z - a.z) * looks.z) / looks.y;
}

/** The side of the squares that flat paint is sorted by, in metres. */
const PLOT = 4;

/**
 * Looks down on flat paint: gives what is painted at a spot, the topmost coat
 * of it, or null where the ground is bare. The faces are sorted by where they
 * are first, so that it may be asked thousands of times.
 */
export function lookingDownOn(faces: readonly Face[]): (x: number, z: number) => Face | null {
  const plots = new Map<string, Face[]>();
  for (const face of faces) {
    const [xs, zs] = [face.corners.map((c) => c.x), face.corners.map((c) => c.z)];
    for (let i = Math.floor(Math.min(...xs) / PLOT); i <= Math.floor(Math.max(...xs) / PLOT); i++) {
      for (let j = Math.floor(Math.min(...zs) / PLOT); j <= Math.floor(Math.max(...zs) / PLOT); j++) {
        const plot = plots.get(`${i},${j}`);
        if (plot) plot.push(face);
        else plots.set(`${i},${j}`, [face]);
      }
    }
  }
  return (x, z) => {
    let top: Face | null = null;
    let height = -Infinity;
    for (const face of plots.get(`${Math.floor(x / PLOT)},${Math.floor(z / PLOT)}`) ?? []) {
      if (!holds(face, x, z)) continue;
      const here = heightIn(face, x, z);
      if (here > height) [top, height] = [face, here];
    }
    return top;
  };
}

/** A face with every point and direction of it put elsewhere by `to`. */
const moved = (face: Face, to: (p: THREE.Vector3) => THREE.Vector3): Face => ({
  ...face,
  corners: [to(face.corners[0]), to(face.corners[1]), to(face.corners[2])],
  middle: to(face.middle),
  looks: to(face.looks),
});

/** What is seen at a spot (x, y) of what these faces are of by whoever stands before it. */
export function seenFrom(faces: readonly Face[]): (x: number, y: number) => Face | null {
  // What looks at us is laid on its back, and looked down on.
  const over = lookingDownOn(faces.map((face) => moved(face, (p) => new THREE.Vector3(p.x, p.z, -p.y))));
  return (x, y) => over(x, -y);
}

/**
 * How much of the dark of somebody's eyes, with the spark in it, is seen of
 * what there is of it, from 0 to 1: by whoever stands before them, or as many
 * radians to one side of that as each of `turns` says.
 */
export function openEyes(geometry: THREE.BufferGeometry, turns: readonly number[] = [0]): number[] {
  const faces = facesOf(geometry);
  const { min, max } = bounds(faces.filter((face) => face.is(MILO.eye)).flatMap((face) => face.corners));
  // Only what is at the height of the eyes can hide them.
  const level = faces.filter(({ corners: at }) => at.some((p) => p.y >= min.y) && at.some((p) => p.y <= max.y));
  return turns.map((turn) => {
    const turned = level.map((face) => moved(face, (p) => p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), turn)));
    const seen = seenFrom(turned);
    let [all, open] = [0, 0];
    for (const face of turned) {
      if (!face.is(MILO.eye) || face.looks.z <= 0.7) continue;
      const size = new THREE.Triangle(...face.corners).getArea() * face.looks.z;
      const top = seen(face.middle.x, face.middle.y);
      all += size;
      if (top && (top.is(MILO.eye) || top.is("#ffffff"))) open += size;
    }
    return open / all;
  });
}

/** How far towards +z each triangle of a run of corners looks, by the order of its corners (the side that is drawn). */
export function facings(points: readonly THREE.Vector3[]): number[] {
  const looks: number[] = [];
  for (let i = 0; i + 2 < points.length; i += 3) {
    const normal = new THREE.Vector3().subVectors(points[i + 1], points[i]).cross(new THREE.Vector3().subVectors(points[i + 2], points[i]));
    looks.push(normal.normalize().z);
  }
  return looks;
}

/** How many runs of like things there are in a row: red, red, white, red is three. */
export function runs(row: readonly unknown[]): number {
  let count = row.length > 0 ? 1 : 0;
  for (let i = 1; i < row.length; i++) if (row[i] !== row[i - 1]) count++;
  return count;
}

export const UP = new THREE.Vector3(0, 1, 0);
/** A direction on the ground, turned from +z by `yaw` the way a landmark is. */
export const ahead = (yaw: number) => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
/** The right hand of someone who looks at a face that looks out along `facing`. */
export const rightOf = (facing: THREE.Vector3) => new THREE.Vector3().crossVectors(UP, facing).normalize();

/** Where a point of a model is in the world, once the model stands at a place and is turned as a landmark is. */
export const standingAt = (place: { x: number; y: number; z: number; yaw?: number }) => (point: THREE.Vector3) =>
  point
    .clone()
    .applyAxisAngle(UP, place.yaw ?? 0)
    .add(new THREE.Vector3(place.x, place.y, place.z));

/** The underside of a model over a point of the ground. Null where there is nothing of it. */
export function undersideAt(geometry: THREE.BufferGeometry, x: number, z: number): number | null {
  const top = topAt(geometry.clone().scale(1, -1, 1), x, z);
  return top === null ? null : -top;
}

/** The front of a model, the side towards +z, at a point across and up it. Null where there is nothing of it. */
export function frontAt(geometry: THREE.BufferGeometry, x: number, y: number): number | null {
  // Laid on its back, the front of a model is its top.
  return topAt(geometry.clone().rotateX(-Math.PI / 2), x, -y);
}

/** The side of the squares that a model's triangles are sorted by, looked at from in front, in metres. */
const PANE = 0.05;

/**
 * What somebody straight in front of a model sees at (x, y): the colour there,
 * or nothing beside it. The triangles are sorted by where they are first, so
 * that it may be asked thousands of times.
 */
export function inFront(geometry: THREE.BufferGeometry): (x: number, y: number) => string {
  const { position, color } = (geometry.index ? geometry.toNonIndexed() : geometry).attributes;
  const at = position.array;
  const panes = new Map<string, number[]>();
  for (let i = 0; i < at.length; i += 9) {
    const [xs, ys] = [[at[i], at[i + 3], at[i + 6]], [at[i + 1], at[i + 4], at[i + 7]]];
    // A little over the edge, for what is asked right on the border of a square.
    for (let u = Math.floor(Math.min(...xs) / PANE - 1e-4); u <= Math.floor(Math.max(...xs) / PANE + 1e-4); u++) {
      for (let v = Math.floor(Math.min(...ys) / PANE - 1e-4); v <= Math.floor(Math.max(...ys) / PANE + 1e-4); v++) {
        const pane = panes.get(`${u},${v}`);
        if (pane) pane.push(i);
        else panes.set(`${u},${v}`, [i]);
      }
    }
  }
  return (x, y) => {
    let nearest = -Infinity;
    let first = -1;
    for (const i of panes.get(`${Math.floor(x / PANE)},${Math.floor(y / PANE)}`) ?? []) {
      const [ax, bx, cx] = [at[i] - x, at[i + 3] - x, at[i + 6] - x];
      const [ay, by, cy] = [at[i + 1] - y, at[i + 4] - y, at[i + 7] - y];
      // How much of each corner there is at the place looked at: none of them less than nothing inside the triangle.
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      const [a, b, c] = [(bx * cy - cx * by) / area, (cx * ay - ax * cy) / area, (ax * by - bx * ay) / area];
      if (area === 0 || Math.min(a, b, c) < -1e-6) continue;
      const z = a * at[i + 2] + b * at[i + 5] + c * at[i + 8];
      if (z > nearest) [nearest, first] = [z, i / 3];
    }
    return first < 0 ? "" : `#${new THREE.Color().fromBufferAttribute(color, first).getHexString()}`;
  };
}

/** Points measured across and up a face, with the middle of all of them at nought. */
function centred(points: readonly (readonly [number, number])[]): [number, number][] {
  const us = points.map(([u]) => u);
  const vs = points.map(([, v]) => v);
  const middleU = (Math.min(...us) + Math.max(...us)) / 2;
  const middleV = (Math.min(...vs) + Math.max(...vs)) / 2;
  return points.map(([u, v]) => [u - middleU, v - middleV]);
}

/**
 * Whether the ink on a face reads as `text` to someone looking straight at
 * it, their right hand towards `right` and the top of the writing towards
 * `up`: the very marks the pen makes at that size, neither mirrored nor on
 * their side nor upside down.
 */
export function reads(ink: readonly THREE.Vector3[], right: THREE.Vector3, up: THREE.Vector3, text: string, sign: { size: number; weight: number }): boolean {
  if (ink.length === 0) return false;
  const seen = centred(ink.map((p) => [p.dot(right), p.dot(up)] as const));
  const pen = centred(corners(flatGlyph(text, sign.size, sign.weight)).map((p) => [p.x, -p.z] as const));
  const within = (a: readonly [number, number][], b: readonly [number, number][]) => a.every(([u, v]) => b.some(([s, t]) => Math.abs(u - s) < 0.004 && Math.abs(v - t) < 0.004));
  return within(seen, pen) && within(pen, seen);
}

/** Where the pen goes in a piece of writing that stands up and is read from the south, its middle at nothing: all along the middle of every stroke of it, and near both edges. `weight` is half the width of a stroke. */
export function penOf(text: string, { size, weight, space }: { size: number; weight: number; space?: number }): { x: number; y: number }[] {
  const strokes = glyphStrokes(text, space);
  const across = strokes.flat().map(([x]) => x);
  const centre = (Math.min(...across) + Math.max(...across)) / 2;
  return strokes.flatMap((stroke) =>
    stroke.slice(1).flatMap(([bx, by], i) => {
      const [ax, ay] = stroke[i];
      const long = Math.hypot(bx - ax, by - ay);
      const [sideX, sideY] = [((ay - by) / long) * weight, ((bx - ax) / long) * weight];
      return [0.15, 0.5, 0.85].flatMap((share) => [-0.6, 0, 0.6].map((side) => ({ x: (ax + (bx - ax) * share - centre) * size + sideX * side, y: (ay + (by - ay) * share) * size + sideY * side })));
    }),
  );
}

/** Whether there is ink at a point, seen straight from the front. */
export const inkOn = (ink: readonly Face[]) => (x: number, y: number) =>
  ink.some(({ corners: [a, b, c] }) => {
    const across = (p: THREE.Vector3, q: THREE.Vector3) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
    const [s, t, u] = [across(a, b), across(b, c), across(c, a)];
    return Math.min(s, t, u) >= -1e-6 || Math.max(s, t, u) <= 1e-6;
  });

/**
 * Looks at a model from so many places all round it and above it, and tells
 * where one meets the back of something first: a face is drawn on one side
 * only, and there one would look right through it.
 */
export function holes(geometry: THREE.BufferGeometry, places: number): string[] {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const faces = facesOf(geometry);
  const { min, max } = bounds(corners(geometry));
  const [middle, size] = [min.clone().add(max).multiplyScalar(0.5), max.clone().sub(min)];
  const ray = new THREE.Raycaster();
  const found: string[] = [];
  const far = size.length();
  const seed = Math.sqrt(2);
  for (let i = 0; i < places; i++) {
    // Spread evenly over the directions of the upper half of the sky, and over the model.
    const [turn, up] = [i * 2.39996, ((i * seed) % 1) ** 1.6 * 1.35];
    const way = new THREE.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    const aim = new THREE.Vector3(middle.x + (((i * 0.7549) % 1) - 0.5) * size.x * 0.9, min.y + 0.4 + ((i * 0.5698) % 1) * (size.y - 0.4), middle.z + (((i * 0.3247) % 1) - 0.5) * size.z * 0.9);
    ray.set(aim.clone().addScaledVector(way, far), way.clone().negate());
    const hits = ray.intersectObject(mesh);
    // A sheet of cloth has both its sides at one place.
    if (hits.length && !hits.some((hit) => hit.distance < hits[0].distance + 1e-3 && faces[hit.faceIndex!].looks.dot(way) > -1e-3)) found.push(hits[0].point.toArray().map((v) => v.toFixed(1)).join(" "));
  }
  return found;
}

/** The nearest two things may be and still count as touching, in metres: paint lies this far off a wall. */
const TOUCH = 0.03;

interface Piece {
  box: THREE.Box3;
  corners: THREE.Vector3[];
  faces: THREE.Triangle[];
}

/** The separate closed or open shapes a model is put together from: faces that share a corner belong to one. */
function pieces(geometry: THREE.BufferGeometry): Piece[] {
  const points = corners(geometry.index ? geometry.toNonIndexed() : geometry);
  const key = (p: THREE.Vector3) => `${Math.round(p.x * 1e3)} ${Math.round(p.y * 1e3)} ${Math.round(p.z * 1e3)}`;
  const firstFace = new Map<string, number>();
  const groups = joined(points.length / 3);
  points.forEach((p, i) => {
    const [name, face] = [key(p), Math.floor(i / 3)];
    const other = firstFace.get(name);
    if (other === undefined) firstFace.set(name, face);
    else groups.join(other, face);
  });
  const found = new Map<number, Piece>();
  for (let i = 0; i < points.length; i += 3) {
    const of = groups.of(i / 3);
    const piece = found.get(of) ?? { box: new THREE.Box3(), corners: [], faces: [] };
    found.set(of, piece);
    const [a, b, c] = points.slice(i, i + 3);
    piece.faces.push(new THREE.Triangle(a, b, c));
    piece.corners.push(a, b, c);
    for (const p of [a, b, c]) piece.box.expandByPoint(p);
  }
  return [...found.values()];
}

/** Keeps count of which of many things have been joined to one another. */
function joined(many: number) {
  const parent = Array.from({ length: many }, (_, i) => i);
  const of = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  return { of, join: (a: number, b: number) => void (parent[of(a)] = of(b)) };
}

/** Whether one shape is on, in or through another. */
function touches(a: Piece, b: Piece): boolean {
  const near = new THREE.Vector3();
  const ray = new THREE.Ray();
  const skew = new THREE.Vector3(0.137, 0.981, 0.139).normalize();
  const reachOf = (piece: Piece) => piece.box.clone().expandByScalar(TOUCH);
  const reaches = (one: Piece, other: Piece) => {
    const box = reachOf(other);
    const close = one.corners.filter((p) => box.containsPoint(p));
    if (close.some((p) => other.faces.some((face) => face.closestPointToPoint(p, near).distanceTo(p) < TOUCH))) return true;
    // An edge may go in at one side and come out at another, with no corner anywhere near.
    for (const { a: from, b: to, c: last } of one.faces) {
      for (const [start, end] of [[from, to], [to, last], [last, from]]) {
        const long = start.distanceTo(end);
        if (long < 1e-6) continue;
        ray.set(start, end.clone().sub(start).divideScalar(long));
        if (!ray.intersectsBox(box)) continue;
        for (const face of other.faces) if (ray.intersectTriangle(face.a, face.b, face.c, false, near) && near.distanceTo(start) <= long) return true;
      }
    }
    // Wholly inside it: whoever looks out through its skin meets that an odd number of times.
    const [inside] = close;
    if (!inside) return false;
    ray.set(inside, skew);
    return other.faces.filter((face) => ray.intersectTriangle(face.a, face.b, face.c, false, near)).length % 2 === 1;
  };
  return reaches(a, b) || reaches(b, a);
}

/** The parts of a model that hang in the air: they touch nothing that stands on the floor. By default the floor is level, at nought. */
export function floating(geometry: THREE.BufferGeometry, floor: (x: number, z: number) => number = () => 0): string[] {
  const all = pieces(geometry);
  const groups = joined(all.length);
  for (let i = 0; i < all.length; i++) {
    const box = all[i].box.clone().expandByScalar(TOUCH);
    for (let j = 0; j < i; j++) if (groups.of(i) !== groups.of(j) && box.intersectsBox(all[j].box) && touches(all[i], all[j])) groups.join(i, j);
  }
  const standing = new Set(all.flatMap((piece, i) => (piece.corners.some((p) => p.y < floor(p.x, p.z) + TOUCH) ? [groups.of(i)] : [])));
  const middle = new THREE.Vector3();
  return all.flatMap((piece, i) => (standing.has(groups.of(i)) ? [] : [piece.box.getCenter(middle).toArray().map((v) => v.toFixed(2)).join(" ")]));
}

/** How much of a level slice through a shape is inside of it, at a height, in square metres. `points` are its corners, three to a face; where two parts of it lie in one another it counts twice. */
function sliceOf(points: readonly THREE.Vector3[], height: number): number {
  let area = 0;
  for (let i = 0; i + 2 < points.length; i += 3) {
    /** Where the face is cut on its way up through the slice, and where on its way down. */
    let [up, down]: (Pick<THREE.Vector3, "x" | "z"> | null)[] = [null, null];
    for (let k = 0; k < 3; k++) {
      const [from, to] = [points[i + k], points[i + ((k + 1) % 3)]];
      if (from.y < height === to.y < height) continue;
      const share = (height - from.y) / (to.y - from.y);
      const cut = { x: from.x + share * (to.x - from.x), z: from.z + share * (to.z - from.z) };
      if (from.y < height) up = cut;
      else down = cut;
    }
    if (up && down) area += (up.x * down.z - down.x * up.z) / 2;
  }
  return Math.abs(area);
}

/** How high somebody's belly is off the ground: from there on up they are at least half as big round as they are at their biggest. */
export function bellyOf(geometry: THREE.BufferGeometry): number {
  const points = corners(geometry.index ? geometry.toNonIndexed() : geometry);
  const { min, max } = bounds(points);
  // Up to where their neck is.
  const slices = Array.from({ length: 28 }, (_, i) => min.y + ((i + 0.5) / 40) * (max.y - min.y)).map((height) => ({ height, big: sliceOf(points, height) }));
  const most = Math.max(...slices.map(({ big }) => big));
  return slices.find(({ big }) => big >= most / 2)!.height;
}
