/**
 * Everything Sunny Savanna is built from, as painted geometries: the acacias,
 * baobabs and fan palms, the grass, bushes and flowers that are drawn many
 * times over, and the one-off things Milo can climb on, bounce on or walk
 * round. Nothing here knows about React; the components beside this file put
 * the models into the world.
 */
import * as THREE from "three";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/savanna/config";
import type { TowerSpec } from "@/game/world/savanna/layout";
import { TREE_SIZE, TREE_TRUNK, type TreeKind } from "@/game/world/savanna/scenery";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  cylinder,
  disc,
  dome,
  faceted,
  leafy,
  madeOf,
  merge,
  normalsUp,
  paint,
  paintGradient,
  part,
  rod,
  sheet,
  swayByHeight,
  torus,
  turned,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import { BUSH_FLOWER, DRUM, FLOWER, HOLE_STONE, HUT, LILY, MUD, REEDS, ROCK_PILE, TALL_GRASS, TOWER, TRUNKS } from "./palette";

/** Leaves are painted in greys and take their green from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#b4b4b4";

const UP = new THREE.Vector3(0, 1, 0);

/** A branch from one point to another, thicker at its foot than at its tip. */
function limb(from: Vec3, to: Vec3, footRadius: number, tipRadius: number, sides = 5): THREE.BufferGeometry {
  const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  const geometry = cylinder(tipRadius, footRadius, length, sides, true);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.normalize());
  const middle = new THREE.Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return geometry.applyMatrix4(new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1)));
}

/** A ball whose corners are pushed in and out a little, so no two look alike: a lump of leaves, of mud or of rock. */
function lumpy(detail: number, seed: number, least: number, most: number): THREE.BufferGeometry {
  const geometry = ball(1, detail);
  const rng = createRng(WORLD.seed + seed);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const bump = least + rng() * (most - least);
    positions.setXYZ(i, positions.getX(i) * bump, positions.getY(i) * bump, positions.getZ(i) * bump);
  }
  return geometry;
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/**
 * An acacia: a slim trunk that forks into branches like the ribs of an
 * umbrella, each holding up a flat pad of leaves. The pads are wide and high,
 * so the camera that follows Milo looks under them.
 */
function buildAcacia(): THREE.BufferGeometry {
  const { reach, height } = TREE_SIZE.acacia;
  const trunk = TREE_TRUNK.acacia;
  const fork: Vec3 = [0.06, 2.1, 0];
  const parts: THREE.BufferGeometry[] = [
    // The foot goes down into the ground.
    paintGradient(limb([0, -0.3, 0], fork, trunk, trunk * 0.72, 7), TRUNKS.acaciaDark, TRUNKS.acacia),
  ];
  const pad = (centre: Vec3, radius: number, thickness: number, tilt: number, turn: number, sides: number) =>
    madeOf(paintGradient(at(dome(1, sides, 3), { p: centre, r: [tilt, turn, -tilt * 0.6], s: [radius, thickness, radius * 0.9] }), LEAF_SHADE, LEAF_LIGHT, 1), "crown");

  // The big pad on top, held up by a branch of its own.
  const middleRadius = 1.75;
  const middleThickness = 0.58;
  const middleFoot = height - middleThickness - 0.04;
  parts.push(paintGradient(limb(fork, [0.12, middleFoot + 0.05, 0], 0.15, 0.08, 5), TRUNKS.acaciaDark, TRUNKS.acacia));
  parts.push(pad([0.12, middleFoot, 0], middleRadius, middleThickness, 0.03, 0.4, 12));

  // Three lower pads round it, out to the very edge of the crown.
  const sideRadius = 1.18;
  const sideOut = reach - sideRadius - 0.04;
  for (let i = 0; i < 3; i++) {
    const angle = 0.3 + (i / 3) * Math.PI * 2;
    const foot = middleFoot - 0.42 + (i % 2) * 0.16;
    const x = Math.cos(angle) * sideOut;
    const z = Math.sin(angle) * sideOut;
    parts.push(paintGradient(limb(fork, [x * 0.92, foot + 0.04, z * 0.92], 0.14, 0.07, 5), TRUNKS.acaciaDark, TRUNKS.acacia));
    parts.push(pad([x, foot, z], sideRadius, 0.42, (i % 2 === 0 ? 1 : -1) * 0.05, angle, 10));
  }
  return swayByHeight(merge(parts), 0.05);
}

/** How big a baobab is: how fat its trunk is at the ground, how far its branches spread and how tall it stands. */
export interface BaobabShape {
  trunkRadius: number;
  reach: number;
  height: number;
}

/**
 * A baobab: a fat smooth trunk like a bottle, and short stubby branches with
 * a little tuft of leaves at the end of each, as if the tree stood upside
 * down with its roots in the air. The big old baobab is built the same way.
 *
 * Without `crown`, the leaves are left white and grey for a tree drawn among
 * many to tint with its own green. One drawn on its own has no green to take
 * on, so it gets its crown colour here.
 */
export function buildBaobab({ trunkRadius: R, reach, height }: BaobabShape, crown?: THREE.ColorRepresentation): THREE.BufferGeometry {
  const big = R > 1;
  const [leafShade, leafLight, leafTint] = crown
    ? [new THREE.Color(crown).multiply(new THREE.Color(LEAF_SHADE)), new THREE.Color(crown).multiply(new THREE.Color(LEAF_LIGHT)), 0]
    : [LEAF_SHADE, LEAF_LIGHT, 1];
  const crownFoot = height * 0.6;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      faceted(
        turned(
          [
            [R, -0.3],
            [R * 0.99, crownFoot * 0.15],
            [R * 0.95, crownFoot * 0.4],
            [R * 0.86, crownFoot * 0.65],
            [R * 0.74, crownFoot * 0.88],
            [R * 0.62, crownFoot],
            [R * 0.36, crownFoot + R * 0.22],
            [0, crownFoot + R * 0.3],
          ],
          big ? 12 : 9,
        ),
      ),
      TRUNKS.baobabDark,
      TRUNKS.baobab,
    ),
  ];
  const branches = big ? 6 : 5;
  const tuft = reach * 0.22;
  const detail = big ? 1 : 0;
  // How high the top corner of a tuft is, for a ball one unit wide: an icosahedron's top is a little below its radius.
  const topOfBall = detail === 0 ? 0.851 : 1;
  const squash = 0.85;
  const out = reach - tuft - 0.02;
  for (let i = 0; i < branches; i++) {
    const angle = 0.4 + (i / branches) * Math.PI * 2 + (i % 2) * 0.18;
    const tipY = height - tuft * squash * topOfBall - 0.01 - (i % 3) * height * 0.05;
    const foot: Vec3 = [Math.cos(angle) * R * 0.3, crownFoot - R * 0.05, Math.sin(angle) * R * 0.3];
    const tip: Vec3 = [Math.cos(angle) * out, tipY, Math.sin(angle) * out];
    parts.push(paintGradient(limb(foot, tip, R * 0.3, R * 0.12, big ? 6 : 5), TRUNKS.baobabDark, TRUNKS.baobab));
    parts.push(madeOf(paintGradient(faceted(at(lumpy(detail, 60 + i, 0.94, 1), { p: tip, s: [tuft, tuft * squash, tuft] })), leafShade, leafLight, leafTint), "crown"));
    // A second, smaller tuft a little way back along the branch.
    const back: Vec3 = [Math.cos(angle) * (out - tuft * 0.55), tipY - tuft * 0.25, Math.sin(angle) * (out - tuft * 0.55)];
    parts.push(madeOf(paintGradient(faceted(at(lumpy(detail, 70 + i, 0.94, 1), { p: back, s: tuft * 0.72 })), leafShade, leafLight, leafTint), "crown"));
  }
  if (big) {
    // Long fruits hang from the old tree on stalks, like sleepy green mice.
    for (let i = 0; i < 3; i++) {
      const angle = 1 + i * 2.1;
      const x = Math.cos(angle) * reach * 0.5;
      const z = Math.sin(angle) * reach * 0.5;
      const y = crownFoot + height * 0.12;
      parts.push(paint(rod([x, y, z], [x, y - 0.6, z], 0.03, 3), TRUNKS.baobabDark));
      parts.push(part(ball(0.16, 0), "#a9b86a", { p: [x, y - 0.75, z], s: [1, 1.6, 1] }));
    }
  }
  return swayByHeight(merge(parts), 0.04);
}

/** How far a fan palm's crown stands to the side of its foot (towards +x): palms never grow quite straight. */
const PALM_LEAN = 0.2;

/**
 * One fan leaf on its stalk, growing from the origin along +x: a round fan of
 * pleats, painted so the ridges catch the light.
 */
function fanLeaf(stalk: number, span: number, spread: number, pleats: number): THREE.BufferGeometry {
  const pivot: Vec3 = [stalk, 0, 0];
  const rim: Vec3[] = [];
  for (let j = 0; j <= pleats; j++) {
    const angle = -spread / 2 + (j / pleats) * spread;
    rim.push([stalk + Math.cos(angle) * span, (j % 2 === 0 ? -0.02 : 0.08) * span, Math.sin(angle) * span]);
  }
  const triangles: Triangle[] = [];
  for (let j = 0; j < pleats; j++) triangles.push([pivot, rim[j], rim[j + 1]]);
  return merge([
    madeOf(paint(limb([0, 0, 0], pivot, 0.045, 0.03, 3), "#c8c8c8", 1), "leaf"),
    madeOf(paintGradient(twoSided(triangles), LEAF_SHADE, LEAF_LIGHT, 1), "leaf"),
  ]);
}

/**
 * A fan palm by the water: a ringed trunk, a little fat in the middle, with a
 * crown of round fan leaves and a few orange fruits. It holds its crown high,
 * above the camera that follows Milo.
 */
function buildPalm(): THREE.BufferGeometry {
  const crown = 5.0;
  const rings = 6;
  const bend = (y: number) => PALM_LEAN * Math.max(0, y / crown) ** 2;
  const thickness = (y: number) => TREE_TRUNK.palm * (1 - 0.25 * Math.max(0, y / crown)) * (1 + 0.1 * Math.sin((Math.PI * Math.max(0, y)) / crown));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < rings; i++) {
    // The foot goes down into the ground.
    const y0 = i === 0 ? -0.3 : (i / rings) * crown;
    const y1 = ((i + 1) / rings) * crown;
    const x0 = bend(y0);
    const x1 = bend(y1);
    // Each ring is a little cup, wider at its top than the foot of the next.
    const ring = cylinder(thickness(y1) * 1.05, thickness(y0) * 0.97, Math.hypot(x1 - x0, y1 - y0) + 0.02, 6, true);
    at(ring, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] });
    parts.push(paintGradient(ring, TRUNKS.palmDark, TRUNKS.palm));
  }
  const top: Vec3 = [bend(crown), crown, 0];
  parts.push(madeOf(paint(at(ball(0.3, 0), { p: top, s: [1, 0.8, 1] }), "#c4c4c4", 1), "leaf"));
  for (const [x, y, z] of [
    [0.22, -0.22, 0.1],
    [-0.12, -0.26, -0.18],
    [0.02, -0.3, 0.22],
  ] as const) {
    parts.push(part(ball(0.13, 0), TRUNKS.fruit, { p: [top[0] + x, top[1] + y, top[2] + z] }));
  }
  // Six leaves hang out round the crown, and three more stand up between them.
  const leaves: [turn: number, tilt: number][] = [];
  for (let i = 0; i < 6; i++) leaves.push([(i / 6) * Math.PI * 2 + 0.2, -0.2]);
  for (let i = 0; i < 3; i++) leaves.push([(i / 3) * Math.PI * 2 + 0.75, 0.55]);
  for (const [turn, tilt] of leaves) {
    const leaf = fanLeaf(0.45, 1.1, 1.9, 8);
    at(leaf, { r: [0, 0, tilt] });
    at(leaf, { r: [0, turn, 0] });
    parts.push(at(leaf, { p: top }));
  }
  return swayByHeight(merge(parts), 0.1);
}

const TREE_BUILDERS: Record<TreeKind, () => THREE.BufferGeometry> = {
  acacia: buildAcacia,
  baobab: () => buildBaobab({ trunkRadius: TREE_TRUNK.baobab, reach: TREE_SIZE.baobab.reach, height: TREE_SIZE.baobab.height }),
  palm: buildPalm,
};

/** One tree of each kind, built to fit the size the savanna plans with. */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  return TREE_BUILDERS[kind]();
}

/** How far each kind of tree spreads its crown, for the shade under it. */
export const TREE_CROWN: Record<TreeKind, number> = {
  acacia: TREE_SIZE.acacia.reach,
  baobab: TREE_SIZE.baobab.reach,
  palm: TREE_SIZE.palm.reach,
};

// ---------------------------------------------------------------------------
// Bushes, grass and flowers
// ---------------------------------------------------------------------------

/** A round thorn bush, about as tall as Milo, with a few yellow puffball flowers. Painted in greys; the instance tint gives the green. */
export function buildBush(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lump = (radius: number, p: Vec3, seed: number) =>
    madeOf(paintGradient(faceted(at(lumpy(0, seed, 0.95, 1.05), { p, s: radius })), LEAF_SHADE, LEAF_LIGHT, 1), "crown");
  parts.push(lump(0.64, [0, 0.7, 0], 11));
  for (let i = 0; i < 4; i++) {
    const angle = 0.4 + (i / 4) * Math.PI * 2;
    parts.push(lump(0.44, [Math.cos(angle) * 0.62, 0.3, Math.sin(angle) * 0.62], 12 + i));
  }
  for (const [x, y, z] of [
    [0.3, 1.02, 0.25],
    [-0.42, 0.86, 0.12],
    [0.1, 0.72, -0.52],
  ] as const) {
    parts.push(part(ball(0.08, 0), BUSH_FLOWER, { p: [x, y, z] }));
  }
  return leafy(at(merge(parts), { p: [0, -0.06, 0] }));
}

/** A tuft of golden grass that leans in the breeze. Painted in greys; the instance tint gives the gold. */
export function buildTuft(): THREE.BufferGeometry {
  const blade = (lean: number, turn: number, height: number) => {
    const geometry = new THREE.ConeGeometry(0.045, height, 3, 1, true).deleteAttribute("uv");
    at(geometry, { p: [0, height / 2, 0] });
    // Each blade leans out its own way.
    at(at(geometry, { r: [lean, 0, 0] }), { r: [0, turn, 0] });
    return swayByHeight(madeOf(paintGradient(normalsUp(geometry), "#c9c9c9", "#ffffff", 1), "blade"), 0.09);
  };
  return merge([blade(0.32, 0, 0.74), blade(0.46, 1.3, 0.58), blade(0.38, 2.6, 0.68), blade(0.55, 3.9, 0.5), blade(0.28, 5.1, 0.62)]);
}

/** A savanna daisy: eight thin petals round a yellow heart. The petals are painted white and take their colour from the instance tint. */
export function buildFlower(): THREE.BufferGeometry {
  const top = 0.48;
  const petals: Triangle[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const foot = (aside: number): Vec3 => [Math.cos(angle + aside) * 0.04, top, Math.sin(angle + aside) * 0.04];
    petals.push([foot(-0.3), [Math.cos(angle) * 0.2, top + 0.035, Math.sin(angle) * 0.2], foot(0.3)]);
  }
  const stem = new THREE.ConeGeometry(0.03, top, 3, 1, true).deleteAttribute("uv");
  return swayByHeight(
    merge([
      paint(normalsUp(at(stem, { p: [0, top / 2, 0] })), FLOWER.stem),
      paint(
        twoSided([
          [
            [0, 0.1, 0],
            [0.2, 0.18, 0.05],
            [0.15, 0.14, -0.07],
          ],
          [
            [0, 0.16, 0],
            [-0.18, 0.26, -0.04],
            [-0.13, 0.21, 0.07],
          ],
        ]),
        FLOWER.leaf,
      ),
      madeOf(paint(twoSided(petals), "#ffffff", 1), "petal"),
      part(ball(0.05, 0), FLOWER.heart, { p: [0, top + 0.02, 0], s: [1, 0.7, 1] }),
    ]),
    0.06,
  );
}

/** A clump of papyrus for the water's edge: four stalks, each with a burst of threads on top. */
export function buildReeds(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: [x: number, z: number, height: number, lean: number, turn: number][] = [
    [0, 0, 1.55, 0.05, 0],
    [0.13, 0.07, 1.3, 0.1, 1.2],
    [-0.11, 0.09, 1.12, 0.12, 3.4],
    [0.02, -0.13, 0.92, 0.15, 4.6],
  ];
  for (const [x, z, height, lean, turn] of stalks) {
    const stalk = new THREE.ConeGeometry(0.035, height, 3, 1, true).deleteAttribute("uv");
    at(stalk, { p: [0, height / 2, 0] });
    const threads: Triangle[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const tip = (aside: number): Vec3 => [Math.cos(angle + aside) * 0.21, height + 0.1, Math.sin(angle + aside) * 0.21];
      threads.push([[0, height - 0.03, 0], tip(-0.13), tip(0.13)]);
    }
    for (const piece of [paintGradient(normalsUp(stalk), REEDS.stalkDark, REEDS.stalk), paint(twoSided(threads), REEDS.head)]) {
      parts.push(at(at(piece, { r: [lean, 0, 0] }), { p: [x, 0, z], r: [0, turn, 0] }));
    }
  }
  return swayByHeight(merge(parts), 0.07);
}

/** A water lily's pad, lying flat on the water: round, with one slice missing. */
export function buildLilyPad(): THREE.BufferGeometry {
  const slices = 9;
  const notch = 0.32;
  const positions: number[] = [];
  for (let i = 0; i < slices; i++) {
    const from = notch + (i / slices) * (Math.PI * 2 - notch * 2);
    const to = notch + ((i + 1) / slices) * (Math.PI * 2 - notch * 2);
    positions.push(0, 0, 0, Math.cos(to) * 0.55, 0, Math.sin(to) * 0.55, Math.cos(from) * 0.55, 0, Math.sin(from) * 0.55);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return paint(geometry, LILY.pad);
}

/** The white flower some water lilies carry: two rings of pointed petals round a yellow heart. */
export function buildLilyFlower(): THREE.BufferGeometry {
  const petals = (count: number, reach: number, lift: number, turn: number): Triangle[] => {
    const triangles: Triangle[] = [];
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * Math.PI * 2;
      const point = (aside: number, radius: number, y: number): Vec3 => [Math.cos(angle + aside) * radius, y, Math.sin(angle + aside) * radius];
      const foot = point(0, 0.03, 0.02);
      const tip = point(0, reach, lift);
      triangles.push([foot, point(0.4, reach * 0.55, lift * 0.45), tip], [foot, tip, point(-0.4, reach * 0.55, lift * 0.45)]);
    }
    return triangles;
  };
  return merge([
    paint(twoSided(petals(6, 0.3, 0.1, 0)), LILY.petal),
    paint(twoSided(petals(5, 0.19, 0.2, 0.5)), LILY.petalPale),
    part(ball(0.055, 0), LILY.heart, { p: [0, 0.09, 0] }),
  ]);
}

/** A bumpy rock. Painted in greys; the instance tint gives the colour. */
export function buildRock(): THREE.BufferGeometry {
  return madeOf(paintGradient(faceted(lumpy(1, 808, 0.84, 1.14)), "#a9a9a9", "#ffffff", 1), "rock");
}

/**
 * A clump of tall grass as tall as two bunnies: long golden blades that arch
 * out from one spot, a few with seed heads on top.
 */
export function buildTallGrass(): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + 9090);
  const parts: THREE.BufferGeometry[] = [];
  const blades = 14;
  for (let i = 0; i < blades; i++) {
    const turn = (i / blades) * Math.PI * 2 + rng() * 0.3;
    // The first few are the tallest, and carry the seed heads.
    const height = i < 5 ? 2.0 + i * 0.07 : 1.45 + rng() * 0.45;
    const out = 0.45 + rng() * 0.5;
    const foot = 0.1 + rng() * 0.18;
    const width = 0.1;
    const point = (t: number, side: number): Vec3 => [foot + out * t * t, height * t * (1 - 0.12 * t) - 0.1 * (1 - t), side * (width / 2) * (1 - t)];
    const blade = sheet([0, 0.5, 1].map((t) => [point(t, -1), point(t, 1)]));
    parts.push(at(paintGradient(blade, TALL_GRASS.base, TALL_GRASS.tip), { r: [0, turn, 0] }));
    if (i < 5) {
      const tip = point(1, 0);
      parts.push(at(part(ball(0.06, 0), TALL_GRASS.seed, { p: tip, s: [1, 2.4, 1] }), { r: [0, turn, 0] }));
    }
  }
  return swayByHeight(merge(parts), 0.14);
}

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/** A pile of flat red rocks, as wide and as high as the step Milo hops onto. Its foot goes down into the ground. */
export function buildRockPile(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const rng = createRng(WORLD.seed + Math.round(step.x * 13 + step.z * 7));
  const slabs = Math.max(2, Math.round(height / 0.4));
  const thick = height / slabs;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < slabs; i++) {
    const last = i === slabs - 1;
    const top = last ? height : (i + 1) * thick;
    const bottom = i === 0 ? -0.45 : i * thick - 0.03;
    // The slabs below the top one are each pushed a little to one side, as if they had been piled up by hand.
    const size = last ? radius * 0.97 : radius * (0.9 + rng() * 0.05);
    const shift = last ? 0 : rng() * 0.05;
    const way = rng() * Math.PI * 2;
    const slab = faceted(at(cylinder(size * 0.96, size, top - bottom, 7 + (i % 3)), { p: [Math.cos(way) * shift, (top + bottom) / 2, Math.sin(way) * shift], r: [0, rng() * Math.PI, 0] }));
    if (last) parts.push(paintGradient(slab, ROCK_PILE.stoneDark, ROCK_PILE.top));
    else if (i % 2 === 1) parts.push(paintGradient(slab, ROCK_PILE.paleDark, ROCK_PILE.pale));
    else parts.push(paintGradient(slab, ROCK_PILE.stoneDark, ROCK_PILE.stone));
  }
  // A little golden grass grows at the foot.
  for (const angle of [0.6, 2.4, 4.4]) {
    const tuft = new THREE.ConeGeometry(0.07, 0.4, 3, 1, true).deleteAttribute("uv");
    at(tuft, { p: [Math.cos(angle) * radius * 0.9, 0.12, Math.sin(angle) * radius * 0.9], r: [0.2, angle, 0] });
    parts.push(paint(normalsUp(tuft), ROCK_PILE.grass));
  }
  return merge(parts);
}

/** A flat stone that stands on the bed of the watering hole with its top just out of the water. */
export function buildHoleStone(step: StepSpec): THREE.BufferGeometry {
  const { radius, height } = step;
  const foot = 0.2;
  const lip = 0.04;
  return merge([
    paintGradient(at(cylinder(radius * 0.96, radius, height - lip + foot, 9), { p: [0, (height - lip - foot) / 2, 0] }), HOLE_STONE.side, HOLE_STONE.top),
    paint(at(cylinder(radius * 0.84, radius * 0.9, lip, 9), { p: [0, height - lip / 2, 0] }), HOLE_STONE.top),
    // A little moss at the waterline.
    part(ball(0.16, 0), HOLE_STONE.moss, { p: [radius * 0.78, height - 0.2, 0.2], s: [1, 0.5, 1] }),
    part(ball(0.13, 0), HOLE_STONE.moss, { p: [-radius * 0.55, height - 0.22, -radius * 0.6], s: [1, 0.5, 1] }),
  ]);
}

/**
 * A big drum, as wide as a hut: a wooden body with a painted band and cords
 * laced down its sides, and a skin stretched over the top. The rim round the
 * skin is exactly as high as the springy top Milo lands on.
 */
export function buildDrum(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: R, capHeight: H } = spec;
  // Each drum has colours of its own.
  const rng = createRng(WORLD.seed + Math.round(spec.x * 31 + spec.z * 17));
  const first = Math.floor(rng() * DRUM.bands.length);
  const band = DRUM.bands[first];
  const circle = DRUM.bands[(first + 1 + Math.floor(rng() * (DRUM.bands.length - 1))) % DRUM.bands.length];
  const rim = 0.07;
  const middle = H * 0.42;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      turned(
        [
          [R * 0.9, -0.25],
          [R * 0.92, 0.02],
          [R * 0.99, middle],
          [R * 0.97, H - rim * 2],
          [R * 0.95, H - rim],
        ],
        18,
      ),
      DRUM.woodDark,
      DRUM.wood,
    ),
    // The skin, with a circle painted in the middle.
    paintGradient(at(disc(R * 0.95, 18), { p: [0, H - rim * 0.55, 0] }), DRUM.skinShade, DRUM.skin),
    part(disc(R * 0.42, 14), circle, { p: [0, H - rim * 0.55 + 0.008, 0] }),
    part(torus(R * 0.96, rim, 24, 4), DRUM.wood, { p: [0, H - rim, 0], r: [-Math.PI / 2, 0, 0] }),
    // A painted band round the middle.
    part(cylinder(R * 1.0, R * 1.0, 0.2, 18, true), band, { p: [0, middle, 0] }),
  ];
  // Cords laced from the rim down to the band, in a zigzag.
  const cords = 12;
  for (let i = 0; i < cords; i++) {
    const angle = (i / cords) * Math.PI * 2;
    const next = angle + Math.PI / cords;
    const from: Vec3 = [Math.cos(angle) * R * 0.99, H - rim * 1.6, Math.sin(angle) * R * 0.99];
    const to: Vec3 = [Math.cos(next) * R * 1.02, middle + 0.1, Math.sin(next) * R * 1.02];
    const back: Vec3 = [Math.cos(next + Math.PI / cords) * R * 0.99, H - rim * 1.6, Math.sin(next + Math.PI / cords) * R * 0.99];
    parts.push(paint(rod(from, to, 0.022, 3), DRUM.cord), paint(rod(to, back, 0.022, 3), DRUM.cord));
  }
  // Wooden pegs round the foot.
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    parts.push(part(ball(0.09, 0), DRUM.peg, { p: [Math.cos(angle) * R * 0.94, 0.12, Math.sin(angle) * R * 0.94], s: [1, 1.4, 1] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Milo's grass hut
// ---------------------------------------------------------------------------

const HUT_SHAPE = {
  /** The round wall, at its foot and at its top. */
  wall: 1.9,
  wallTop: 1.82,
  /** The edge of the thatch, how high it is, and how far its fringe hangs down. */
  roof: 2.45,
  eaves: 2.02,
  fringe: 0.2,
  /** The tip of the roof, and the pole with a knob that sticks out of it. */
  peak: 4.25,
  pole: 4.58,
  knob: 0.1,
} as const;

/** How far from its middle the wall of the hut is solid. */
export const HUT_WALL = HUT_SHAPE.wall;
/** How high the lowest edge of the thatch hangs: below it there is only the wall, the door and the doorstep. */
export const HUT_EAVES = HUT_SHAPE.eaves - HUT_SHAPE.fringe;
/** How high the hut stands, to the top of the knob on its roof. */
export const HUT_HEIGHT = HUT_SHAPE.pole + HUT_SHAPE.knob;

/** Moves something modelled facing +z out to the wall of the hut, `angle` round from the front. */
function onWall(geometry: THREE.BufferGeometry, angle: number, y: number, out: number): THREE.BufferGeometry {
  return at(at(geometry, { p: [0, y, out] }), { r: [0, angle, 0] });
}

/** Milo's house in Sunny Savanna: a round grass hut with a painted wall, a pointed thatched roof and a round-topped door at the front (+z). */
export function buildHut(): THREE.BufferGeometry {
  const { wall, wallTop, roof, eaves, fringe, peak, pole, knob } = HUT_SHAPE;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      turned(
        [
          [wall, -0.3],
          [wall, 0],
          [wall - (wall - wallTop) * 0.5, 1.2],
          [wallTop, eaves + 0.2],
        ],
        18,
      ),
      HUT.wallShade,
      HUT.wall,
    ),
    // The thatch, steep at the top and gentle towards its edge.
    paintGradient(
      turned(
        [
          [roof, eaves],
          [2.1, eaves + 0.3],
          [1.2, eaves + 1.1],
          [0.3, peak - 0.25],
          [0, peak],
        ],
        18,
      ),
      HUT.thatchDark,
      HUT.thatch,
    ),
    // Underneath the thatch, seen from below.
    part(disc(roof, 18), HUT.under, { p: [0, eaves, 0], r: [Math.PI, 0, 0] }),
    // Two rings of tied thatch, and the pole with a knob on top.
    part(torus(1.77, 0.05, 18, 3), HUT.thatchBand, { p: [0, eaves + 0.56, 0], r: [Math.PI / 2, 0, 0] }),
    part(torus(0.92, 0.05, 18, 3), HUT.thatchBand, { p: [0, eaves + 1.36, 0], r: [Math.PI / 2, 0, 0] }),
    paint(rod([0, peak - 0.2, 0], [0, pole, 0], 0.05, 5), HUT.pole),
    part(ball(knob, 1), HUT.pole, { p: [0, pole, 0] }),
  ];

  // The fringe of the thatch hangs down all round in little points.
  const points = 24;
  const fringeTriangles: Triangle[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const b = ((i + 1) / points) * Math.PI * 2;
    const m = (a + b) / 2;
    const r = roof - 0.02;
    fringeTriangles.push([
      [Math.sin(a) * r, eaves + 0.02, Math.cos(a) * r],
      [Math.sin(m) * (r - 0.04), eaves - fringe, Math.cos(m) * (r - 0.04)],
      [Math.sin(b) * r, eaves + 0.02, Math.cos(b) * r],
    ]);
  }
  parts.push(paint(twoSided(fringeTriangles, "each"), HUT.thatchDark));

  // A painted band of zigzag points round the wall, in two colours, between two thin lines.
  const teeth = 32;
  const zig: Triangle[][] = [[], []];
  const bandFoot = 0.95;
  const bandTop = 1.32;
  const out = wall - (wall - wallTop) * 0.45 + 0.012;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const b = ((i + 1) / teeth) * Math.PI * 2;
    // Not over the door.
    if (Math.abs(Math.atan2(Math.sin(a + Math.PI / teeth), Math.cos(a + Math.PI / teeth))) < 0.42) continue;
    zig[i % 2].push([
      [Math.sin(a) * out, bandFoot, Math.cos(a) * out],
      [Math.sin(b) * out, bandFoot, Math.cos(b) * out],
      [Math.sin((a + b) / 2) * out, bandTop, Math.cos((a + b) / 2) * out],
    ]);
  }
  parts.push(paint(twoSided(zig[0], "each"), HUT.paint[0]), paint(twoSided(zig[1], "each"), HUT.paint[1]));
  for (const y of [bandFoot - 0.04, bandTop + 0.04]) {
    parts.push(part(torus(out - 0.004, 0.03, 32, 3), HUT.paint[2], { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  }

  // The round-topped door in a pale frame, with a doorstep in front of it.
  const doorOut = wall - 0.02;
  parts.push(
    onWall(part(box(1.15, 1.34, 0.1), HUT.frame), 0, 0.67, doorOut),
    onWall(part(cylinder(0.575, 0.575, 0.1, 14), HUT.frame, { r: [Math.PI / 2, 0, 0] }), 0, 1.34, doorOut),
    onWall(paintGradient(box(0.92, 1.26, 0.12), HUT.doorDark, HUT.door), 0, 0.65, doorOut + 0.02),
    onWall(part(cylinder(0.46, 0.46, 0.12, 14), HUT.door, { r: [Math.PI / 2, 0, 0] }), 0, 1.28, doorOut + 0.02),
    onWall(part(ball(0.07, 0), HUT.knob, { p: [0.28, 0, 0] }), 0, 0.72, doorOut + 0.1),
  );
  parts.push(paintGradient(at(cylinder(0.43, 0.47, 0.18, 10), { p: [0, -0.04, wall + 0.08] }), HUT.stepDark, HUT.step));

  // A round window on each side, with a lamp lit behind it.
  for (const side of [-1, 1]) {
    const angle = side * 1.35;
    parts.push(
      onWall(part(cylinder(0.34, 0.34, 0.08, 12), HUT.frame, { r: [Math.PI / 2, 0, 0] }), angle, 1.12, wall - 0.03),
      onWall(part(cylinder(0.25, 0.25, 0.1, 12), HUT.window, { r: [Math.PI / 2, 0, 0] }), angle, 1.12, wall - 0.02),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Ellie's mud pool and the termite towers
// ---------------------------------------------------------------------------

/** Ellie's mud pool: a puddle of soft mud in a low rim of mud, with a few bubbles. The calves lie in it; nothing stands where they do. */
export function buildMudPool(radius: number): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + 6160);
  const parts: THREE.BufferGeometry[] = [
    part(disc(radius - 0.05, 20), MUD.mudDark, { p: [0, 0.03, 0] }),
    part(disc(radius * 0.72, 16), MUD.mud, { p: [0, 0.04, 0] }),
  ];
  // Wet, shiny patches.
  for (const [x, z, size] of [
    [0.55, -0.62, 0.28],
    [-0.62, 0.42, 0.22],
    [0.2, 0.75, 0.18],
  ] as const) {
    parts.push(part(disc(size, 8), MUD.shine, { p: [x, 0.05, z] }));
  }
  // The rim: lumps of mud pushed up all the way round.
  const lumps = 16;
  for (let i = 0; i < lumps; i++) {
    const angle = (i / lumps) * Math.PI * 2 + rng() * 0.15;
    const size = 0.27 + rng() * 0.08;
    const lump = faceted(at(lumpy(0, 300 + i, 0.92, 1.06), { s: [size, size * 0.42, size * 1.25] }));
    at(lump, { p: [Math.cos(angle) * (radius - 0.04), 0.03, Math.sin(angle) * (radius - 0.04)], r: [0, -angle, 0] });
    parts.push(paintGradient(lump, MUD.rimDark, MUD.rim));
  }
  // A few bubbles, in between the places where the calves lie.
  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + Math.PI / 4 + (i * Math.PI) / 2;
    parts.push(part(dome(0.08 + 0.03 * (i % 2), 8, 2), MUD.bubble, { p: [Math.cos(angle) * 0.62, 0.04, Math.sin(angle) * 0.62] }));
  }
  return merge(parts);
}

/** The outline of a spire `radius` wide at its foot and `height` high, for the lathe. Its foot goes into the ground. */
function spire(radius: number, height: number): [number, number][] {
  return [
    [radius, -0.3],
    [radius * 0.97, height * 0.05],
    [radius * 0.84, height * 0.3],
    [radius * 0.64, height * 0.55],
    [radius * 0.42, height * 0.78],
    [radius * 0.2, height * 0.94],
    [0, height],
  ];
}

/** A termite tower of red clay: one tall spire with two smaller ones leaning on it, and little round holes where the termites go in and out. */
export function buildTermiteTower(tower: TowerSpec): THREE.BufferGeometry {
  const { radius, height, yaw } = tower;
  const tint = TOWER.tints[tower.tint % TOWER.tints.length];
  const parts: THREE.BufferGeometry[] = [
    paintGradient(faceted(turned(spire(radius, height), 9)), TOWER.dark, tint),
    paintGradient(faceted(at(turned(spire(radius * 0.38, height * 0.62), 7), { p: [radius * 0.5, 0, 0.05] })), TOWER.dark, tint),
    paintGradient(faceted(at(turned(spire(radius * 0.32, height * 0.45), 7), { p: [-radius * 0.3, 0, radius * 0.38] })), TOWER.dark, tint),
  ];
  for (const [angle, share] of [
    [0.3, 0.22],
    [2.4, 0.36],
    [4.2, 0.3],
  ] as const) {
    // On the skin of the big spire, facing out.
    const out = radius * (0.97 - (0.97 - 0.84) * ((share - 0.05) / 0.25)) - 0.03;
    parts.push(onWall(part(ball(0.12, 0), TOWER.hole, { s: [1, 1.3, 0.45] }), angle, height * share, out));
  }
  return at(merge(parts), { r: [0, yaw, 0] });
}
