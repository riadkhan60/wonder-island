/**
 * What the buildings of Skylark Airfield are put together from: walls that go
 * round an outline with soft corners, bands of window glass, round windows,
 * doors and railings. Everything looks along +z and is painted. No React in
 * here: only shapes.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Point3 } from "@/game/world/types";
import { archShape, at, ball, box, cylinder, disc, extrude, paintGradient, part, rod, torus, type Vec3 } from "../../lib/geometry";
import { flatGlyph } from "../../minigames/glyphs";
import { PAINT } from "./palette";

export type Geo = THREE.BufferGeometry;

/** Puts parts somewhere, all of them alike. */
export const put = (parts: Geo[], x: number, y: number, z: number, yaw = 0): Geo[] => parts.map((g) => at(g, { p: [x, y, z], r: [0, yaw, 0] }));

/** A model set down where it stands on the map, looking the way it looks. */
export const stood = (model: Geo, place: Point3 & { yaw?: number }): Geo => at(model, { p: [place.x, place.y, place.z], r: [0, place.yaw ?? 0, 0] });

/** One smooth skin out of faces that only touch: corners in the same place become one, and are lit as one. */
export function smooth(geometry: Geo): Geo {
  const bare = new THREE.BufferGeometry();
  bare.setAttribute("position", geometry.attributes.position);
  bare.setIndex(geometry.index);
  const joined = mergeVertices(bare, 1e-4);
  const index = joined.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (a !== b && b !== c && c !== a) kept.push(a, b, c);
  }
  joined.setIndex(kept);
  joined.computeVertexNormals();
  return joined;
}

// ---------------------------------------------------------------------------
// Walls round an outline
// ---------------------------------------------------------------------------

/** One point of an outline on the ground, and the way a wall looks there. */
export interface Rim {
  x: number;
  z: number;
  outX: number;
  outZ: number;
}

/** A rectangle with round corners, seen from above: from the middle of its corner radii at the front, round by the right. */
export function roundedRect(halfWide: number, halfDeep: number, corner: number, steps = 4): Rim[] {
  const rims: Rim[] = [];
  for (const [quarter, [sideX, sideZ]] of ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).entries()) {
    for (let j = 0; j <= steps; j++) {
      const angle = ((quarter + j / steps) * Math.PI) / 2;
      const [outX, outZ] = [Math.sin(angle), Math.cos(angle)];
      rims.push({ x: sideX * (halfWide - corner) + outX * corner, z: sideZ * (halfDeep - corner) + outZ * corner, outX, outZ });
    }
  }
  return rims;
}

function surface(positions: number[], normals: number[], indices: number[]): Geo {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** A wall all round an outline from one height to another, `grow` metres outside it. */
export function wall(outline: readonly Rim[], from: number, to: number, grow = 0): Geo {
  const [positions, normals, indices]: number[][] = [[], [], []];
  outline.forEach(({ x, z, outX, outZ }, i) => {
    for (const y of [from, to]) {
      positions.push(x + outX * grow, y, z + outZ * grow);
      normals.push(outX, 0, outZ);
    }
    const [a, b] = [i * 2, ((i + 1) % outline.length) * 2];
    indices.push(a, b, b + 1, a, b + 1, a + 1);
  });
  return surface(positions, normals, indices);
}

/** A flat lid over an outline, seen from above, or from below. */
export function lid(outline: readonly Rim[], y: number, grow = 0, faces: "up" | "down" = "up"): Geo {
  const [positions, normals, indices]: number[][] = [[], [], []];
  for (const { x, z, outX, outZ } of outline) {
    positions.push(x + outX * grow, y, z + outZ * grow);
    normals.push(0, faces === "up" ? 1 : -1, 0);
  }
  for (let i = 1; i + 1 < outline.length; i++) indices.push(0, ...(faces === "up" ? [i, i + 1] : [i + 1, i]));
  return surface(positions, normals, indices);
}

/** A slab: a wall with a lid on it and one under it, in one colour or with another on top. */
export const slab = (outline: readonly Rim[], from: number, to: number, grow: number, colour: string, top = colour): Geo[] => [
  part(wall(outline, from, to, grow), colour),
  part(lid(outline, to, grow), top),
  part(lid(outline, from, grow, "down"), colour),
];

/** Window glass: paler towards the top, where the sky is in it. */
export const glazed = (geometry: Geo): Geo => paintGradient(geometry, PAINT.glass, PAINT.glassHigh);

/** So far along an outline from its first point: where that is, and the way a wall looks there. */
export function alongRim(outline: readonly Rim[], far: number): Rim {
  let left = far;
  for (let i = 0; ; i = (i + 1) % outline.length) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= long) {
      const t = long > 0 ? left / long : 0;
      const mix = (from: number, to: number) => from + (to - from) * t;
      const [outX, outZ] = [mix(a.outX, b.outX), mix(a.outZ, b.outZ)];
      const size = Math.hypot(outX, outZ);
      return { x: mix(a.x, b.x), z: mix(a.z, b.z), outX: outX / size, outZ: outZ / size };
    }
    left -= long;
  }
}

export const lengthOf = (outline: readonly Rim[]): number => outline.reduce((sum, a, i) => sum + Math.hypot(outline[(i + 1) % outline.length].x - a.x, outline[(i + 1) % outline.length].z - a.z), 0);

/** Glass all round a house between two heights, with slim upright bars about `apart` metres from each other and a ledge above and below. */
export function windowBand(outline: readonly Rim[], from: number, to: number, apart: number, frame: string): Geo[] {
  const round = lengthOf(outline);
  const bars = Math.round(round / apart);
  return [
    glazed(wall(outline, from, to, 0.03)),
    ...[from, to].flatMap((y) => slab(outline, y - 0.05, y + 0.05, 0.08, frame)),
    ...Array.from({ length: bars }, (_, i) => {
      const { x, z, outX, outZ } = alongRim(outline, ((i + 0.5) / bars) * round);
      return part(box(0.1, to - from, 0.08), frame, { p: [x + outX * 0.03, (from + to) / 2, z + outZ * 0.03], r: [0, Math.atan2(outX, outZ), 0] });
    }),
  ];
}

// ---------------------------------------------------------------------------
// Windows, doors and railings
// ---------------------------------------------------------------------------

/** A round window in its frame. */
export const porthole = (radius: number, frame: string): Geo[] => [
  glazed(disc(radius, 12).rotateX(Math.PI / 2).translate(0, 0, 0.03)),
  part(torus(radius, Math.max(0.035, radius * 0.2), 12, 4), frame, { p: [0, 0, 0.02] }),
];

/** A door with a round top, its foot on the origin: a frame that reaches `deep` metres back, a leaf with a round window in it, and a knob. */
export function door(wide: number, tall: number, frame: string, leaf: string, deep = 0.2): Geo[] {
  const half = wide / 2;
  return [
    part(extrude(archShape(half + 0.12, tall + 0.12), deep, 0, 6), frame, { p: [0, 0, -deep / 2] }),
    part(extrude(archShape(half, tall), 0.08, 0, 6), leaf, { p: [0, 0, 0.02] }),
    ...put(porthole(wide * 0.2, frame), 0, tall - half, 0.05),
    part(ball(0.06, 1), PAINT.cream, { p: [half * 0.68, tall * 0.42, 0.1] }),
  ];
}

/** A round railing: posts and two bars, its foot at the origin's height. */
export function railing(radius: number, posts: number, high: number, colour: string): Geo[] {
  return [
    // The rails bend at every post, and once between two of them: an even number of posts puts one of them on each bend.
    ...[0.55, 1].map((share) => part(torus(radius, 0.04, posts * 2, 3), colour, { p: [0, high * share, 0], r: [Math.PI / 2, 0, 0] })),
    ...Array.from({ length: posts }, (_, i) => {
      const angle = (i / posts) * Math.PI * 2;
      // A post is open at its top, and thin enough to end inside the rail.
      return part(cylinder(0.03, 0.03, high, 4, true), colour, { p: [Math.sin(angle) * (radius + 0.01), high / 2, Math.cos(angle) * (radius + 0.01)] });
    }),
  ];
}

/** What is written on a sign, how tall its letters are, and half the width of a stroke. */
export interface Writing {
  text: string;
  size: number;
  weight: number;
}

/** A word in capitals on a board with a coloured edge, looking along +z, the middle of its face at the origin. */
export function sign({ text, size, weight }: Writing, colours: { ink: string; face: string; edge: string }, margin: number): Geo[] {
  const word = flatGlyph(text, size, weight).rotateX(Math.PI / 2);
  word.computeBoundingBox();
  const { min, max } = word.boundingBox!;
  const [wide, tall] = [max.x - min.x + margin * 2, max.y - min.y + margin * 2];
  return [
    part(box(wide + 0.14, tall + 0.14, 0.08), colours.edge, { p: [0, 0, -0.06] }),
    part(box(wide, tall, 0.08), colours.face, { p: [0, 0, -0.04] }),
    part(word, colours.ink, { p: [-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0.012] }),
  ];
}

/** A rope or a rail from one point to another, open at both ends, where it runs into something else. */
export function rail(from: Vec3, to: Vec3, radius: number, colour: string): Geo {
  const way = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
  const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  return part(cylinder(radius, radius, way.length() + radius, 4, true), colour, { p: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], r: [x, y, z] });
}

/** A slim bar from one point to another. */
export const bar = (from: Vec3, to: Vec3, radius: number, colour: string, sides = 5): Geo => part(rod(from, to, radius, sides), colour);
