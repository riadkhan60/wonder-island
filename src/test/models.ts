/**
 * Measuring painted models in tests: their corners, how far they reach, what
 * they are painted with, how their faces lie, and whether the writing on
 * them reads the right way round.
 */
import * as THREE from "three";
import { expect } from "vitest";
import { topAt } from "@/components/canvas/lib/geometry";
import { flatGlyph } from "@/components/canvas/minigames/glyphs";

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
