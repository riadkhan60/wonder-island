/**
 * What grows and lies about in the park of Storybook Castle, as painted
 * geometries: broad oaks, tall poplars and the apple trees of the orchard,
 * bushes with and without roses, boulders and pebbles, long grass and wild
 * flowers. Each is drawn many times over, in the colour its place gives it.
 * Nothing here knows about React.
 */
import type * as THREE from "three";
import { BUSH_SIZE, TREE_SIZE, type TreeKind } from "@/game/world/castle/scenery";
import { at, ball, cone, cylinder, faceted, leafy, madeOf, merge, paint, paintGradient, part, rod, swayByHeight, twoSided, type Triangle } from "../../lib/geometry";
import { WOOD } from "../../lib/palette";
import { BUSHES, FRUIT } from "./palette";
import { withShade } from "./shade";

/** Things that take their colour from the instance are painted in greys: white where it shows fully, darker in its own shade. */
const LIGHT = "#ffffff";
const SHADE = "#b0b0b0";
/** How far a crown moves in the breeze: it is a mild afternoon. */
const SWAY = 0.05;

/** A round of leaves, darker underneath. */
const leaves = (radius: number, detail: number, p: [number, number, number], s: [number, number, number] = [1, 1, 1]) => madeOf(paintGradient(at(ball(radius, detail), { p, s }), SHADE, LIGHT, 1, SWAY), "crown");

const trunkOf = (thin: number, thick: number, tall: number) => paintGradient(at(cylinder(thin, thick, tall + 0.3, 7, true), { p: [0, tall / 2 - 0.15, 0] }), WOOD.trunkDark, WOOD.trunk);

/** What sways: the rounds of leaves of a crown or a bush, each as fine as asked for. The sun gets coarser ones, whose corners lie on the round of the finer. */
type Crown = (detail: 0 | 1) => THREE.BufferGeometry[];

/** A tree: a broad oak, a poplar like a feather stood on end, or an apple tree with apples in it. The sun sees only its trunk and a simpler crown. */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  const { trunk, reach, height } = TREE_SIZE[kind];
  const tree = (crown: Crown, stem: () => THREE.BufferGeometry, rest: THREE.BufferGeometry[] = []) => withShade(merge([stem(), ...crown(1), ...rest]), merge([stem(), ...crown(0)]));
  if (kind === "poplar") {
    return tree(
      (detail) => [
        leaves(1, detail, [0, height * 0.36, 0], [reach * 0.98, 1.95, reach * 0.98]),
        leaves(1, detail, [0.08, height * 0.6, -0.05], [reach * 0.78, 1.9, reach * 0.78]),
        leaves(1, detail, [-0.04, height * 0.82, 0.04], [reach * 0.44, height * 0.18, reach * 0.44]),
      ],
      () => trunkOf(trunk * 0.7, trunk, 1.2),
    );
  }
  if (kind === "apple") {
    // The crown is four rounds of leaves, one on top of three.
    const top = { radius: 1.12, p: [0, height - 1.1, 0], s: [1.05, 0.98, 1.05] } as const;
    const low = [0.2, 2.3, 4.4].map((angle) => ({ angle, radius: 0.86, p: [Math.cos(angle) * (reach - 0.86), 2.2, Math.sin(angle) * (reach - 0.86)], s: [1, 0.85, 1] }) as const);
    // Every apple hangs on one of them, half in its leaves: two on the outside of the top one between two others, and three on each of the rest.
    const hang = (round: { radius: number; p: readonly [number, number, number]; s: readonly [number, number, number] }, angle: number, up: number, i: number) => {
      const out = round.radius - 0.02;
      const flat = Math.sqrt(1 - up * up);
      return part(ball(0.13, 0), i % 3 ? FRUIT.apple : FRUIT.appleDark, { p: [round.p[0] + Math.cos(angle) * flat * out * round.s[0], round.p[1] + up * out * round.s[1], round.p[2] + Math.sin(angle) * flat * out * round.s[2]] });
    };
    const apples = [
      ...[1.25, 5.4].map((angle, i) => hang(top, angle, 0.12, i)),
      ...low.flatMap((round, k) => [[-0.75, 0.05], [0.1, -0.4], [0.8, 0.2]].map(([turn, up], i) => hang(round, round.angle + turn, up, k + i))),
    ];
    return tree(
      (detail) => [leaves(top.radius, detail, [...top.p], [...top.s]), ...low.map((round) => leaves(round.radius, detail, [...round.p], [...round.s]))],
      () => trunkOf(trunk * 0.6, trunk, 1.7),
      [...[0.5, 2.7, 4.7].map((angle) => paint(rod([0, 1.2, 0], [Math.cos(angle) * 0.6, 2, Math.sin(angle) * 0.6], 0.09, 5), WOOD.trunk)), ...apples],
    );
  }
  return tree(
    (detail) => [
      leaves(1.5, detail, [0, height - 1.45, 0], [1.05, 0.96, 1.05]),
      ...[0.3, 1.8, 3.4, 4.9].map((angle, i) => leaves(1.08, detail, [Math.cos(angle) * (reach - 1.08), 2.95 + (i % 2) * 0.35, Math.sin(angle) * (reach - 1.08)], [1, 0.82, 1])),
    ],
    () => trunkOf(trunk * 0.62, trunk, 2.4),
    [0.9, 3, 5].map((angle) => paint(rod([0, 1.7, 0], [Math.cos(angle) * 0.95, 2.9, Math.sin(angle) * 0.95], 0.13, 5), WOOD.trunk)),
  );
}

/** A low round bush; with `roses`, one in full flower. The sun sees only the leaves. */
export function buildBush(roses: boolean): THREE.BufferGeometry {
  const { reach, height } = BUSH_SIZE;
  const crown: Crown = (detail) => [
    leaves(0.74, detail, [0, height * 0.44, 0], [1, (height * 0.56) / 0.74, 1]),
    ...[0.3, 2.3, 4.3].map((angle) => leaves(0.47, 0, [Math.cos(angle) * (reach - 0.5), 0.26, Math.sin(angle) * (reach - 0.5)], [1, 0.8, 1])),
  ];
  const parts = crown(1);
  if (roses) {
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const r = 0.16 + (i / 11) * 0.6;
      const up = height * 0.44 + Math.sqrt(Math.max(0, 1 - (r / 0.76) ** 2)) * height * 0.54;
      parts.push(part(ball(0.11, 0), BUSHES.roses[i % 3], { p: [Math.cos(angle) * r, Math.min(up, height - 0.02), Math.sin(angle) * r] }));
    }
  }
  return withShade(leafy(merge(parts)), merge(crown(0)));
}

/** A smooth old boulder: one across from its middle, half of it under the ground. */
export function buildRock(): THREE.BufferGeometry {
  return madeOf(paintGradient(at(faceted(ball(1, 1)), { r: [0.3, 0.7, 0.1] }), "#c6c6c6", LIGHT, 1), "rock");
}

export const buildPebble = (): THREE.BufferGeometry => madeOf(paint(faceted(ball(1, 0)), LIGHT, 1), "rock");

/** Blades that grow out of one place and lean apart, as flat triangles. */
const blades = (count: number, tall: number, lean: number): Triangle[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = i * 2.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const high = tall * (0.8 + (i % 3) * 0.2);
    return [
      [cos * 0.05 - sin * 0.045, 0, sin * 0.05 + cos * 0.045],
      [cos * 0.05 + sin * 0.045, 0, sin * 0.05 - cos * 0.045],
      [cos * lean, high, sin * lean],
    ];
  });

/** A tuft of long grass. */
export const buildTuft = (): THREE.BufferGeometry => swayByHeight(madeOf(paintGradient(twoSided(blades(6, 0.46, 0.24)), "#c4c4c4", LIGHT, 1), "blade"), 0.1);

/** Three wild flowers on one root: green stalks, and a cup of petals each in the colour of its place. */
export function buildFlower(): THREE.BufferGeometry {
  const heads = [
    [0.02, 0.44, 0.03],
    [0.17, 0.33, -0.08],
    [-0.14, 0.36, -0.1],
  ] as const;
  return swayByHeight(
    merge([
      paint(twoSided(blades(3, 0.22, 0.14)), "#6f9d4c"),
      ...heads.map(([x, y, z]) => paint(twoSided([[[x * 0.4 - 0.015, 0, z * 0.4], [x * 0.4 + 0.015, 0, z * 0.4], [x, y, z]]]), "#6f9d4c")),
      // A little cup of petals with six sides, open end up, and tipped to the south so that it is seen into.
      ...heads.map(([x, y, z]) => madeOf(paint(at(cone(0.11, 0.075, 6), { p: [x, y, z], r: [Math.PI + 0.35, x * 4, 0] }), LIGHT, 1), "petal")),
    ]),
    0.1,
  );
}
