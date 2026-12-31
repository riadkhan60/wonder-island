/**
 * Everything Jungle Falls is built from, as painted geometries: the big
 * jungle trees hung with vines, the palms and banana plants, the bushes,
 * ferns and flowers that are drawn many times over, and the one-off things
 * Milo climbs, bounces on or walks round: tree stumps, stepping stones,
 * giant flowers, the great kapok tree, mossy boulders, the hut on stilts,
 * Lulu's warm pool, the rope bridges and the waterfall itself. Nothing here
 * knows about React; the components beside this file put the models into
 * the world.
 */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng } from "@/game/core/rng";
import { WORLD } from "@/game/world/jungle/config";
import { FALLS, fallsHeight, GEMS, SKY_POOL_WATER, type BoulderSpec, type KapokSpec } from "@/game/world/jungle/layout";
import { TREE_SIZE, TREE_TRUNK, type TreeKind } from "@/game/world/jungle/scenery";
import { PLATEAU } from "@/game/world/jungle/sites";
import { faceShare, plateauRise, terrainHeight } from "@/game/world/jungle/terrain";
import { bridgeDeckHeight } from "@/game/world/props";
import type { BouncerSpec, BridgeSpec, StepSpec } from "@/game/world/types";
import {
  at,
  ball,
  box,
  cone,
  cylinder,
  disc,
  extrude,
  faceted,
  leafy,
  madeBy,
  madeOf,
  merge,
  normalsUp,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  sheet,
  swayByHeight,
  torus,
  turned,
  turnTo,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import {
  BANANA,
  BIG_FLOWER,
  BOULDER,
  BRIDGE_KNOBS,
  CLIFF,
  FLOWER,
  FLOWERS,
  GIANT_LEAF,
  HUT,
  KAPOK as KAPOK_COLOURS,
  LILY,
  POOL_STONE,
  REEDS,
  ROCK,
  ROPE_BRIDGE,
  STUMP,
  TRUNKS,
  VINE,
  WARM_POOL,
  WATER,
} from "./palette";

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

/** A ball whose corners are pushed in and out a little, so no two look alike: a clump of leaves, a rock. */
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

/** A point `along` the way `angle` points (round from +x towards +z), `side` to its left, at height `y`. */
function out(angle: number, along: number, y: number, side = 0): Vec3 {
  return [Math.cos(angle) * along - Math.sin(angle) * side, y, Math.sin(angle) * along + Math.cos(angle) * side];
}

/** Turns a part modelled along +x so that it points `angle` round from +x towards +z. */
function pointed(geometry: THREE.BufferGeometry, angle: number): THREE.BufferGeometry {
  return at(geometry, { r: [0, -angle, 0] });
}

/**
 * Triangles that all face the sky, lit like the ground they lie on: the
 * fronds of a fern, the cut top of a stump, a pool of water. Seen from
 * above only, so each costs one triangle, not two.
 */
function facingUp(triangles: readonly Triangle[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const [a, b, c] of triangles) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    if (cross[0] ** 2 + cross[1] ** 2 + cross[2] ** 2 < 1e-12) continue;
    if (cross[1] >= 0) positions.push(...a, ...b, ...c);
    else positions.push(...a, ...c, ...b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

/** Flat rings round the middle at height `y`, facing up, each its own colour: the year rings of a stump, a pool deeper in its middle. */
function flatRings(radii: readonly number[], colours: readonly THREE.ColorRepresentation[], y: number, sides: number): THREE.BufferGeometry {
  const point = (radius: number, k: number): Vec3 => {
    const angle = (k / sides) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  };
  return merge(
    radii.map((outer, band) => {
      const inner = band === 0 ? 0 : radii[band - 1];
      const triangles: Triangle[] = [];
      for (let k = 0; k < sides; k++) {
        if (inner === 0) triangles.push([[0, y, 0], point(outer, k), point(outer, k + 1)]);
        else triangles.push([point(inner, k), point(outer, k), point(outer, k + 1)], [point(inner, k), point(outer, k + 1), point(inner, k + 1)]);
      }
      return paint(facingUp(triangles), colours[band]);
    }),
  );
}

/** A steady "random" number from 0 to 1 for a point, so the same stone always grows the same moss. */
function scatter(x: number, z: number): number {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Paints stone from dark at its foot to light higher up, with a cap of moss
 * over its top: each triangle higher than `mossFrom` of the way up (give or
 * take `ragged`, so the edge of the moss is uneven) is moss. The stone takes
 * `stoneTint` of the instance colour; the moss always keeps its own green.
 * With a `lean` it reaches further down on that side, and less far on the other.
 */
function paintMossy(
  geometry: THREE.BufferGeometry,
  dark: THREE.ColorRepresentation,
  light: THREE.ColorRepresentation,
  moss: THREE.ColorRepresentation,
  mossFrom: number,
  ragged: number,
  stoneTint: number,
  lean: readonly [x: number, z: number] = [0, 0],
): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    low = Math.min(low, positions.getY(i));
    high = Math.max(high, positions.getY(i));
  }
  const stoneDark = new THREE.Color(dark);
  const stoneLight = new THREE.Color(light);
  const mossDeep = new THREE.Color(moss);
  const mossSun = new THREE.Color(moss).offsetHSL(0, 0, 0.06);
  const colour = new THREE.Color();
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const grown: boolean[] = [];
  for (let i = 0; i + 2 < positions.count; i += 3) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      x += positions.getX(i + k) / 3;
      y += positions.getY(i + k) / 3;
      z += positions.getZ(i + k) / 3;
    }
    const share = (y - low) / (high - low || 1);
    const mossy = share + x * lean[0] + z * lean[1] > mossFrom + (scatter(x, z) * 2 - 1) * ragged;
    grown.push(mossy);
    if (mossy) colour.copy(mossDeep).lerp(mossSun, smoothstep(mossFrom, 1, share));
    else colour.copy(stoneDark).lerp(stoneLight, share);
    for (let k = 0; k < 3; k++) {
      colour.toArray(colors, (i + k) * 3);
      traits[(i + k) * 2] = mossy ? 0 : stoneTint;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return madeOf(madeOf(flat, "rock"), "moss", (corner) => grown[Math.floor(corner / 3)]);
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/** One little leaf on a vine, hanging from `p` and pointing round `turn`. */
function vineLeaf(p: Vec3, turn: number): Triangle {
  return [p, [p[0] + Math.cos(turn) * 0.17, p[1] - 0.05, p[2] + Math.sin(turn) * 0.17], [p[0] + Math.cos(turn + 0.7) * 0.1, p[1] - 0.14, p[2] + Math.sin(turn + 0.7) * 0.1]];
}

/** A vine hanging from `top` through `middle` to `foot`, with two little leaves on it. */
function vine(top: Vec3, middle: Vec3, foot: Vec3, turn: number): THREE.BufferGeometry[] {
  return [
    paint(limb(top, middle, 0.045, 0.04, 3), VINE.rope),
    paint(limb(middle, foot, 0.04, 0.032, 3), VINE.rope),
    paint(twoSided([vineLeaf(middle, turn), vineLeaf(foot, turn + 2.2)]), VINE.leaf),
  ];
}

/**
 * A big jungle tree: a tall straight trunk and a thick, lumpy crown of five
 * great clumps of leaves on branches of their own, with vines hanging from
 * it. The crown is high, so the camera that follows Milo sees under it.
 */
function buildCanopyTree(): THREE.BufferGeometry {
  const { reach, height } = TREE_SIZE.canopy;
  const post = TREE_TRUNK.canopy;
  const parts: THREE.BufferGeometry[] = [
    // The foot goes down into the ground; the top is hidden in the leaves.
    paintGradient(
      turned(
        [
          [post * 1.38, -0.3],
          [post * 1.1, 0.4],
          [post * 0.86, 2.6],
          [post * 0.62, 5.0],
          [post * 0.4, 5.9],
        ],
        7,
      ),
      TRUNKS.canopyDark,
      TRUNKS.canopy,
    ),
  ];
  const clump = (radius: number, p: Vec3, squash: number, detail: number, seed: number) =>
    madeOf(paintGradient(faceted(at(lumpy(detail, seed, 0.92, 1), { p, s: [radius, radius * squash, radius] })), LEAF_SHADE, LEAF_LIGHT, 1), "crown");

  // The top of the crown, right on the trunk. Its highest corner is exactly as high as the tree.
  const topRadius = 1.35;
  const topSquash = 0.74;
  parts.push(clump(topRadius, [0.05, height - topRadius * topSquash, 0], topSquash, 1, 21));

  // Four big clumps round it, out to the edge of the crown, each on a branch of its own.
  const sideRadius = 1.12;
  const sideOut = reach - sideRadius - 0.03;
  for (let i = 0; i < 4; i++) {
    const angle = 0.35 + (i * Math.PI) / 2;
    const y = 5.35 + (i % 2) * 0.3;
    const centre = out(angle, sideOut, y);
    parts.push(
      paintGradient(limb([0, 4.2 + (i % 2) * 0.3, 0], [centre[0] * 0.8, y - 0.2, centre[2] * 0.8], 0.14, 0.07, 5), TRUNKS.canopyDark, TRUNKS.canopy),
    );
    parts.push(clump(sideRadius, centre, 0.72, 0, 22 + i));
  }
  // Two smaller clumps lower down, between the big ones, so the crown looks thick from below.
  for (let i = 0; i < 2; i++) {
    const angle = 0.35 + Math.PI / 4 + i * Math.PI;
    parts.push(clump(0.78, out(angle, 1.15, 4.7), 0.8, 0, 30 + i));
  }
  // Vines hang from three of the big clumps, well above Milo's head.
  for (let i = 0; i < 3; i++) {
    const angle = 0.65 + (i * Math.PI) / 2;
    parts.push(...vine(out(angle, 1.75, 5.0), out(angle, 1.95, 4.0 - (i % 2) * 0.2), out(angle + 0.06, 1.85, 3.1 + (i % 2) * 0.35), angle));
  }
  return swayByHeight(merge(parts), 0.05);
}

/** How far a palm's crown stands to the side of its foot (towards +x): palms never grow quite straight. */
const PALM_LEAN = 0.25;
/** How high the top of a palm's trunk is, where its leaves grow from. */
const PALM_CROWN = 5.4;

/**
 * One long feathery leaf growing from the origin along +x: it rises, then
 * droops at its tip. Its leaflets hang down from the rib on both sides.
 */
function featherLeaf(length: number, rise: number, droop: number, width: number): THREE.BufferGeometry {
  const stations = [0, 0.34, 0.68, 1];
  const widths = [0.18, 1, 0.85, 0];
  const rows = stations.map((t, k): Vec3[] => {
    const x = length * t;
    const y = rise * Math.sin(Math.PI * 0.9 * t) - droop * t * t;
    const w = width * widths[k];
    const hang = w * 0.35;
    return [
      [x, y - hang, -w],
      [x, y, 0],
      [x, y - hang, w],
    ];
  });
  return madeOf(paintGradient(sheet(rows), LEAF_SHADE, LEAF_LIGHT, 1), "leaf");
}

/** A coconut palm by the water: a ringed trunk that leans a little, long feathery leaves and a few coconuts. */
function buildPalm(): THREE.BufferGeometry {
  const crown = PALM_CROWN;
  const rings = 5;
  const bend = (y: number) => PALM_LEAN * Math.max(0, y / crown) ** 2;
  const thickness = (y: number) => TREE_TRUNK.palm * (1 - 0.22 * Math.max(0, y / crown));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < rings; i++) {
    // The foot goes down into the ground.
    const y0 = i === 0 ? -0.3 : (i / rings) * crown;
    const y1 = ((i + 1) / rings) * crown;
    const x0 = bend(y0);
    const x1 = bend(y1);
    // Each ring is a little cup, wider at its top than the foot of the next.
    const ring = cylinder(thickness(y1) * 1.06, thickness(y0) * 0.98, Math.hypot(x1 - x0, y1 - y0) + 0.02, 6, true);
    at(ring, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] });
    parts.push(paintGradient(ring, TRUNKS.palmDark, TRUNKS.palm));
  }
  const top: Vec3 = [bend(crown), crown, 0];
  parts.push(madeOf(paint(at(ball(0.28, 0), { p: top, s: [1, 0.8, 1] }), "#c4c4c4", 1), "leaf"));
  for (const [x, y, z] of [
    [0.2, -0.2, 0.12],
    [-0.12, -0.24, -0.16],
    [0.02, -0.28, 0.22],
  ] as const) {
    parts.push(part(ball(0.13, 0), TRUNKS.coconut, { p: [top[0] + x, top[1] + y, top[2] + z] }));
  }
  // Seven long leaves droop all round, and three more stand up between them.
  for (let i = 0; i < 7; i++) parts.push(at(pointed(featherLeaf(1.6, 0.42, 0.85, 0.3), (i / 7) * Math.PI * 2 + 0.2), { p: top }));
  for (let i = 0; i < 3; i++) parts.push(at(pointed(featherLeaf(1.2, 0.62, 0.35, 0.26), (i / 3) * Math.PI * 2 + 0.65), { p: top }));
  return swayByHeight(merge(parts), 0.1);
}

/** One long paddle leaf of a banana plant, growing from the origin along +x. */
function paddleLeaf(length: number, rise: number, droop: number, width: number): THREE.BufferGeometry {
  const stations = [0, 0.3, 0.66, 1];
  const widths = [0.1, 0.92, 1, 0.14];
  const rows = stations.map((t, k): Vec3[] => {
    const x = length * t;
    const y = rise * Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2)) - droop * t ** 3;
    const w = width * widths[k];
    return [
      [x, y - w * 0.18, -w],
      [x, y, 0],
      [x, y - w * 0.18, w],
    ];
  });
  return madeOf(paintGradient(sheet(rows), LEAF_SHADE, LEAF_LIGHT, 1), "leaf");
}

/** A banana plant: a green stem with six great paddle leaves, and a bunch of bananas with a purple bud below it. */
function buildBanana(): THREE.BufferGeometry {
  const stemTop = 1.95;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      turned(
        [
          [0.27, -0.3],
          [0.25, 0.4],
          [0.2, 1.5],
          [0.15, stemTop + 0.05],
        ],
        6,
      ),
      TRUNKS.bananaDark,
      TRUNKS.banana,
    ),
  ];
  const top: Vec3 = [0, stemTop, 0];
  // Three leaves stand up; three arch right out and droop.
  for (let i = 0; i < 6; i++) {
    const leaf = i % 2 === 0 ? paddleLeaf(1.0, 1.1, 0.05, 0.3) : paddleLeaf(1.5, 0.75, 0.7, 0.34);
    parts.push(at(pointed(leaf, (i / 6) * Math.PI * 2 + 0.3), { p: top }));
  }
  // The bunch hangs on a curved stalk, and the bud below it, all well above Milo's head.
  const bend: Vec3 = [0.42, 1.78, 0.1];
  parts.push(paint(limb([0.1, stemTop - 0.1, 0.05], bend, 0.045, 0.035, 4), BANANA.stalk));
  parts.push(paint(limb(bend, [0.5, 1.6, 0.12], 0.035, 0.03, 4), BANANA.stalk));
  parts.push(paintGradient(faceted(at(lumpy(0, 77, 0.9, 1.05), { p: [0.5, 1.55, 0.12], s: [0.18, 0.24, 0.18] })), BANANA.fruitShade, BANANA.fruit));
  parts.push(paintGradient(faceted(at(lumpy(0, 78, 0.9, 1.05), { p: [0.52, 1.32, 0.12], s: [0.15, 0.18, 0.15] })), BANANA.fruitShade, BANANA.fruit));
  parts.push(part(cone(0.08, 0.24, 5), BANANA.bud, { p: [0.53, 1.12, 0.12], r: [Math.PI, 0, 0] }));
  return swayByHeight(merge(parts), 0.08);
}

const TREE_BUILDERS: Record<TreeKind, () => THREE.BufferGeometry> = {
  canopy: buildCanopyTree,
  palm: buildPalm,
  banana: buildBanana,
};

/** One tree of each kind, built to fit the size the jungle plans with. */
export function buildTree(kind: TreeKind): THREE.BufferGeometry {
  return TREE_BUILDERS[kind]();
}

/** How far each kind of tree spreads its crown, for the shade under it. */
export const TREE_CROWN: Record<TreeKind, number> = {
  canopy: TREE_SIZE.canopy.reach,
  palm: TREE_SIZE.palm.reach,
  banana: TREE_SIZE.banana.reach,
};

// ---------------------------------------------------------------------------
// The great kapok tree
// ---------------------------------------------------------------------------

/** The gem hidden between the kapok's roots. */
const KAPOK_GEM = "jungle-gem-kapok";

/** How the kapok's great roots are shaped, for a trunk of radius 1: where they leave the trunk, how far past it they run, how tall and how thick they are. */
const ROOT = { inner: 0.55, past: 2.3, tall: 2.3, thick: 0.26 } as const;
/** Milo steps over anything lower than this. */
const STEP_OVER = 0.4;

/** How high a root of the kapok stands, `d` from the middle of its trunk. */
function rootHeight(spec: KapokSpec, d: number): number {
  const inner = spec.trunkRadius * ROOT.inner;
  const outer = spec.trunkRadius + ROOT.past;
  return ROOT.tall * Math.max(0, 1 - (d - inner) / (outer - inner)) ** 1.3;
}

/**
 * Which way each of the five roots runs, round from +x towards +z in the
 * tree's own space: they are spread evenly, except that two stand far apart
 * on either side of the gem, so a child can walk right up to it.
 */
function rootAngles(spec: KapokSpec): number[] {
  const gem = GEMS.find((each) => each.id === KAPOK_GEM);
  let gap = 0;
  if (gem) {
    const dx = gem.x - spec.x;
    const dz = gem.z - spec.z;
    const cos = Math.cos(spec.yaw);
    const sin = Math.sin(spec.yaw);
    gap = Math.atan2(sin * dx + cos * dz, cos * dx - sin * dz);
  }
  const room = 0.8;
  const step = (Math.PI * 2 - room * 2) / 4;
  return Array.from({ length: 5 }, (_, k) => gap + room + k * step);
}

/** A wall Milo bumps into, standing in one of the kapok's roots, in the tree's own space. */
export interface RootWall {
  /** Which way the root runs, round from +x towards +z. */
  angle: number;
  x: number;
  z: number;
  /** Height of the middle of the wall above the foot of the tree. */
  y: number;
  halfLength: number;
  halfHeight: number;
  halfThickness: number;
}

/**
 * The walls inside the kapok's roots: two to each root, a tall one by the
 * trunk and a lower one further out. Past them the root is low enough to
 * step over.
 */
export function kapokRootWalls(spec: KapokSpec): RootWall[] {
  const R = spec.trunkRadius;
  const inner = R * ROOT.inner;
  const outer = R + ROOT.past;
  // Where the root gets lower than Milo can step up.
  const low = inner + (outer - inner) * (1 - (STEP_OVER / ROOT.tall) ** (1 / 1.3));
  const start = R * 0.85;
  const middle = (start + low) / 2;
  const walls: RootWall[] = [];
  for (const angle of rootAngles(spec)) {
    for (const [from, to] of [
      [start, middle],
      [middle, low],
    ]) {
      const top = rootHeight(spec, from);
      const centre = (from + to) / 2;
      walls.push({
        angle,
        x: Math.cos(angle) * centre,
        z: Math.sin(angle) * centre,
        y: (top - 0.3) / 2,
        halfLength: (to - from) / 2,
        halfHeight: (top + 0.3) / 2,
        halfThickness: ROOT.thick / 2 + 0.05,
      });
    }
  }
  return walls;
}

/** One great root of the kapok, like a wall: tall by the trunk, running out along +x and down into the ground, thinner towards its tip. */
function rootFin(spec: KapokSpec): THREE.BufferGeometry {
  const inner = spec.trunkRadius * ROOT.inner;
  const outer = spec.trunkRadius + ROOT.past;
  const shape = new THREE.Shape();
  shape.moveTo(inner, -0.3);
  shape.lineTo(outer, -0.3);
  const steps = 7;
  for (let k = 0; k <= steps; k++) {
    const d = outer - ((outer - inner) * k) / steps;
    shape.lineTo(d, rootHeight(spec, d) + (k === 0 ? 0.02 : 0));
  }
  const fin = extrude(shape, ROOT.thick, 0.06, 1);
  const positions = fin.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const t = Math.min(1, Math.max(0, (positions.getX(i) - inner) / (outer - inner)));
    positions.setZ(i, positions.getZ(i) * (1 - 0.55 * t));
  }
  fin.computeVertexNormals();
  return paintGradient(fin, KAPOK_COLOURS.barkDark, KAPOK_COLOURS.bark);
}

/**
 * The great kapok tree, the tallest in the jungle: a pale trunk with five
 * great roots like walls, and high above, branches holding up a crown as
 * wide as a house is long, hung with vines and seed pods. It is drawn on its
 * own, so its crown is painted its own green.
 */
export function buildKapok(spec: KapokSpec): THREE.BufferGeometry {
  const { trunkRadius: R, reach, height } = spec;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      turned(
        [
          [R, -0.3],
          [R * 0.96, 0.4],
          [R * 0.8, 1.6],
          [R * 0.7, 3],
          [R * 0.64, 5.5],
          [R * 0.58, 7.6],
          [R * 0.42, 8.6],
        ],
        12,
      ),
      KAPOK_COLOURS.barkDark,
      KAPOK_COLOURS.bark,
    ),
  ];
  for (const angle of rootAngles(spec)) parts.push(pointed(rootFin(spec), angle));

  // Five great branches spread from the top of the trunk.
  const crownFoot = 7.6;
  for (let i = 0; i < 5; i++) {
    const angle = 0.5 + (i / 5) * Math.PI * 2;
    parts.push(paintGradient(limb([0, crownFoot - 0.4, 0], out(angle, 3.2, 9.0 + (i % 2) * 0.3), 0.45, 0.2, 7), KAPOK_COLOURS.barkDark, KAPOK_COLOURS.bark));
  }
  const clump = (radius: number, p: Vec3, squash: number, detail: number, seed: number) =>
    paintGradient(faceted(at(lumpy(detail, seed, 0.92, 1), { p, s: [radius, radius * squash, radius] })), KAPOK_COLOURS.crown, KAPOK_COLOURS.crownLight);
  // A wide, flat-topped crown: one great clump in the middle and six round it, out to the edge.
  const middleRadius = 2.6;
  const middleSquash = 1 / middleRadius;
  parts.push(clump(middleRadius, [0, height - middleRadius * middleSquash, 0], middleSquash, 1, 120));
  const sideRadius = 2.05;
  const sideOut = reach - sideRadius - 0.05;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    parts.push(clump(sideRadius, out(angle, sideOut, 9.35 + (i % 2) * 0.3), 0.44, 1, 121 + i));
  }
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i / 4) * Math.PI * 2;
    parts.push(clump(1.5, out(angle, 2.4, 8.55), 0.45, 0, 130 + i));
  }
  // Vines hang down from the edge of the crown, still far above the roots.
  for (let i = 0; i < 4; i++) {
    const angle = 0.3 + (i / 4) * Math.PI * 2;
    parts.push(...vine(out(angle, 4.6, 8.8), out(angle, 4.8, 7.5), out(angle + 0.04, 4.7, 6.3 + (i % 2) * 0.4), angle));
  }
  // Seed pods hang under the crown.
  for (let i = 0; i < 3; i++) {
    const angle = 1.1 + (i / 3) * Math.PI * 2;
    parts.push(part(ball(0.14, 0), KAPOK_COLOURS.pod, { p: out(angle, 3.0, 8.05), s: [1, 1.6, 1] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Bushes, ferns, flowers and the things by the water
// ---------------------------------------------------------------------------

/** Five little petals round `centre`, for a blossom on a bush. */
function blossom(centre: Vec3, size: number): Triangle[] {
  const triangles: Triangle[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const petal = (aside: number): Vec3 => [centre[0] + Math.cos(a + aside) * size, centre[1] + 0.03, centre[2] + Math.sin(a + aside) * size];
    triangles.push([centre, petal(-0.32), petal(0.32)]);
  }
  return triangles;
}

/** A round leafy bush about as tall as Milo, with big pointed leaves sticking out and two bright blossoms. Painted in greys; the instance tint gives the green. */
export function buildBush(): THREE.BufferGeometry {
  const lump = (radius: number, p: Vec3, seed: number) =>
    madeOf(paintGradient(faceted(at(lumpy(0, seed, 0.95, 1.04), { p, s: [radius, radius * 0.88, radius] })), LEAF_SHADE, LEAF_LIGHT, 1), "crown");
  const parts: THREE.BufferGeometry[] = [lump(0.6, [0, 0.72, 0], 31), lump(0.5, [0.4, 0.34, 0.18], 32), lump(0.48, [-0.36, 0.32, -0.22], 33)];
  for (let i = 0; i < 6; i++) {
    const angle = 0.5 + (i / 6) * Math.PI * 2;
    const lift = i % 2 === 0 ? 0.08 : -0.06;
    const foot = out(angle, 0.4, 0.52 + lift);
    const tip = out(angle, 1.02, 0.44 + lift);
    parts.push(
      madeOf(paintGradient(
        sheet([
          [foot, foot, foot],
          [out(angle, 0.72, 0.64 + lift, -0.17), out(angle, 0.72, 0.66 + lift), out(angle, 0.72, 0.64 + lift, 0.17)],
          [tip, tip, tip],
        ]),
        LEAF_SHADE,
        LEAF_LIGHT,
        1,
      ), "leaf"),
    );
  }
  parts.push(paint(twoSided(blossom([0.28, 1.07, 0.24], 0.11)), FLOWERS[0]), paint(twoSided(blossom([-0.5, 0.74, 0.1], 0.1)), FLOWERS[1]));
  return leafy(at(merge(parts), { p: [0, -0.06, 0] }));
}

/** A fern: five fronds arching out from one spot. Painted in greys; the instance tint gives the green. */
export function buildFern(): THREE.BufferGeometry {
  const triangles: Triangle[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = 0.3 + (i / 5) * Math.PI * 2;
    const length = i % 2 === 0 ? 0.82 : 0.68;
    const rise = length / 0.82;
    const foot = out(angle, 0.04, 0.02);
    const middle = out(angle, length * 0.5, 0.5 * rise);
    const tip = out(angle, length, 0.18);
    const left = out(angle, length * 0.48, 0.42 * rise, -0.15);
    const right = out(angle, length * 0.48, 0.42 * rise, 0.15);
    triangles.push([foot, left, middle], [foot, middle, right], [middle, left, tip], [middle, tip, right]);
  }
  return swayByHeight(madeOf(paintGradient(facingUp(triangles), "#9c9c9c", "#ffffff", 1), "leaf"), 0.09);
}

/** A jungle flower: five wide petals cupped round a long yellow stamen. The petals are painted white and take their colour from the instance tint. */
export function buildFlower(): THREE.BufferGeometry {
  const top = 0.5;
  const petals: Triangle[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const point = (radius: number, aside: number, y: number): Vec3 => [Math.cos(angle + aside) * radius, y, Math.sin(angle + aside) * radius];
    const foot = point(0.03, 0, top);
    const tip = point(0.22, 0, top + 0.09);
    petals.push([foot, point(0.14, -0.42, top + 0.05), tip], [foot, tip, point(0.14, 0.42, top + 0.05)]);
  }
  const stem = new THREE.ConeGeometry(0.03, top, 3, 1, true).deleteAttribute("uv");
  return swayByHeight(
    merge([
      paint(normalsUp(at(stem, { p: [0, top / 2, 0] })), FLOWER.stem),
      paint(
        twoSided([
          [
            [0, 0.08, 0],
            [0.22, 0.18, 0.06],
            [0.16, 0.14, -0.08],
          ],
          [
            [0, 0.14, 0],
            [-0.2, 0.25, -0.04],
            [-0.14, 0.2, 0.08],
          ],
        ]),
        FLOWER.leaf,
      ),
      madeOf(paint(twoSided(petals), "#ffffff", 1), "petal"),
      paint(limb([0, top, 0], [0.04, top + 0.2, 0.02], 0.016, 0.012, 3), FLOWER.heart),
    ]),
    0.06,
  );
}

/** Cattails for the water's edge: four stalks, three with a brown velvet head, and three long blades. */
export function buildReeds(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: [x: number, z: number, height: number, lean: number, turn: number, head: boolean][] = [
    [0, 0, 1.55, 0.04, 0, true],
    [0.13, 0.07, 1.32, 0.09, 1.3, true],
    [-0.11, 0.09, 1.14, 0.12, 3.4, true],
    [0.03, -0.12, 0.95, 0.15, 4.6, false],
  ];
  for (const [x, z, height, lean, turn, head] of stalks) {
    const stalk = new THREE.ConeGeometry(0.03, height, 3, 1, true).deleteAttribute("uv");
    at(stalk, { p: [0, height / 2, 0] });
    const pieces = [paintGradient(normalsUp(stalk), REEDS.stalkDark, REEDS.stalk)];
    if (head) pieces.push(part(cylinder(0.055, 0.055, 0.28, 5, true), REEDS.head, { p: [0, height - 0.26, 0] }));
    for (const piece of pieces) parts.push(at(at(piece, { r: [lean, 0, 0] }), { p: [x, 0, z], r: [0, turn, 0] }));
  }
  parts.push(
    paint(
      twoSided([
        [
          [-0.03, 0, 0.02],
          [0.03, 0, -0.02],
          [0.3, 0.95, 0.12],
        ],
        [
          [-0.02, 0, -0.03],
          [0.02, 0, 0.03],
          [-0.26, 0.82, -0.16],
        ],
        [
          [0.01, 0, -0.03],
          [-0.01, 0, 0.03],
          [0.05, 0.7, -0.34],
        ],
      ]),
      REEDS.leaf,
    ),
  );
  return swayByHeight(merge(parts), 0.07);
}

/** A water lily's pad, lying flat on the water: round, with one slice missing. */
export function buildLilyPad(): THREE.BufferGeometry {
  const slices = 9;
  const notch = 0.32;
  const radius = 0.6;
  const positions: number[] = [];
  for (let i = 0; i < slices; i++) {
    const from = notch + (i / slices) * (Math.PI * 2 - notch * 2);
    const to = notch + ((i + 1) / slices) * (Math.PI * 2 - notch * 2);
    positions.push(0, 0, 0, Math.cos(to) * radius, 0, Math.sin(to) * radius, Math.cos(from) * radius, 0, Math.sin(from) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return paint(geometry, LILY.pad);
}

/** The pink flower some water lilies carry: two rings of pointed petals round a yellow heart. */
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

/** A bumpy rock with moss on its top. The stone is painted in greys and takes its colour from the instance tint; the moss keeps its own green. */
export function buildRock(): THREE.BufferGeometry {
  return paintMossy(faceted(lumpy(1, 909, 0.84, 1.14)), "#9c9c9c", "#ffffff", ROCK.moss, 0.72, 0.04, 1);
}

/** Paints a giant leaf, still in its own space: lighter along its middle rib, deeper green at its edges. */
function paintLeaf(geometry: THREE.BufferGeometry, halfWidth: number): THREE.BufferGeometry {
  paint(geometry, GIANT_LEAF.leaf);
  const positions = geometry.attributes.position;
  const colors = geometry.attributes.color;
  const light = new THREE.Color(GIANT_LEAF.leafLight);
  const edge = new THREE.Color(GIANT_LEAF.leaf);
  const mixed = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    mixed.copy(light).lerp(edge, smoothstep(0, 0.8, Math.abs(positions.getZ(i)) / halfWidth));
    colors.setXYZ(i, mixed.r, mixed.g, mixed.b);
  }
  return geometry;
}

/**
 * One giant heart-shaped leaf, in its own space: the stalk meets it at the
 * origin, its two round lobes reach back past the stalk, and it runs out
 * along +x, drooping towards its tip. A pale vein runs down its middle.
 */
function giantLeaf(length: number, width: number): THREE.BufferGeometry {
  const droop = (x: number) => -0.42 * (x / length) ** 2 * length;
  const row = (x: number, half: number, middleX = x): Vec3[] => [
    [x, droop(x) - half * 0.12, -half],
    [middleX, droop(middleX), 0],
    [x, droop(x) - half * 0.12, half],
  ];
  const rows = [row(-0.2 * length, 0.36 * width, 0.03 * length), row(0.28 * length, 0.5 * width), row(0.68 * length, 0.36 * width), row(length, 0)];
  const vein: Triangle[] = [];
  const rib = [0.03, 0.28, 0.68, 0.94].map((t): Vec3 => [t * length, droop(t * length) + 0.012, 0]);
  for (let i = 0; i < rib.length - 1; i++) {
    const [a, b] = [rib[i], rib[i + 1]];
    const w = 0.025 * (1 - i / rib.length);
    vein.push(
      [
        [a[0], a[1], -w],
        [b[0], b[1], -w * 0.7],
        [b[0], b[1], w * 0.7],
      ],
      [
        [a[0], a[1], -w],
        [b[0], b[1], w * 0.7],
        [a[0], a[1], w],
      ],
    );
  }
  return merge([paintLeaf(sheet(rows), 0.5 * width), paint(twoSided(vein), GIANT_LEAF.vein)]);
}

/**
 * A clump of giant leaves, twice as tall as a bunny: five great heart-shaped
 * leaves on long stalks, bowing out all round, with two new ones still
 * rolled up in the middle. A pup can hide under them, and so can a star.
 */
export function buildLeafClump(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = 0.3 + (i / 5) * Math.PI * 2;
    const top = out(angle, 0.5 + (i % 2) * 0.12, 1.62 + (i % 3) * 0.12);
    parts.push(paint(limb([0, -0.1, 0], top, 0.06, 0.035, 4), GIANT_LEAF.stalk));
    const leaf = giantLeaf(1.15 - (i % 2) * 0.1, 1);
    at(leaf, { r: [0, 0, -0.35 - (i % 2) * 0.1] });
    parts.push(at(pointed(leaf, angle), { p: top }));
  }
  parts.push(
    part(cone(0.07, 0.75, 4), GIANT_LEAF.leafLight, { p: [0.05, 0.36, 0.02], r: [0.08, 0, -0.06] }),
    part(cone(0.06, 0.6, 4), GIANT_LEAF.leafLight, { p: [-0.08, 0.28, -0.05], r: [-0.1, 0, 0.12] }),
  );
  return swayByHeight(merge(parts), 0.06);
}

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/**
 * An old tree stump, as wide and as high as the step Milo hops onto: rough
 * bark, a flat cut top with its year rings, roots at its foot, a patch of
 * moss and little shelf mushrooms on its side. Its foot goes down into the
 * ground.
 */
export function buildStump(step: StepSpec): THREE.BufferGeometry {
  const { radius: R, height: H } = step;
  const rng = createRng(WORLD.seed + Math.round(Math.abs(step.x * 13 + step.z * 7)));
  const parts: THREE.BufferGeometry[] = [
    paintGradient(
      faceted(
        turned(
          [
            [R * 1.04, -0.45],
            [R * 1.02, 0.05],
            [R * 0.97, 0.35],
            [R * 0.95, H * 0.6],
            [R * 0.94, H - 0.04],
            [R * 0.9, H],
          ],
          10,
        ),
      ),
      STUMP.barkDark,
      STUMP.bark,
    ),
    flatRings([R * 0.22, R * 0.5, R * 0.62, R * 0.9], [STUMP.heart, STUMP.top, STUMP.ring, STUMP.top], H, 14),
  ];
  // Roots spread out at its foot.
  for (let k = 0; k < 4; k++) {
    const angle = (k / 4) * Math.PI * 2 + rng() * 0.5;
    const root = faceted(at(lumpy(0, 600 + k, 0.92, 1), { s: [0.22, 0.2, 0.17] }));
    parts.push(paintGradient(at(pointed(root, angle), { p: out(angle, R * 0.86, 0.04) }), STUMP.barkDark, STUMP.bark));
  }
  // A patch of moss, and two shelf mushrooms.
  const side = rng() * Math.PI * 2;
  parts.push(part(ball(0.2, 0), STUMP.moss, { p: out(side, R * 0.9, H * 0.7), s: [1, 0.55, 1] }));
  parts.push(part(ball(0.15, 0), STUMP.cap, { p: out(side + 2.1, R * 0.92, H * 0.45), s: [1, 0.32, 1] }));
  parts.push(part(ball(0.12, 0), STUMP.cap, { p: out(side + 2.5, R * 0.92, H * 0.25 + 0.15), s: [1, 0.32, 1] }));
  return merge(parts);
}

/** A flat stone that stands on the bed of the plunge pool with its top just out of the water. */
export function buildPoolStone(step: StepSpec): THREE.BufferGeometry {
  const { radius: R, height: H } = step;
  const foot = 0.25;
  const lip = 0.05;
  return merge([
    paintGradient(faceted(at(cylinder(R * 0.95, R, H - lip + foot, 9), { p: [0, (H - lip - foot) / 2, 0] })), POOL_STONE.side, POOL_STONE.top),
    paint(at(cylinder(R * 0.85, R * 0.93, lip, 9), { p: [0, H - lip / 2, 0] }), POOL_STONE.top),
    // A little moss at the waterline.
    part(ball(0.17, 0), POOL_STONE.moss, { p: [R * 0.78, H - 0.18, 0.2], s: [1, 0.5, 1] }),
    part(ball(0.13, 0), POOL_STONE.moss, { p: [-R * 0.55, H - 0.2, -R * 0.6], s: [1, 0.5, 1] }),
  ]);
}

/**
 * A giant flower, wider than a hut: six broad petals with pale spots, deeper
 * in colour where they meet, spread round a springy cushion of pollen, the
 * part Milo lands on. The cushion is exactly as high as the springy top and
 * almost as wide; the petals reach well out past it. `colour` picks its
 * petals' colour.
 */
export function buildBigFlower(spec: BouncerSpec, colour: number): THREE.BufferGeometry {
  const { capRadius: R, capHeight: H } = spec;
  const which = colour % BIG_FLOWER.petals.length;
  const parts: THREE.BufferGeometry[] = [
    // The green bulb it grows from; its foot goes into the ground.
    paintGradient(
      turned(
        [
          [R * 0.72, -0.25],
          [R * 0.8, 0.12],
          [R * 0.76, H * 0.55],
        ],
        12,
      ),
      BIG_FLOWER.leaf,
      BIG_FLOWER.base,
    ),
    // The springy cushion, a little darker round its side and at its heart.
    paintFaces(
      turned(
        [
          [R * 0.9, H * 0.6],
          [R * 0.95, H * 0.8],
          [R * 0.9, H * 0.94],
          [R * 0.62, H * 0.99],
          [R * 0.26, H],
          [0, H],
        ],
        16,
      ),
      (middle) => (middle.y < H * 0.9 || Math.hypot(middle.x, middle.z) < R * 0.2 ? BIG_FLOWER.middleShade : BIG_FLOWER.middle),
    ),
  ];
  // Pale specks of pollen in a ring on the cushion.
  for (let k = 0; k < 7; k++) {
    const angle = (k / 7) * Math.PI * 2 + 0.2;
    const d = R * (k % 2 === 0 ? 0.48 : 0.66);
    const y = d < R * 0.62 ? lerp(H, H * 0.99, (d - R * 0.26) / (R * 0.36)) : H * 0.99;
    parts.push(part(disc(R * 0.06, 6), BIG_FLOWER.speck, { p: out(angle, d, y - 0.004) }));
  }
  const petals = 6;
  for (let k = 0; k < petals; k++) {
    const angle = 0.25 + (k / petals) * Math.PI * 2;
    const station = (d: number, y: number, half: number, cup: number): Vec3[] => [out(angle, d, y + cup, -half), out(angle, d, y), out(angle, d, y + cup, half)];
    const rows = [
      station(R * 0.5, H * 0.42, R * 0.22, H * 0.04),
      station(R * 0.95, H * 0.74, R * 0.5, H * 0.1),
      station(R * 1.38, H * 0.84, R * 0.6, H * 0.1),
      station(R * 1.74, H * 0.68, R * 0.12, 0),
    ];
    // Deeper in colour under the cushion, where the petals meet.
    parts.push(paintFaces(sheet(rows), (middle) => (Math.hypot(middle.x, middle.z) < R * 0.9 ? BIG_FLOWER.petalShade[which] : BIG_FLOWER.petals[which])));
    // A pale spot on the petal, just above it.
    const a = new THREE.Vector3(...rows[1][1]);
    const b = new THREE.Vector3(...rows[2][1]);
    const across = new THREE.Vector3(...rows[2][2]).sub(new THREE.Vector3(...rows[2][0]));
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), across).normalize();
    if (normal.y < 0) normal.negate();
    const centre = a.lerp(b, 0.62).addScaledVector(normal, 0.03);
    parts.push(part(disc(R * 0.15, 7), BIG_FLOWER.spot, { p: [centre.x, centre.y, centre.z], r: turnTo(normal, UP) }));
  }
  // Three big leaves lie on the ground between the petals, reaching out past them.
  for (let k = 0; k < 3; k++) {
    const angle = 0.25 + Math.PI / 6 + (k / 3) * Math.PI * 2;
    const foot = out(angle, R * 0.7, 0.05);
    const tip = out(angle, R * 1.78, 0.05);
    parts.push(
      paintGradient(
        sheet([
          [foot, foot, foot],
          [out(angle, R * 1.25, 0.2, -R * 0.3), out(angle, R * 1.25, 0.26), out(angle, R * 1.25, 0.2, R * 0.3)],
          [tip, tip, tip],
        ]),
        BIG_FLOWER.leaf,
        BIG_FLOWER.base,
      ),
    );
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The great mossy boulders
// ---------------------------------------------------------------------------

/** How high up a mossy boulder is cut flat, as a share of its half height: a flat top says that one can climb it. */
const BOULDER_TOP = 0.9;

/** A great round boulder, green with moss on top, with a little fern growing in the moss. */
export function buildMossyBoulder(spec: BoulderSpec): THREE.BufferGeometry {
  const { radius: r, height: h } = spec;
  const seed = 400 + Math.round(Math.abs(spec.x * 7 + spec.z * 13));
  // An old stone that has lost pieces: cut flat on four sides, and on top, where Milo stands.
  const whole = lumpy(2, seed, 0.97, 1);
  const { position } = whole.attributes;
  const cuts = [0.3, 1.8, 3.5, 4.9].map((angle, i) => ({ x: Math.cos(angle) * 0.96, y: i % 2 === 0 ? 0.28 : -0.1, z: Math.sin(angle) * 0.96, deep: 0.74 + (i % 3) * 0.05 }));
  for (let i = 0; i < position.count; i++) {
    let [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    for (const cut of cuts) {
      const over = Math.max(0, x * cut.x + y * cut.y + z * cut.z - cut.deep);
      [x, y, z] = [x - cut.x * over, y - cut.y * over, z - cut.z * over];
    }
    position.setXYZ(i, x, Math.min(y, BOULDER_TOP), z);
  }
  const stone = faceted(at(whole, { p: [0, h * 0.38, 0], s: [r, (h * 0.62) / BOULDER_TOP, r] }));
  const fern = out(2.6, r * 0.7, 0.02);
  const sprig: Triangle[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = 2.6 + (i - 2) * 0.62;
    const foot = out(angle, 0.02, 0);
    const tip = out(angle, 0.4, 0.12);
    sprig.push([foot, out(angle, 0.2, 0.24, -0.09), tip], [foot, tip, out(angle, 0.2, 0.24, 0.09)]);
  }
  return at(
    merge([
      paintMossy(stone, BOULDER.stoneDark, BOULDER.stone, BOULDER.moss, 0.92, 0.09, 0, [-0.34 / r, 0.2 / r]),
      paint(at(facingUp(sprig), { p: fern }), BOULDER.fern),
    ]),
    { r: [0, spec.yaw, 0] },
  );
}

// ---------------------------------------------------------------------------
// Milo's hut on stilts
// ---------------------------------------------------------------------------

const HUT_SHAPE = {
  /** The top of the floor, up on the stilts. */
  floor: 1.25,
  /** Half the width of the room, and how high its walls stand above the floor. */
  half: 1.1,
  wall: 1.5,
  /** Half the width of the floor, how far it reaches behind the room, and in front of it, where the door is. */
  deck: 1.32,
  back: 1.32,
  porch: 1.95,
  /** The roof: three tiers of big leaves, each from its eaves (half its width, and how high) up to its top. */
  roof: [
    { eaves: 1.62, from: 2.68, top: 1.04, to: 3.28 },
    { eaves: 1.2, from: 3.12, top: 0.6, to: 3.74 },
    { eaves: 0.78, from: 3.6, top: 0, to: 4.3 },
  ],
  /** The little flower on top of the roof. */
  flower: 0.1,
} as const;

/** How high the floor of the hut is: higher than Milo's head. */
export const HUT_FLOOR = HUT_SHAPE.floor;
/** How far from its middle the hut is solid: its walls, its stilts and the eaves of its roof. */
export const HUT_WALL = 1.72;
/** How high the hut stands, to the top of the flower on its roof. */
export const HUT_HEIGHT = HUT_SHAPE.roof[2].to + 0.2 + HUT_SHAPE.flower;
/**
 * Boxes round the porch and the ladder, which stand out in front of the
 * walls (+z), so Milo bumps into them rather than running through: half
 * their width, where they begin and end along z, and how high they reach.
 */
export const HUT_FRONT = [
  { half: HUT_SHAPE.deck, from: HUT_SHAPE.half, to: HUT_SHAPE.porch, top: HUT_SHAPE.floor + 0.6 },
  { half: 0.42, from: HUT_SHAPE.porch, to: 2.3, top: HUT_SHAPE.floor },
] as const;

/**
 * Milo's house in Jungle Falls: a little wooden hut up on stilts, with a
 * porch and a ladder at the front (+z), a round-topped door, round windows
 * with shutters, and a roof of big leaves in three tiers with a flower on top.
 */
export function buildHut(): THREE.BufferGeometry {
  const { floor, half, wall, deck, back, porch } = HUT_SHAPE;
  const parts: THREE.BufferGeometry[] = [];

  // Six stilts, with braces between them, and the floor on top.
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [-1.15, porch - 0.16],
    [1.15, porch - 0.16],
  ] as const) {
    const tall = floor + 0.22;
    parts.push(paintGradient(at(cylinder(0.11, 0.13, tall, 6), { p: [x, tall / 2 - 0.3, z] }), HUT.stiltDark, HUT.stilt));
  }
  for (const x of [-1, 1]) {
    parts.push(paint(rod([x, 0.25, -1], [x, floor - 0.2, 1], 0.05, 4), HUT.stiltDark), paint(rod([x, 0.25, 1], [x, floor - 0.2, -1], 0.05, 4), HUT.stiltDark));
  }
  parts.push(paintGradient(at(box(deck * 2, 0.16, back + half), { p: [0, floor - 0.08, (half - back) / 2] }), HUT.deckDark, HUT.deck));
  // The porch is made of planks, with gaps between them.
  const planks = 4;
  const plank = (porch - half) / planks;
  for (let i = 0; i < planks; i++) {
    parts.push(paintGradient(at(box(deck * 2, 0.12, plank - 0.025), { p: [0, floor - 0.06, half + plank * (i + 0.5)] }), HUT.deckDark, i % 2 ? HUT.deck : HUT.wall));
  }

  // The room: plank walls with battens and corner posts.
  parts.push(paintGradient(at(box(half * 2, wall, half * 2), { p: [0, floor + wall / 2, 0] }), HUT.wallDark, HUT.wall));
  for (const y of [floor + 0.5, floor + 1.05]) {
    parts.push(
      part(box(half * 2 + 0.04, 0.07, 0.05), HUT.board, { p: [0, y, -half - 0.02] }),
      part(box(0.05, 0.07, half * 2 + 0.04), HUT.board, { p: [-half - 0.02, y, 0] }),
      part(box(0.05, 0.07, half * 2 + 0.04), HUT.board, { p: [half + 0.02, y, 0] }),
    );
  }
  for (const [x, z] of [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ] as const) {
    parts.push(part(cylinder(0.075, 0.075, wall + 0.1, 6), HUT.stilt, { p: [x, floor + (wall + 0.1) / 2, z] }));
  }

  // The round-topped door in a pale frame, at the front.
  const front = half + 0.03;
  parts.push(
    part(box(0.84, 1.0, 0.06), HUT.frame, { p: [0, floor + 0.5, front] }),
    part(cylinder(0.42, 0.42, 0.06, 12), HUT.frame, { p: [0, floor + 1.0, front], r: [Math.PI / 2, 0, 0] }),
    paintGradient(at(box(0.64, 0.96, 0.08), { p: [0, floor + 0.48, front + 0.02] }), HUT.doorDark, HUT.door),
    part(cylinder(0.32, 0.32, 0.08, 12), HUT.door, { p: [0, floor + 0.96, front + 0.02], r: [Math.PI / 2, 0, 0] }),
    part(ball(0.06, 0), HUT.knob, { p: [0.2, floor + 0.55, front + 0.08] }),
  );

  // A round window with two shutters on each side.
  for (const side of [-1, 1]) {
    const x = side * (half + 0.03);
    parts.push(
      part(cylinder(0.3, 0.3, 0.06, 12), HUT.frame, { p: [x, floor + 0.85, 0], r: [0, 0, Math.PI / 2] }),
      part(cylinder(0.22, 0.22, 0.07, 12), HUT.window, { p: [x + side * 0.005, floor + 0.85, 0], r: [0, 0, Math.PI / 2] }),
      part(box(0.04, 0.52, 0.2), HUT.shutter, { p: [x + side * 0.02, floor + 0.85, -0.44] }),
      part(box(0.04, 0.52, 0.2), HUT.shutter, { p: [x + side * 0.02, floor + 0.85, 0.44] }),
    );
  }

  // A little rail round the sides of the porch.
  for (const side of [-1, 1]) {
    const x = side * (deck - 0.07);
    parts.push(
      part(cylinder(0.05, 0.05, 0.6, 6), HUT.stilt, { p: [x, floor + 0.3, porch - 0.08] }),
      paint(rod([x, floor + 0.55, half], [x, floor + 0.55, porch - 0.08], 0.035, 4), HUT.ladder),
    );
  }

  // The ladder, from the porch down to the ground in front of it.
  const ladderTop = porch - 0.04;
  const ladderFoot = HUT_FRONT[1].to;
  for (const side of [-1, 1]) parts.push(paint(rod([side * 0.32, floor + 0.02, ladderTop], [side * 0.32, -0.12, ladderFoot], 0.05, 5), HUT.ladder));
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const y = lerp(floor + 0.02, -0.12, t);
    const z = lerp(ladderTop, ladderFoot, t);
    parts.push(paint(rod([-0.32, y, z], [0.32, y, z], 0.035, 4), HUT.ladder));
  }

  // The roof: three tiers of big leaves, square, each with a fringe of leaf tips hanging from its eaves.
  HUT_SHAPE.roof.forEach((tier, k) => {
    const slab = turned(
      [
        [tier.eaves * Math.SQRT2, tier.from],
        [Math.max(0.001, tier.top * Math.SQRT2), tier.to],
      ],
      4,
    );
    parts.push(paintGradient(at(slab, { r: [0, Math.PI / 4, 0] }), HUT.roofUnder, HUT.roof[k]));
    const tips = Math.max(3, Math.round((tier.eaves * 2) / 0.5));
    const fringe: Triangle[] = [];
    for (let j = 0; j < tips; j++) {
      const x0 = -tier.eaves + (j / tips) * tier.eaves * 2;
      const x1 = -tier.eaves + ((j + 1) / tips) * tier.eaves * 2;
      fringe.push([
        [x0, tier.from + 0.03, tier.eaves],
        [(x0 + x1) / 2, tier.from - 0.2, tier.eaves + 0.06],
        [x1, tier.from + 0.03, tier.eaves],
      ]);
    }
    for (let s = 0; s < 4; s++) parts.push(paint(at(twoSided(fringe, "each"), { r: [0, (s * Math.PI) / 2, 0] }), HUT.roof[(k + 1) % 3]));
  });
  // Underneath the eaves, seen from below.
  parts.push(part(disc(HUT_SHAPE.roof[0].eaves * Math.SQRT2, 4), HUT.roofUnder, { p: [0, HUT_SHAPE.roof[0].from, 0], r: [Math.PI, Math.PI / 4, 0] }));
  // A sprout with a flower on top.
  const peak = HUT_SHAPE.roof[2].to;
  parts.push(
    paint(
      twoSided([
        [
          [0, peak - 0.05, 0],
          [0.22, peak + 0.12, 0.05],
          [0.1, peak + 0.06, -0.08],
        ],
        [
          [0, peak - 0.05, 0],
          [-0.2, peak + 0.14, -0.04],
          [-0.12, peak + 0.06, 0.08],
        ],
      ]),
      HUT.roof[1],
    ),
    paint(rod([0, peak - 0.1, 0], [0, peak + 0.2, 0], 0.025, 4), HUT.roof[2]),
    part(ball(HUT_SHAPE.flower, 1), HUT.flower, { p: [0, peak + 0.2, 0] }),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Lulu's warm pool
// ---------------------------------------------------------------------------

/** Lulu's warm pool: clear water, deeper in the middle, in a ring of round stones with moss and pink flowers between them. The pups float in it. */
export function buildWarmPool(radius: number): THREE.BufferGeometry {
  const rng = createRng(WORLD.seed + 7170);
  const parts: THREE.BufferGeometry[] = [flatRings([radius * 0.55, radius - 0.1], [WARM_POOL.waterDeep, WARM_POOL.water], 0.09, 24)];
  const stones = 15;
  for (let i = 0; i < stones; i++) {
    const angle = (i / stones) * Math.PI * 2 + rng() * 0.12;
    const size = 0.3 + rng() * 0.1;
    const stone = faceted(at(lumpy(0, 500 + i, 0.9, 1.04), { s: [size, size * 0.6, size * 1.25] }));
    parts.push(paintGradient(at(pointed(stone, angle), { p: out(angle, radius - 0.03, 0.06) }), WARM_POOL.stoneDark, WARM_POOL.stone));
  }
  for (let i = 0; i < 5; i++) {
    const angle = 0.2 + (i / 5) * Math.PI * 2;
    parts.push(part(ball(0.16, 0), WARM_POOL.moss, { p: out(angle, radius + 0.12, 0.04), s: [1, 0.45, 1] }));
    if (i % 2 === 0) parts.push(paint(twoSided(blossom(out(angle + 0.12, radius + 0.15, 0.12), 0.09)), WARM_POOL.flower));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The rope bridges
// ---------------------------------------------------------------------------

/** How high a rope bridge's hand ropes hang above its deck, `s` along it: they sag between the posts at its ends. */
function ropeHeight(bridge: BridgeSpec, s: number): number {
  const along = Math.min(1, Math.abs((2 * s) / (bridge.length - 0.6)));
  return bridgeDeckHeight(bridge, s) + 1.0 - 0.22 * (1 - along * along);
}

/** A rope from one point to another, as a chain of short pieces through `count` points along a curve. */
function rope(points: readonly Vec3[], radius: number, colour: THREE.ColorRepresentation): THREE.BufferGeometry[] {
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < points.length - 1; i++) pieces.push(paint(limb(points[i], points[i + 1], radius, radius, 4), colour));
  return pieces;
}

/**
 * A rope bridge across the river, modelled in its own space like the arched
 * bridges: z runs along the deck, x across it, and y is the real world
 * height. Planks hang on two ropes and dip a little in the middle; a hand
 * rope runs along each side, where the rail Milo leans on is, tied to stout
 * bamboo posts at both ends.
 */
export function buildRopeBridge(bridge: BridgeSpec): THREE.BufferGeometry {
  const { length: L, width: W } = bridge;
  const deck = (s: number) => bridgeDeckHeight(bridge, s);
  const slope = (s: number) => (deck(s + 0.1) - deck(s - 0.1)) / 0.2;
  const parts: THREE.BufferGeometry[] = [];

  const planks = 20;
  const step = L / planks;
  for (let i = 0; i < planks; i++) {
    const s = -L / 2 + (i + 0.5) * step;
    // Each plank lies a little crooked.
    const wobble = ((i * 37) % 7) / 7 - 0.5;
    parts.push(
      // Split down the middle, so its top can lie along the dip of the deck from rope to rope.
      part(new THREE.BoxGeometry(W - 0.5 + wobble * 0.12, 0.1, step * 0.78, 2, 1, 1).deleteAttribute("uv"), i % 2 ? ROPE_BRIDGE.plankDark : ROPE_BRIDGE.plank, {
        p: [wobble * 0.04, deck(s) - 0.05, s],
        r: [-Math.atan(slope(s)), wobble * 0.05, 0],
      }),
    );
  }

  const rail = W / 2 - 0.14;
  const pieces = 12;
  const along = (k: number) => -L / 2 + 0.3 + (k / pieces) * (L - 0.6);
  for (const side of [-1, 1]) {
    // The two ropes the planks lie on, and the hand rope and knee rope above them.
    parts.push(...rope(Array.from({ length: pieces + 1 }, (_, k): Vec3 => [side * (W / 2 - 0.3), deck(along(k)) - 0.11, along(k)]), 0.045, ROPE_BRIDGE.rope));
    parts.push(...rope(Array.from({ length: pieces + 1 }, (_, k): Vec3 => [side * rail, ropeHeight(bridge, along(k)), along(k)]), 0.05, ROPE_BRIDGE.rope));
    parts.push(
      ...rope(
        Array.from({ length: pieces + 1 }, (_, k): Vec3 => [side * rail, (ropeHeight(bridge, along(k)) + deck(along(k))) / 2 - 0.05, along(k)]),
        0.035,
        ROPE_BRIDGE.rope,
      ),
    );
    // Short ropes hang from the hand rope down to the edge of the deck.
    for (let k = 1; k < pieces; k++) {
      const s = along(k);
      parts.push(paint(limb([side * rail, ropeHeight(bridge, s), s], [side * (W / 2 - 0.3), deck(s) - 0.08, s], 0.025, 0.025, 3), ROPE_BRIDGE.rope));
    }
    // A stout bamboo post at each end, with knots, a knob in a friend's colour and leaves tied round it.
    for (const end of [-1, 1]) {
      const s = end * (L / 2 - 0.3);
      const foot = deck(s) - 0.4;
      const tall = 1.55;
      parts.push(paintGradient(at(cylinder(0.1, 0.12, tall, 7), { p: [side * rail, foot + tall / 2, s] }), ROPE_BRIDGE.postDark, ROPE_BRIDGE.post));
      for (const knot of [0.55, 1.2]) {
        parts.push(part(torus(0.11, 0.025, 8, 3), ROPE_BRIDGE.knot, { p: [side * rail, foot + knot, s], r: [Math.PI / 2, 0, 0] }));
      }
      const friend = BRIDGE_KNOBS[(side + 1 + (end + 1) * 2 + bridge.id.length) % BRIDGE_KNOBS.length];
      parts.push(part(ball(0.13, 1), friend, { p: [side * rail, foot + tall + 0.08, s] }));
      parts.push(
        paint(
          twoSided([
            [
              [side * rail, foot + 1.05, s],
              [side * (rail + 0.12), foot + 0.8, s + end * 0.22],
              [side * (rail - 0.05), foot + 0.86, s + end * 0.26],
            ],
            [
              [side * rail, foot + 1.05, s],
              [side * (rail - 0.16), foot + 0.84, s - end * 0.12],
              [side * (rail - 0.2), foot + 0.95, s + end * 0.06],
            ],
          ]),
          ROPE_BRIDGE.leaf,
        ),
      );
    }
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The waterfall
// ---------------------------------------------------------------------------

/**
 * The sheet of falling water, in world space: from the rim of the plateau it
 * flies out and curves down into the plunge pool, spreading a little as it
 * falls. Its `uv` runs across it (u) and along it in metres from the rim
 * (v), for the water to stream down it.
 */
export function buildFallsSheet(): THREE.BufferGeometry {
  const rows = 26;
  const columns = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  let travelled = 0;
  let lastY = FALLS.y;
  let lastZ = FALLS.z;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const z = lerp(FALLS.z, FALLS.landZ, t);
    const y = fallsHeight(z);
    travelled += Math.hypot(z - lastZ, y - lastY);
    lastY = y;
    lastZ = z;
    const half = (FALLS.width / 2) * (1 + 0.06 * t);
    for (let j = 0; j < columns; j++) {
      const u = j / (columns - 1);
      positions.push(FALLS.x + (u * 2 - 1) * half, y, z);
      uvs.push(u, travelled);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      const b = a + columns;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------------------
// The rock face under the waterfall
// ---------------------------------------------------------------------------

/**
 * How bare the rock is, from 0 (grass) to 1 (bare rock): only on the steep
 * face under the waterfall, from a little way above its foot to just short
 * of its rim, with ragged edges.
 */
export function bareRock(x: number, z: number): number {
  const face = faceShare(x, z);
  if (face <= 0) return 0;
  const rise = plateauRise(x, z);
  if (rise <= 0 || rise >= 1) return 0;
  const ragged = (fbm2D(x * 0.15 + 3, z * 0.15 - 8, WORLD.seed + 33, 2) - 0.5) * 0.3;
  return face * smoothstep(0.08, 0.3, rise + ragged) * smoothstep(1.02, 0.9, rise);
}

/** Spacing of the rock face's corners: much finer than the ground's, so its ledges and ragged edges are crisp. */
const CLIFF_CELL = 0.85;
/** Each ledge of rock is this high, and its lip stands this far out of the slope. */
const LEDGE = { height: 1.2, lip: 0.22 } as const;
/** The rock always stands this far off the ground, so the grass never shows through it. */
const CLIFF_LIFT = 0.07;

/** How far the rock stands off the ground: most at the lip of each ledge, least where it meets the ledge above. */
function cliffLift(x: number, z: number, ground: number): number {
  const wobble = (fbm2D(x * 0.21 - 5, z * 0.21 + 12, WORLD.seed + 47, 2) - 0.5) * 0.9;
  const up = ground / LEDGE.height + wobble;
  // Where the water has only just left the rim, it glides close over the rock: no ledge reaches up through it there.
  const under = Math.abs(x - FALLS.x) < FALLS.width / 2 + 1 && z > FALLS.z - 1 ? smoothstep(0.3, 0.9, fallsHeight(z) - ground) : 1;
  return CLIFF_LIFT + LEDGE.lip * (1 - (up - Math.floor(up))) * under + scatter(x * 1.3, z * 0.7) * 0.02;
}

/** The colour of one facet of the rock face, from its middle and how squarely it faces up. */
function cliffColour(middle: THREE.Vector3, up: number): string {
  const tone = scatter(middle.x * 2.1, middle.z * 1.7);
  // Behind the falling water the stone is dark and wet.
  if (Math.abs(middle.x - FALLS.x) < FALLS.width / 2 + 0.4) return tone < 0.35 ? CLIFF.wetDark : CLIFF.wet;
  // The tops of the ledges catch moss, wherever it has taken hold.
  const mossy = fbm2D(middle.x * 0.35 + 9, middle.z * 0.35 - 3, WORLD.seed + 53, 2);
  if (up > 0.88 && mossy > 0.36) return tone < 0.5 ? CLIFF.moss : CLIFF.mossLight;
  if (tone < 0.07) return CLIFF.dark;
  // Each ledge is a band of stone of its own shade, with the odd paler stone in it.
  const band = Math.floor(middle.y / LEDGE.height + (mossy - 0.5) * 0.8);
  if (tone > 0.93) return CLIFF.light;
  return [CLIFF.stone, CLIFF.warm, CLIFF.light][((band % 3) + 3) % 3];
}

/**
 * The bare rock of the face under the waterfall, in world space: a skin of
 * flat-coloured facets lying just above the ground, in ledges of grey stone
 * with moss on their tops. The ground under it is painted dark, so nothing
 * shows through where its ragged edge meets the grass.
 */
export function buildCliffFace(): THREE.BufferGeometry {
  const reach = PLATEAU.topRadius + PLATEAU.faceRun;
  const x0 = PLATEAU.x - reach * 0.8;
  const z0 = PLATEAU.z + PLATEAU.topRadius * 0.65;
  const columns = Math.ceil((reach * 1.6) / CLIFF_CELL) + 1;
  const rows = Math.ceil((reach - PLATEAU.topRadius * 0.65) / CLIFF_CELL) + 1;
  const corners: THREE.Vector3[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      // Each corner is nudged off the grid, so the facets do not line up in rows.
      const x = x0 + (i + (scatter(i * 1.7, j * 2.3) - 0.5) * 0.5) * CLIFF_CELL;
      const z = z0 + (j + (scatter(i * 3.1 + 7, j * 1.3 - 2) - 0.5) * 0.5) * CLIFF_CELL;
      const ground = terrainHeight(x, z);
      corners.push(new THREE.Vector3(x, ground + cliffLift(x, z, ground), z));
    }
  }
  const positions: number[] = [];
  const colours: number[] = [];
  const painted: string[] = [];
  const colour = new THREE.Color();
  const middle = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const along = new THREE.Vector3();
  const facet = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    middle.copy(a).add(b).add(c).divideScalar(3);
    if (bareRock(middle.x, middle.z) < 0.5) return;
    normal.subVectors(b, a).cross(along.subVectors(c, a)).normalize();
    const chosen = cliffColour(middle, normal.y);
    painted.push(chosen);
    colour.set(chosen);
    for (const corner of [a, b, c]) {
      positions.push(corner.x, corner.y, corner.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const a = corners[j * columns + i];
      const b = corners[j * columns + i + 1];
      const c = corners[(j + 1) * columns + i];
      const d = corners[(j + 1) * columns + i + 1];
      // Each square is cut along one diagonal or the other, in turn, and both its halves face up.
      if ((i + j) % 2 === 0) {
        facet(a, c, b);
        facet(b, c, d);
      } else {
        facet(a, c, d);
        facet(a, d, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute("traits", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return madeBy(geometry, (corner) => painted[Math.floor(corner / 3)]);
}

/** A stone half sunk into the ground, with flat faces of one colour each like the rock of the face. */
function restingStone(x: number, z: number, size: number): THREE.BufferGeometry {
  const stone = faceted(new THREE.IcosahedronGeometry(1, 0).deleteAttribute("uv"));
  stone.rotateY(scatter(x, z) * 6);
  stone.scale(size * (1 + scatter(z, x) * 0.35), size * 0.62, size);
  stone.translate(x, terrainHeight(x, z) + size * 0.12, z);
  return paintFaces(stone, (middle) => (scatter(middle.x * 3.1, middle.z * 2.7) < 0.3 ? CLIFF.warm : scatter(middle.z, middle.x) < 0.5 ? CLIFF.stone : CLIFF.light));
}

/** Where stones lie round the pool on the plateau, but not where the stream runs out of it; and where they lie along the foot of the rock face, clear of the trail. */
export function restingPlaces(): { x: number; z: number; size: number }[] {
  const places: { x: number; z: number; size: number }[] = [];
  for (let i = 0; i < 9; i++) {
    // All the way round but the south, where the water leaves.
    const angle = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
    const out = SKY_POOL_WATER.radius + 0.25 + scatter(i, 3) * 0.25;
    places.push({ x: SKY_POOL_WATER.x + Math.cos(angle) * out, z: SKY_POOL_WATER.z + Math.sin(angle) * out, size: 0.26 + scatter(i * 2, 7) * 0.2 });
  }
  const reach = PLATEAU.topRadius + PLATEAU.faceRun;
  for (let x = FALLS.x - reach; x <= FALLS.x + reach; x += 1.9) {
    if (Math.abs(x - FALLS.x) < FALLS.width / 2 + 1) continue;
    // Down the slope from the rim to where the bare rock ends.
    let foot: number | null = null;
    for (let z = PLATEAU.z; z < PLATEAU.z + reach; z += 0.25) if (bareRock(x, z) >= 0.5) foot = z;
    if (foot === null) continue;
    places.push({ x, z: foot + 0.2, size: 0.34 + scatter(x, 5) * 0.28 });
  }
  return places;
}

/** The stones round the pool on the plateau and along the foot of the rock face, in world space. */
export const buildRestingStones = (): THREE.BufferGeometry => merge(restingPlaces().map(({ x, z, size }) => restingStone(x, z, size)));

/** All the rock of the waterfall in one piece: the ledges behind it and the stones that lie about it. */
export const buildFallsRock = (): THREE.BufferGeometry => merge([buildCliffFace(), buildRestingStones()]);

/** The water of the pool on the plateau, round its own middle: an uneven rim with a thread of foam, pale water inside it, and deep water in the middle. */
export function buildSkyPool(): THREE.BufferGeometry {
  const around = 22;
  const rings = [
    { share: 0, colour: WATER.deep },
    { share: 0.42, colour: WATER.deep },
    { share: 0.74, colour: WATER.shallow },
    { share: 0.94, colour: WATER.shallow },
    { share: 1, colour: WATER.foam },
  ];
  const positions: number[] = [];
  const colours: number[] = [];
  const colour = new THREE.Color();
  for (const ring of rings) {
    colour.set(ring.colour);
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const rim = SKY_POOL_WATER.radius * (0.95 + 0.032 * Math.sin(angle * 3 + 1) + 0.018 * Math.sin(angle * 5 + 4));
      positions.push(Math.cos(angle) * rim * ring.share, 0, Math.sin(angle) * rim * ring.share);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  const index: number[] = [];
  for (let ring = 0; ring + 1 < rings.length; ring++) {
    for (let i = 0; i < around; i++) {
      const a = ring * (around + 1) + i;
      const b = a + around + 1;
      if (ring > 0) index.push(a, a + 1, b);
      index.push(a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
