/**
 * What grows and lies about at Lantern Fair: round lime trees, tall poplars
 * and small trees full of blossom with lanterns hung in them, bushes, stones,
 * grass and evening flowers. Each kind is built once and drawn many times.
 */
import * as THREE from "three";
import { BUSH_SIZE, TREE_SIZE, type TreeKind } from "@/game/world/funfair/scenery";
import { at, ball, cone, cylinder, faceted, merge, paint, paintGradient, part, rod, swayByHeight, turned, twoSided, type Triangle, type Vec3 } from "../../lib/geometry";
import { built, lantern, type Built } from "./kit";
import { CREAM, WOOD } from "./palette";

/** Bright and shaded leaves, before the tree's own colour is laid over them: the light still comes from above. */
const LIGHT = "#ffffff";
const SHADE = "#a7abc6";
const SWAY = 0.045;

const leaves = (geometry: THREE.BufferGeometry, transform: Parameters<typeof at>[1], low = SHADE) => paintGradient(at(geometry, transform), low, LIGHT, 1, SWAY);

export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  const { trunk, reach, height } = TREE_SIZE[kind];
  if (kind === "poplar") {
    // One tall flame of leaves, with a bulge or two so that it looks grown and not turned on a lathe.
    const outline = [[0, 1.45], [0.52, 1.75], [0.86, 2.7], [1, 3.7], [0.84, 4.9], [0.55, 6.2], [0.24, 7.2], [0, 7.8]].map(([out, up]): [number, number] => [out * reach * 0.92, (up / 7.8) * height]);
    return merge([
      paintGradient(at(cylinder(0.13, trunk, 2.1, 7, true), { p: [0, 0.8, 0] }), WOOD.dark, WOOD.deep),
      leaves(turned(outline, 9), {}),
      ...[[0.42, 2.9, 0.6], [2.5, 3.5, 0.62], [4.5, 2.8, 0.6]].map(([angle, up, size]) => leaves(ball(size, 1), { p: [Math.cos(angle) * (reach - size) * 0.96, (up / 7.8) * height, Math.sin(angle) * (reach - size) * 0.96], s: [1, 1.5, 1] })),
    ]);
  }
  if (kind === "blossom") {
    const clouds: [number, number, number, number][] = [[0, 0.02, height - 0.94, 0.94], [0.3, reach - 0.86, 2.38, 0.86], [1.9, reach - 0.82, 2.58, 0.82], [3.4, reach - 0.86, 2.36, 0.86], [4.9, reach - 0.82, 2.56, 0.82]];
    return merge([
      paintGradient(at(cylinder(0.13, trunk, 1.7, 6, true), { p: [0, 0.6, 0] }), WOOD.dark, WOOD.deep),
      ...[0.3, 2.4, 4.4].map((angle) => part(rod([0, 1.25, 0], [Math.cos(angle) * 0.85, 2.25, Math.sin(angle) * 0.85], 0.075, 4), WOOD.deep)),
      ...clouds.map(([angle, out, up, size]) => leaves(ball(size, 1), { p: [Math.cos(angle) * out, up, Math.sin(angle) * out], r: [angle, up, 0], s: [1, 0.92, 1] }, "#cfa9d6")),
    ]);
  }
  const top = height - 1.5;
  return merge([
    paintGradient(at(cylinder(0.2, trunk, 2.5, 8, true), { p: [0, 1.0, 0] }), WOOD.dark, WOOD.deep),
    leaves(ball(1.5, 1), { p: [0, top, 0], s: [1.12, 1, 1.12] }),
    ...[0.5, 2.1, 3.65, 5.2].map((angle, i) => leaves(ball(1.06, 1), { p: [Math.cos(angle) * (reach - 1.06), top - 0.8 + (i % 2) * 0.4, Math.sin(angle) * (reach - 1.06)], r: [angle, 0, 0.4] })),
  ]);
}

/** Three little lanterns hung in a blossom tree, on strings that come out of its flowers. */
export function buildTreeLights(): Built {
  const strings: THREE.BufferGeometry[] = [];
  const lamps = ([[0.95, 1.12, "gold"], [3.45, 1.08, "rose"], [4.7, 1.1, "aqua"]] as const).flatMap(([angle, out, tone]) => {
    const place: Vec3 = [Math.cos(angle) * out, 2.02, Math.sin(angle) * out];
    strings.push(part(rod([place[0], 2.45, place[2]], place, 0.014, 3), WOOD.dark));
    return lantern("round", tone, 0.36, 6).map((g) => at(g, { p: place }));
  });
  return built(strings, lamps);
}

/** A round bush with a few pale flowers on it. */
export function buildBush(): THREE.BufferGeometry {
  const { reach, height } = BUSH_SIZE;
  const parts = [
    paintGradient(at(ball(0.72, 1), { p: [0, height * 0.42, 0], s: [1, (height * 0.56) / 0.72, 1] }), SHADE, LIGHT, 1, 0.03),
    ...[0.4, 2.5, 4.5].map((angle) => paintGradient(at(ball(0.48, 0), { p: [Math.cos(angle) * (reach - 0.48), 0.25, Math.sin(angle) * (reach - 0.48)], s: [1, 0.78, 1] }), SHADE, LIGHT, 1, 0.02)),
  ];
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const out = 0.16 + (i / 7) * 0.5;
    const up = height * 0.42 + Math.sqrt(Math.max(0, 1 - (out / 0.72) ** 2)) * height * 0.555;
    parts.push(part(ball(0.07, 0), i % 2 ? "#ffd9e6" : CREAM, { p: [Math.cos(angle) * out, Math.min(up, height - 0.07), Math.sin(angle) * out] }));
  }
  return merge(parts);
}

/** A boulder: one across from its middle, half of it under the ground. */
export const buildRock = (): THREE.BufferGeometry => paintGradient(at(faceted(ball(1, 1)), { r: [0.5, 0.2, 0.6] }), "#c9c9d6", LIGHT, 1);

export const buildPebble = (): THREE.BufferGeometry => paint(faceted(ball(1, 0)), LIGHT, 1);

/** Blades of grass that lean outwards from one root. */
function blades(count: number, tall: number, wide: number, lean: number): Triangle[] {
  return Array.from({ length: count }, (_, i): Triangle => {
    const angle = i * 2.4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const up = tall * (0.8 + (i % 3) * 0.16);
    return [
      [cos * 0.05 - sin * wide, 0, sin * 0.05 + cos * wide],
      [cos * 0.05 + sin * wide, 0, sin * 0.05 - cos * wide],
      [cos * lean, up, sin * lean],
    ];
  });
}

/** A tuft of long grass, blowing. */
export const buildTuft = (): THREE.BufferGeometry => swayByHeight(paintGradient(twoSided(blades(7, 0.46, 0.05, 0.26)), "#b9bdd0", LIGHT, 1), 0.15);

/** A clump of three evening flowers, their heads open to the sky, over a few blades. The heads take the colour they are given. */
export function buildFlower(): THREE.BufferGeometry {
  const heads = ([[0.12, 0.44, 0.06], [-0.13, 0.36, 0.03], [0.0, 0.3, -0.15]] as const).flatMap(([x, y, z], k) => {
    const petals = Array.from({ length: 5 }, (_, i): Triangle => {
      const [a, b] = [(i / 5) * Math.PI * 2 + k, ((i + 0.9) / 5) * Math.PI * 2 + k];
      return [[x, y - 0.02, z], [x + Math.cos(b) * 0.105, y + 0.045, z + Math.sin(b) * 0.105], [x + Math.cos(a) * 0.105, y + 0.045, z + Math.sin(a) * 0.105]];
    });
    return [paint(twoSided(petals), LIGHT, 1), part(cone(0.034, 0.05, 4), "#ffcf4a", { p: [x, y + 0.02, z] }), part(rod([x * 0.3, 0, z * 0.3], [x, y - 0.02, z], 0.012, 3), "#5fae6d")];
  });
  return swayByHeight(merge([...heads, paint(twoSided(blades(5, 0.22, 0.035, 0.16)), "#6cbb70")]), 0.1);
}
