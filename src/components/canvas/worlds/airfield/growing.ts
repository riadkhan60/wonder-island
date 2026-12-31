/**
 * What grows and lies about at Skylark Airfield: pines, oaks and birches,
 * rose bushes, stones, grass and meadow flowers. Each kind is built once and
 * drawn many times, in white and grey where it takes a colour of its own.
 */
import * as THREE from "three";
import { BUSH_SIZE, TREE_SIZE, type TreeKind } from "@/game/world/airfield/scenery";
import { at, ball, cylinder, faceted, leafy, madeOf, merge, paint, paintGradient, part, skin, swayByHeight, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { rail, type Geo } from "./kit";
import { BARK, PAINT } from "./palette";

const { cos, sin, PI } = Math;

/** Bright and shaded leaves, before the tree's own colour is laid over them: the light comes from above. */
const LIGHT = "#ffffff";
const SHADE = "#a3b8ae";
const SWAY = 0.04;

const leaves = (geometry: Geo, transform: Parameters<typeof at>[1] = {}, made: "crown" | "needle" = "crown") => madeOf(paintGradient(at(geometry, transform), SHADE, LIGHT, 1, SWAY), made);

/** One tier of a pine, unpainted: branches that end in points and hang down a little. */
export function pineShape(radius: number, height: number, points: number, turn: number): Geo {
  const [positions, indices]: number[][] = [[], []];
  const many = points * 2;
  positions.push(0, height, 0);
  for (let i = 0; i < many; i++) {
    const angle = turn + (i / many) * PI * 2;
    const far = i % 2 ? radius * 0.8 : radius;
    positions.push(sin(angle) * far, i % 2 ? height * 0.06 : -height * 0.1, cos(angle) * far);
  }
  positions.push(0, height * 0.3, 0);
  for (let i = 0; i < many; i++) {
    const [a, b] = [1 + i, 1 + ((i + 1) % many)];
    indices.push(0, a, b, many + 1, b, a);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return faceted(geometry);
}

/** A dark mark on the white bark of a birch, flat on one of the sides of its trunk. */
function mark(side: number, sides: number, y: number, wide: number, tall: number, radius: number): Geo {
  const angle = ((side + 0.5) / sides) * PI * 2;
  // The middle of a flat side is nearer to the middle of the trunk than its corners are.
  const out = radius * cos(PI / sides) + 0.008;
  const spot = (along: number, up: number): Vec3 => [sin(angle) * out + cos(angle) * along, y + up, cos(angle) * out - sin(angle) * along];
  return part(skin([[spot(-wide, -tall), spot(wide, -tall)], [spot(-wide * 0.7, tall), spot(wide * 0.7, tall)]], true), BARK.mark);
}

function buildPine(): Geo {
  const { trunk, reach, height } = TREE_SIZE.pine;
  return merge([
    paint(at(cylinder(trunk * 0.62, trunk, 2.95, 7, true), { p: [0, 1.125, 0] }), BARK.pine),
    // Five tiers of branches, each smaller than the one under it and begun inside it.
    ...([[1, 1.72, 1.95, 8], [0.85, 2.87, 1.85, 7], [0.68, 3.97, 1.7, 7], [0.5, 5.02, 1.5, 6], [0.31, 6.05, height - 6.05, 5]] as const).map(([wide, from, high, points], i) => leaves(pineShape(reach * wide, high, points, i * 0.55), { p: [0, from, 0] }, "needle")),
  ]);
}

function buildOak(): Geo {
  const { trunk, reach, height } = TREE_SIZE.oak;
  const round = 1.12;
  return merge([
    paint(at(cylinder(0.22, trunk, 2.7, 8, true), { p: [0, 1.0, 0] }), BARK.oak),
    ...[0.6, 2.7, 4.8].map((angle) => rail([0, 1.5, 0], [cos(angle) * 0.95, 2.7, sin(angle) * 0.95], 0.12, BARK.oak)),
    leaves(ball(1.5, 1), { p: [0, height - 1.32, 0], s: [1.05, 0.88, 1.05] }),
    // Four big boughs all round, none quite as high as the next.
    ...[0.55, 2.05, 3.7, 5.3].map((angle, i) => leaves(ball(round, 1), { p: [cos(angle) * (reach - round), 2.98 + (i % 2) * 0.3, sin(angle) * (reach - round)], r: [angle, i, 0], s: [1, 0.86, 1] })),
  ]);
}

function buildBirch(): Geo {
  const { trunk, reach, height } = TREE_SIZE.birch;
  const sides = 6;
  /** How thick the trunk is so high up. */
  const thick = (y: number) => trunk + (0.06 - trunk) * (y / 4.8);
  return merge([
    part(turned([[thick(-0.35), -0.35], [thick(2.2), 2.2], [0.06, 4.8]], sides), BARK.birch),
    ...([[0, 0.35, 0.075], [2, 0.75, 0.06], [4, 0.55, 0.055], [1, 1.1, 0.065], [3, 1.4, 0.05], [5, 1.65, 0.06], [0, 1.85, 0.045]] as const).map(([side, y, wide]) => mark(side, sides, y, wide, 0.035, thick(y + 0.035))),
    // A slim crown, taller than it is wide, with three smaller ones that hang about it like drops, each lower than the last.
    leaves(ball(0.92, 1), { p: [0, height - 1.62, 0], s: [1, 1.76, 1] }),
    ...[0.4, 2.6, 4.6].map((angle, i) => leaves(ball(0.6, 1), { p: [cos(angle) * (reach - 0.6), 3.65 - i * 0.42, sin(angle) * (reach - 0.6)], s: [1, 1.4, 1] })),
  ]);
}

export function buildTree(kind: TreeKind): Geo {
  if (kind === "pine") return buildPine();
  return kind === "oak" ? buildOak() : buildBirch();
}

/** A bush of wild roses. */
export function buildBush(): Geo {
  const { reach, height } = BUSH_SIZE;
  const [round, middle] = [0.7, 0.42];
  const parts = [
    leaves(ball(round, 1), { p: [0, height * middle, 0], s: [1, (height * (1 - middle)) / round, 1] }),
    ...[0.3, 2.3, 4.4].map((angle, i) => leaves(ball(0.46, 0), { p: [cos(angle) * (reach - 0.46), 0.2 + i * 0.04, sin(angle) * (reach - 0.46)], r: [i, angle, 0], s: [1, 0.86, 1] })),
  ];
  // The roses sit on the leaves, each with a cream heart.
  for (let i = 0; i < 8; i++) {
    const [turn, up] = [i * 2.4, 0.25 + (i / 8) * 1.1];
    const way = new THREE.Vector3(cos(turn) * cos(up), sin(up), sin(turn) * cos(up));
    const p: Vec3 = [way.x * round * 0.99, height * middle + way.y * height * (1 - middle) * 0.985, way.z * round * 0.99];
    const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way));
    parts.push(part(cylinder(0, 0.1, 0.05, 5, true), i % 3 ? BARK.rose : BARK.roseLight, { p, r: [x, y, z] }));
  }
  return leafy(merge(parts));
}

/** A boulder: one across from its middle, half of it under the ground. */
export const buildRock = (): Geo => madeOf(paintGradient(at(faceted(ball(1, 1)), { r: [0.9, 0.4, 0.2] }), "#c4c6cd", LIGHT, 1), "rock");

export const buildPebble = (): Geo => madeOf(paint(faceted(ball(1, 0)), LIGHT, 1), "rock");

/** Blades of grass that lean outwards from one root. */
function blades(count: number, tall: number, wide: number, lean: number): Triangle[] {
  return Array.from({ length: count }, (_, i): Triangle => {
    const angle = i * 2.4;
    const [c, s] = [cos(angle), sin(angle)];
    const up = tall * (0.78 + (i % 3) * 0.17);
    return [
      [c * 0.05 - s * wide, 0, s * 0.05 + c * wide],
      [c * 0.05 + s * wide, 0, s * 0.05 - c * wide],
      [c * lean, up, s * lean],
    ];
  });
}

/** A tuft of long meadow grass, blowing. */
export const buildTuft = (): Geo => swayByHeight(madeOf(paintGradient(twoSided(blades(8, 0.52, 0.045, 0.24)), "#b4c4a8", LIGHT, 1), "blade"), 0.17);

/** A clump of three meadow flowers over a few blades. The heads take the colour they are given, and look up. */
export function buildFlower(): Geo {
  const heads = ([[0.13, 0.47, 0.05], [-0.12, 0.38, 0.06], [0.01, 0.31, -0.15]] as const).flatMap(([x, y, z], k) => {
    const stem: Triangle = [[x * 0.3 - 0.02, 0, z * 0.3], [x * 0.3 + 0.02, 0, z * 0.3], [x, y, z]];
    return [
      madeOf(paint(at(cylinder(0, 0.115, 0.045, 6, true), { p: [x, y, z], r: [0.18, k, 0] }), LIGHT, 1), "petal"),
      madeOf(part(cylinder(0, 0.042, 0.05, 4, true), PAINT.lamp, { p: [x, y + 0.028, z] }), "petal"),
      paint(twoSided([stem]), "#5cae52"),
    ];
  });
  return swayByHeight(merge([...heads, paint(twoSided(blades(4, 0.22, 0.035, 0.16)), "#69bb55")]), 0.12);
}
