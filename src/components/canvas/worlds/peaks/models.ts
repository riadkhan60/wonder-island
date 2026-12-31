/**
 * Everything Breezy Peaks is built from, as painted geometries: the firs,
 * spruces and birches, rocks, drifts, flowers and bamboo that are drawn many
 * times over, the cowbells, and the landmarks that stand once: Milo's chalet,
 * Gus's climbing rock, the start gate and finish arch of the sled run, the
 * crystal grotto, the lambs' meadow, the cable car and the rest. Nothing here
 * knows about React; the components beside this file put the models into the
 * world.
 */
import * as THREE from "three";
import { CABIN_HANGER, CLIMBING_WALL, DOCK_FLOOR, PADDOCK } from "@/game/world/peaks/courses";
import { CRAG_DEPTH, CRAG_ROCK, MEADOW_FENCE, MEADOW_GATE, POST_OUT, type ForkMarkerSpec } from "@/game/world/peaks/layout";
import { RUN_FINISH, runHalfWidth } from "@/game/world/peaks/run";
import { BAMBOO_SIZE, TREE_SIZE, TREE_TRUNK } from "@/game/world/peaks/scenery";
import { terrainHeight } from "@/game/world/peaks/terrain";
import type { BouncerSpec, StepSpec } from "@/game/world/types";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { flatGlyph } from "../../minigames/glyphs";
import {
  at,
  ball,
  box,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  faceted,
  heartShape,
  madeBy,
  madeOf,
  merge,
  paint,
  paintFaces,
  paintGradient,
  part,
  rod,
  sheet,
  skin,
  softBox,
  swayByHeight,
  torus,
  turned,
  turnTo,
  twoSided,
  type Triangle,
  type Vec3,
} from "../../lib/geometry";
import { GEM_RAINBOW, WOOD } from "../../lib/palette";
import {
  BAMBOO,
  BELL,
  BIRCH,
  CABLE,
  CHALET,
  CRYSTALS,
  DRIFT,
  FLAGS,
  FLOWER_EYE,
  FLOWER_STEM,
  GATE,
  HAY,
  HOLD,
  LEAF_BED,
  NEEDLES,
  NEST,
  PENS,
  ROCK,
  SNOW,
  SNOWMAN,
  SUMMIT,
  TRAMPOLINE,
} from "./palette";
import { holdMiddle, HOLDS, LEDGE } from "./rides";

export { CRAG_DEPTH };

/** How far out from the edge of the run the posts of the start gate and the finish arch stand. */
export const GATE_OUT = POST_OUT;

const UP = new THREE.Vector3(0, 1, 0);
const TURN = Math.PI * 2;

/** How far the crowns of trees and the heads of flowers move in the breeze. */
const SWAY = 0.03;

/**
 * Things that take their colour from the instance tint are painted in greys:
 * near white where the colour shows fully, darker where it is in its own
 * shade. Never quite white, so nothing tinted is ever taken for snow.
 */
const TINT_LIGHT = "#f2f2f2";
const TINT_SHADE = "#9e9e9e";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A colour part of the way from one to another. */
function mixed(from: string, to: string, share: number): string {
  return `#${new THREE.Color(from).lerp(new THREE.Color(to), share).getHexString()}`;
}

/** A steady wobble between -1 and 1 for a point on a model: the same every time the model is built. */
function wobble(x: number, y: number, z: number, seed: number): number {
  return Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.7) * 0.6 + Math.sin(y * 4.3 + x * 1.9 + seed * 1.3) * 0.4;
}

/** Pushes each corner of a round geometry a little in or out, so it looks like stone rather than a ball. */
function lumpy(geometry: THREE.BufferGeometry, amount: number, seed: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    const length = point.length() || 1;
    point.multiplyScalar(1 + amount * wobble(point.x / length, point.y / length, point.z / length, seed));
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A rough stone, exactly `radius` across at its widest and `height` above its
 * middle at its top. As much of it again is below its middle, to sink into
 * the ground.
 */
function boulder(radius: number, height: number, seed: number, amount = 0.08): THREE.BufferGeometry {
  const stone = lumpy(ball(1, 1), amount, seed);
  const positions = stone.attributes.position;
  let wide = 0;
  let top = 0;
  for (let i = 0; i < positions.count; i++) {
    wide = Math.max(wide, Math.hypot(positions.getX(i), positions.getZ(i)));
    top = Math.max(top, positions.getY(i));
  }
  return at(stone, { s: [radius / wide, height / top, radius / wide] });
}

/** Only the triangles of a geometry whose middles pass `keep`: the top of a stone, for its cap of snow. */
function keepFaces(geometry: THREE.BufferGeometry, keep: (middle: THREE.Vector3) => boolean): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.attributes.position;
  const kept: number[] = [];
  const corner = new THREE.Vector3();
  const middle = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(positions, i + k));
    if (!keep(middle.divideScalar(3))) continue;
    for (let k = 0; k < 3; k++) kept.push(positions.getX(i + k), positions.getY(i + k), positions.getZ(i + k));
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.Float32BufferAttribute(kept, 3));
  result.computeVertexNormals();
  return result;
}

/** A cap over the top of a stone, a finger's width above it, of every triangle higher than `from` of its height. */
function capOf(stone: THREE.BufferGeometry, from: number, colour: string, also: (middle: THREE.Vector3) => boolean = () => true): THREE.BufferGeometry {
  stone.computeBoundingBox();
  const top = stone.boundingBox!.max.y;
  const cover = keepFaces(at(stone.clone(), { s: 1.035 }), (middle) => middle.y > top * 1.035 * from && also(middle));
  return madeOf(paint(cover, colour), colour === ROCK.moss ? "moss" : "snow");
}

/** Paints each triangle in one colour, chosen by where its middle is and which way it faces. */
function paintByFace(
  geometry: THREE.BufferGeometry,
  colorAt: (middle: THREE.Vector3, normal: THREE.Vector3) => string,
  tint = 0,
): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!flat.attributes.normal) flat.computeVertexNormals();
  const positions = flat.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const traits = new Float32Array(positions.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  const chosen: string[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1);
    c.fromBufferAttribute(positions, i + 2);
    middle.copy(a).add(b).add(c).divideScalar(3);
    normal.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    chosen.push(colorAt(middle, normal));
    color.set(chosen[i / 3]);
    for (let k = 0; k < 3; k++) {
      color.toArray(colors, (i + k) * 3);
      traits[(i + k) * 2] = tint;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.setAttribute("traits", new THREE.BufferAttribute(traits, 2));
  return madeBy(flat, (corner) => chosen[Math.floor(corner / 3)]);
}

/** Rock wherever nothing grows on it: its shades are mixed, so its colours alone do not say it. */
const rocky = (stone: THREE.BufferGeometry): THREE.BufferGeometry => madeOf(stone, "rock", (corner, { attributes }) => attributes.made.getX(corner) === 0);

const along = new THREE.Vector3();
const across = new THREE.Vector3();
const rise = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** A plank or rail from one point to another, `width` across and `height` deep, never rolled over on its side. */
function beam(from: Vec3, to: Vec3, width: number, height: number): THREE.BufferGeometry {
  along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  along.normalize();
  across.crossVectors(UP, along);
  if (across.lengthSq() < 1e-8) across.set(1, 0, 0);
  across.normalize();
  rise.crossVectors(along, across).normalize();
  basis.makeBasis(across, rise, along).setPosition((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return box(width, height, length).applyMatrix4(basis);
}

/** A flat ring lying face up, at a height. */
function flatRing(inner: number, outer: number, y: number, segments = 16): THREE.BufferGeometry {
  const ring = new THREE.RingGeometry(inner, outer, segments);
  ring.deleteAttribute("uv");
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, y, 0);
  return ring;
}

/** A leaf or a petal: a long thin diamond from `base` out along `direction`, seen from both sides. */
function leaf(base: Vec3, direction: THREE.Vector3, length: number, width: number, fold = 0): Triangle[] {
  const out = direction.clone().normalize();
  const side = new THREE.Vector3().crossVectors(out, UP);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize().multiplyScalar(width);
  const point = (share: number, sideways: number, lift: number): Vec3 => [
    base[0] + out.x * length * share + side.x * sideways,
    base[1] + out.y * length * share + side.y * sideways + lift,
    base[2] + out.z * length * share + side.z * sideways,
  ];
  const tip = point(1, 0, 0);
  const left = point(0.35, 1, -fold);
  const right = point(0.35, -1, -fold);
  return [
    [base, left, tip],
    [base, tip, right],
  ];
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/** One tier of a conifer: how wide it is, how tall, and how high its rim hangs. */
interface Tier {
  radius: number;
  height: number;
  bottom: number;
}

/** The outline of a tier, as shares of its radius and height: up under its skirt, out to its drooping rim, and in to its tip. */
const TIER: readonly (readonly [number, number])[] = [
  [0, 0.15],
  [0.9, 0],
  [0.98, 0.07],
  [0.45, 0.5],
  [0, 1],
];

/** The snow lying on a tier, a finger's width above its needles. */
const TIER_SNOW: readonly (readonly [number, number])[] = [
  [0.7, 0.3],
  [0.42, 0.56],
  [0, 1.04],
];

function outline(shares: readonly (readonly [number, number])[], radius: number, height: number): [number, number][] {
  return shares.map(([wide, high]) => [wide * radius, high * height]);
}

/** The snow on a tier, its lower edge in soft scallops, as if it had slid a little way down the branches. */
function tierSnow({ radius, height, bottom }: Tier): THREE.BufferGeometry {
  const snow = at(turned(outline(TIER_SNOW, radius, height), 8), { p: [0, bottom, 0] });
  const positions = snow.attributes.position;
  const lowest = bottom + TIER_SNOW[0][1] * height;
  for (let i = 0; i < positions.count; i++) {
    if (Math.abs(positions.getY(i) - lowest) > 1e-4) continue;
    const angle = Math.atan2(positions.getX(i), positions.getZ(i));
    positions.setY(i, lowest - height * 0.07 * (0.5 + 0.5 * Math.cos(angle * 4)));
  }
  return paint(snow, SNOW.cap, 0, SWAY);
}

/**
 * A conifer of drooping tiers on a short trunk. Its needles take the
 * instance's green unless it is given colours of its own; snow, if it has
 * any, stays white.
 */
function conifer(trunk: { radius: number; top: number }, tiers: readonly Tier[], snowy: boolean, colours?: { needle: string; shade: string }): THREE.BufferGeometry {
  const parts = [
    paintGradient(at(cylinder(trunk.radius * 0.62, trunk.radius, trunk.top + 0.2, 7, true), { p: [0, (trunk.top - 0.2) / 2, 0] }), WOOD.trunkDark, WOOD.trunk),
  ];
  for (const tier of tiers) {
    const needles = at(turned(outline(TIER, tier.radius, tier.height), 8), { p: [0, tier.bottom, 0] });
    parts.push(madeOf(paintGradient(needles, colours?.shade ?? TINT_SHADE, colours?.needle ?? TINT_LIGHT, colours ? 0 : 1, SWAY), "needle"));
    if (snowy) parts.push(tierSnow(tier));
  }
  return merge(parts);
}

/** A plump fir of three tiers. */
export function buildFir(snowy: boolean): THREE.BufferGeometry {
  const { reach, height } = TREE_SIZE.fir;
  return conifer(
    { radius: TREE_TRUNK.fir, top: 0.8 },
    [
      { radius: reach, height: 1.6, bottom: 0.5 },
      { radius: reach * 0.78, height: 1.45, bottom: 1.5 },
      { radius: reach * 0.55, height: height - 2.45, bottom: 2.45 },
    ],
    snowy,
  );
}

/** A tall, slim spruce of five tiers. */
export function buildSpruce(snowy: boolean): THREE.BufferGeometry {
  const { reach, height } = TREE_SIZE.spruce;
  return conifer(
    { radius: TREE_TRUNK.spruce, top: 0.9 },
    [
      { radius: reach, height: 1.5, bottom: 0.6 },
      { radius: reach * 0.85, height: 1.35, bottom: 1.45 },
      { radius: reach * 0.7, height: 1.25, bottom: 2.25 },
      { radius: reach * 0.55, height: 1.15, bottom: 3 },
      { radius: reach * 0.4, height: height - 3.7, bottom: 3.7 },
    ],
    snowy,
  );
}

/** A birch: a slim white trunk with dark marks across it, under a round crown of leaves that takes the instance's colour. */
export function buildBirch(): THREE.BufferGeometry {
  const { height } = TREE_SIZE.birch;
  const trunkTop = 3;
  const trunkAt = (y: number) => TREE_TRUNK.birch + (0.1 - TREE_TRUNK.birch) * ((y + 0.2) / (trunkTop + 0.2));
  const crown = (geometry: THREE.BufferGeometry) => madeOf(paintGradient(geometry, TINT_SHADE, TINT_LIGHT, 1, SWAY * 1.3), "crown");
  const parts = [paintGradient(at(cylinder(0.1, TREE_TRUNK.birch, trunkTop + 0.2, 7, true), { p: [0, (trunkTop - 0.2) / 2, 0] }), BIRCH.barkShade, BIRCH.bark)];
  for (let i = 0; i < 6; i++) {
    const y = 0.55 + i * 0.4;
    const around = i * 2.4;
    const radius = trunkAt(y);
    parts.push(part(box(0.13, 0.035, 0.03), BIRCH.mark, { p: [Math.sin(around) * radius, y, Math.cos(around) * radius], r: [0, around, 0] }));
  }
  parts.push(
    crown(at(ball(1, 1), { p: [0, 3.35, 0], s: [1, 1.1, 1] })),
    crown(at(ball(0.62, 1), { p: [0.8, 2.75, 0.2] })),
    crown(at(ball(0.56, 1), { p: [-0.72, 3, -0.42] })),
    crown(at(ball(0.5, 1), { p: [0.12, height - 0.5, 0.1] })),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Rocks, drifts, flowers and bamboo
// ---------------------------------------------------------------------------

/**
 * A rock one wide and one high above its middle, with as much again below to
 * sink into the ground. The stone takes each rock's own grey; on top it has
 * a cap of snow, or a patch of moss on one side.
 */
export function buildRock(snowy: boolean): THREE.BufferGeometry {
  const stone = boulder(1, 1, 1.7);
  const cover = snowy ? capOf(stone, 0.5, SNOW.cap) : capOf(stone, 0.7, ROCK.moss, (middle) => middle.x + middle.z * 0.5 < 0.2);
  return merge([madeOf(paintGradient(faceted(stone), TINT_SHADE, TINT_LIGHT, 1), "rock"), cover]);
}

/** A soft mound of snow, its top blown a little downwind. One wide and one high; the instance squashes it. */
export function buildDrift(): THREE.BufferGeometry {
  const mound = dome(1, 12, 4);
  const positions = mound.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    positions.setX(i, positions.getX(i) * (1 - 0.12 * y) - 0.16 * y * y);
    positions.setZ(i, positions.getZ(i) * (1 - 0.08 * y));
  }
  mound.computeVertexNormals();
  return paintGradient(mound, DRIFT.foot, DRIFT.top);
}

/** A little alpine flower: five petals that take its colour, round a golden middle, on a stem with two leaves. */
export function buildFlower(): THREE.BufferGeometry {
  const head = 0.31;
  const petals: Triangle[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TURN;
    const direction = new THREE.Vector3(Math.cos(angle), 0.3, Math.sin(angle));
    petals.push(...leaf([Math.cos(angle) * 0.012, head, Math.sin(angle) * 0.012], direction, 0.12, 0.045));
  }
  const leaves: Triangle[] = [];
  for (const angle of [0.6, 3.6]) leaves.push(...leaf([0, 0.02, 0], new THREE.Vector3(Math.cos(angle), 0.55, Math.sin(angle)), 0.15, 0.04));
  const flower = merge([
    paint(rod([0, -0.05, 0], [0, head, 0], 0.016, 4), FLOWER_STEM),
    paint(twoSided(leaves), FLOWER_STEM),
    madeOf(paint(twoSided(petals), "#ffffff", 1), "petal"),
    part(ball(0.032, 0), FLOWER_EYE, { p: [0, head + 0.025, 0] }),
  ]);
  return swayByHeight(flower, 0.08);
}

/** The heights of the rings round a bamboo cane. */
const NODES = [0.55, 1.3, 2.05, 2.8, 3.55];

/**
 * A clump of bamboo: canes leaning gently out from a narrow foot, ringed
 * where they grow, with sprays of leaves near their tops.
 */
export function buildBamboo(canes: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < canes; i++) {
    const around = i * 2.39996 + 0.4;
    const out = 0.1 + 0.18 * ((i * 0.618) % 1);
    const lean = 0.035 + 0.03 * ((i * 0.371 + 0.2) % 1);
    const tall = BAMBOO_SIZE.height * (i === 0 ? 0.97 : 0.97 - 0.2 * ((i * 0.733 + 0.35) % 1));
    const direction = new THREE.Vector3(Math.sin(lean) * Math.cos(around), Math.cos(lean), Math.sin(lean) * Math.sin(around));
    const foot = new THREE.Vector3(Math.cos(around) * out, -0.2, Math.sin(around) * out);
    const at_ = (y: number) => foot.clone().addScaledVector(direction, (y + 0.2) / Math.cos(lean));
    const top = at_(tall);
    parts.push(paintGradient(rod(foot.toArray() as Vec3, top.toArray() as Vec3, 0.062, 6), BAMBOO.caneShade, BAMBOO.cane));
    const turn = turnTo(direction, UP);
    for (const y of NODES) {
      if (y > tall - 0.3) continue;
      parts.push(part(cylinder(0.078, 0.078, 0.045, 6, true), BAMBOO.ring, { p: at_(y).toArray() as Vec3, r: turn }));
    }
    const leaves: Triangle[] = [];
    for (let k = 0; k < 5; k++) {
      const y = tall - 0.12 - k * 0.22;
      const angle = around + (k - 2) * 1.2;
      leaves.push(...leaf(at_(y).toArray() as Vec3, new THREE.Vector3(Math.cos(angle), -0.25, Math.sin(angle)), 0.42, 0.07, 0.02));
    }
    parts.push(paint(twoSided(leaves), i % 2 ? BAMBOO.leaf : BAMBOO.leafLight));
  }
  return swayByHeight(merge(parts), 0.05);
}

// ---------------------------------------------------------------------------
// The cowbells
// ---------------------------------------------------------------------------

/** Where each bell hangs from the arm of its post: above the back of its stone, on the post's side (+z). */
export const BELL_HANG = { y: 1.62, z: 0.56 } as const;

/** How far behind the middle of its stone a bell's post stands. */
const BELL_POST = 0.98;

/** A wooden post behind a stone, with an arm reaching over the stone and a hook for the bell. */
export function buildBellPost(): THREE.BufferGeometry {
  const top = BELL_HANG.y + 0.16;
  const arm = BELL_HANG.y + 0.1;
  return merge([
    paintGradient(rod([0, -0.3, BELL_POST], [0, top, BELL_POST], 0.075, 6), BELL.post, BELL.postTop),
    paint(rod([0, arm, BELL_POST + 0.04], [0, arm, BELL_HANG.z - 0.08], 0.05, 6), BELL.post),
    part(cone(0.13, 0.16, 6), BELL.postTop, { p: [0, top + 0.08, BELL_POST] }),
    part(torus(0.035, 0.012, 8, 4), BELL.clapper, { p: [0, BELL_HANG.y + 0.035, BELL_HANG.z] }),
  ]);
}

/**
 * A golden cowbell, hanging from its top: the middle of its loop is where it
 * swings from. Its strap is painted white, to take the colour of its note.
 */
export function buildBell(): THREE.BufferGeometry {
  const body = turned(
    [
      [0.2, -0.56],
      [0.265, -0.575],
      [0.27, -0.53],
      [0.235, -0.4],
      [0.2, -0.27],
      [0.165, -0.17],
      [0.1, -0.125],
      [0, -0.115],
    ],
    8,
  );
  return merge([
    paintGradient(body, BELL.metalShade, BELL.metal),
    paint(at(disc(0.2, 8), { p: [0, -0.555, 0], r: [Math.PI, 0, 0] }), BELL.mouth),
    part(ball(0.065, 0), BELL.clapper, { p: [0, -0.53, 0] }),
    paint(at(cylinder(0.185, 0.215, 0.08, 8, true), { p: [0, -0.21, 0] }), BELL.strap, 1),
    paint(at(torus(0.06, 0.02, 10, 4), { p: [0, -0.09, 0], r: [0, Math.PI / 2, 0] }), BELL.strap, 1),
  ]);
}

// ---------------------------------------------------------------------------
// Milo's chalet
// ---------------------------------------------------------------------------

/** The chalet's walls: half as wide and half as deep as its logs are long, less the ends that cross; how high they are; and how thick a log is. */
export const CHALET_SIZE = { halfWidth: 1.85, halfDepth: 1.55, wallTop: 2.65, log: 0.15 } as const;

/** The roof: how far its eaves reach out from the middle, how steep it is, how thick, and how far it overhangs the front and back. */
const ROOF = { eave: CHALET_SIZE.halfWidth + 0.55, pitch: (37 * Math.PI) / 180, thickness: 0.16, overhang: CHALET_SIZE.halfDepth + 0.75 } as const;
const ROOF_RISE = Math.tan(ROOF.pitch);
/** The underside of the roof at its eaves, just above the walls, and at its ridge. */
const EAVE_UNDER = CHALET_SIZE.wallTop + 0.07;
const RIDGE_UNDER = EAVE_UNDER + ROOF_RISE * ROOF.eave;
const RIDGE_TOP = RIDGE_UNDER + ROOF.thickness / Math.cos(ROOF.pitch);
const roofUnder = (x: number) => RIDGE_UNDER - ROOF_RISE * Math.abs(x);
const roofTop = (x: number) => RIDGE_TOP - ROOF_RISE * Math.abs(x);

/** One side of a pitched roof, `side` -1 or 1, as a slab running down from the ridge to the eave. */
function roofSlab(side: number, eave: number, under: number, pitch: number, thickness: number, depth: number): THREE.BufferGeometry {
  const length = eave / Math.cos(pitch) + 0.06;
  const middleX = side * (eave / 2 + (thickness / 2) * Math.sin(pitch));
  const middleY = under - Math.tan(pitch) * (eave / 2) + (thickness / 2) * Math.cos(pitch);
  return at(box(length, thickness, depth), { p: [middleX, middleY, 0], r: [0, 0, -side * pitch] });
}

/** A window with its frame, cross bars and two shutters, on a wall facing +z, its middle at the origin. */
function chaletWindow(): THREE.BufferGeometry[] {
  return [
    part(box(0.64, 0.8, 0.05), CHALET.frame, { p: [0, 0, 0.01] }),
    part(box(0.52, 0.68, 0.05), CHALET.window, { p: [0, 0, 0.03] }),
    part(box(0.04, 0.68, 0.03), CHALET.frame, { p: [0, 0, 0.06] }),
    part(box(0.52, 0.04, 0.03), CHALET.frame, { p: [0, 0, 0.06] }),
    part(box(0.12, 0.2, 0.01), CHALET.windowShine, { p: [-0.12, 0.16, 0.058] }),
    part(box(0.26, 0.78, 0.05), CHALET.shutter, { p: [-0.46, 0, 0.02] }),
    part(box(0.26, 0.78, 0.05), CHALET.shutter, { p: [0.46, 0, 0.02] }),
  ];
}

/** Moves and turns a set of parts together. */
function placed(parts: THREE.BufferGeometry[], transform: { p: Vec3; r?: Vec3 }): THREE.BufferGeometry[] {
  return parts.map((geometry) => at(geometry, transform));
}

/**
 * Milo's chalet: round logs crossing at the corners on a stone footing, a
 * steep red roof with white boards, a balcony under the front gable with a
 * green heart above it, windows with green shutters and boxes of flowers, a
 * chimney, and the door at the front (+z), towards where Milo starts.
 */
export function buildChalet(): THREE.BufferGeometry {
  const { halfWidth: hw, halfDepth: hd, wallTop, log } = CHALET_SIZE;
  const front = hd + log;
  const parts: THREE.BufferGeometry[] = [
    // The footing, sunk into the ground so no gap shows on a slope, and the house inside the logs.
    paintGradient(at(box(2 * hw + 0.4, 0.55, 2 * hd + 0.4), { p: [0, -0.025, 0] }), CHALET.baseDark, CHALET.base),
    part(box(2 * hw, 2.75, 2 * hd), CHALET.wallDark, { p: [0, 1.625, 0] }),
    part(box(1.2, 0.2, 0.45), CHALET.base, { p: [0, 0.05, front + 0.3] }),
  ];
  // The logs: those of the front and back a half log lower than those of the sides, so they cross at the corners.
  for (let k = 0; k < 8; k++) {
    for (const side of [-1, 1]) {
      const frontLog = at(cylinder(log, log, 2 * hw + 0.44, 6), { p: [0, 0.4 + k * 0.3, side * hd], r: [0, 0, Math.PI / 2] });
      parts.push(paintGradient(frontLog, CHALET.wallDark, k % 2 ? CHALET.wall : CHALET.log));
      if (k === 7) continue;
      const sideLog = at(cylinder(log, log, 2 * hd + 0.44, 6), { p: [side * hw, 0.55 + k * 0.3, 0], r: [Math.PI / 2, 0, 0] });
      parts.push(paintGradient(sideLog, CHALET.wallDark, k % 2 ? CHALET.log : CHALET.wall));
    }
  }
  // The door, with planks, a knob and a little heart-shaped window.
  parts.push(
    part(box(1, 1.85, 0.06), CHALET.doorDark, { p: [0, 1.175, front + 0.02] }),
    part(box(0.84, 1.7, 0.06), CHALET.door, { p: [0, 1.1, front + 0.05] }),
    ...[-0.21, 0.21].map((x) => part(box(0.03, 1.6, 0.02), CHALET.doorDark, { p: [x, 1.1, front + 0.085] })),
    part(ball(0.055, 1), CHALET.knob, { p: [0.28, 1.1, front + 0.11] }),
    part(extrude(heartShape(0.075), 0.02, 0), CHALET.window, { p: [0, 1.68, front + 0.085] }),
  );
  // Windows either side of the door, with boxes of flowers under them, and one in each side wall.
  for (const x of [-1.2, 1.2]) {
    parts.push(...placed(chaletWindow(), { p: [x, 1.55, front] }));
    parts.push(part(box(0.64, 0.16, 0.15), CHALET.box, { p: [x, 1.08, front + 0.075] }));
    CHALET.flowers.forEach((colour, i) => parts.push(part(ball(0.07, 0), colour, { p: [x - 0.2 + i * 0.2, 1.2, front + 0.075] })));
  }
  for (const side of [-1, 1]) parts.push(...placed(chaletWindow(), { p: [side * (hw + log), 1.55, 0], r: [0, (side * Math.PI) / 2, 0] }));

  // The gables, front and back, closing the space under the roof.
  const gableX = hw + log;
  const gable = new THREE.Shape([
    new THREE.Vector2(-gableX, wallTop - 0.05),
    new THREE.Vector2(gableX, wallTop - 0.05),
    new THREE.Vector2(gableX, roofUnder(gableX) - 0.02),
    new THREE.Vector2(0, RIDGE_UNDER - 0.02),
    new THREE.Vector2(-gableX, roofUnder(gableX) - 0.02),
  ]);
  for (const side of [-1, 1]) parts.push(part(extrude(gable, 0.14, 0), CHALET.log, { p: [0, 0, side * (hd + 0.05)] }));
  parts.push(part(extrude(heartShape(0.2), 0.04, 0), CHALET.heart, { p: [0, wallTop + 0.95, hd + 0.13] }));

  // The balcony under the front gable.
  const deck = wallTop + 0.08;
  parts.push(
    part(box(2.3, 0.1, 0.55), CHALET.log, { p: [0, deck, front + 0.27] }),
    part(box(2.3, 0.07, 0.07), CHALET.trim, { p: [0, deck + 0.5, front + 0.52] }),
    ...[-1, 1].map((side) => part(box(0.07, 0.07, 0.52), CHALET.trim, { p: [side * 1.12, deck + 0.5, front + 0.27] })),
    ...[-1, 1].map((side) => paint(beam([side * 0.9, deck - 0.5, front + 0.02], [side * 0.9, deck - 0.05, front + 0.45], 0.08, 0.08), CHALET.log)),
  );
  for (let i = 0; i < 9; i++) parts.push(part(box(0.08, 0.45, 0.04), CHALET.wall, { p: [-1 + i * 0.25, deck + 0.27, front + 0.52] }));

  // The roof: two red slabs, white boards along their front and back edges, and a cap along the ridge.
  for (const side of [-1, 1]) {
    const slab = roofSlab(side, ROOF.eave, RIDGE_UNDER, ROOF.pitch, ROOF.thickness, 2 * ROOF.overhang);
    parts.push(paintByFace(slab, (_, normal) => (normal.y > 0.4 ? CHALET.roof : CHALET.roofDark)));
    for (const end of [-1, 1]) {
      const board = roofSlab(side, ROOF.eave, RIDGE_UNDER - 0.03, ROOF.pitch, 0.24, 0.07);
      parts.push(part(board, CHALET.trim, { p: [0, 0, end * (ROOF.overhang + 0.035)] }));
    }
  }
  parts.push(part(box(0.32, 0.16, 2 * ROOF.overhang + 0.1), CHALET.roofDark, { p: [0, RIDGE_TOP + 0.02, 0] }));

  // The chimney, coming up through the back of the roof.
  const chimney = { x: -0.95, z: -0.6, top: RIDGE_TOP + 0.35 };
  const chimneyFoot = roofTop(Math.abs(chimney.x) + 0.22) - 0.3;
  parts.push(
    paintGradient(at(box(0.44, chimney.top - chimneyFoot, 0.44), { p: [chimney.x, (chimney.top + chimneyFoot) / 2, chimney.z] }), CHALET.baseDark, CHALET.chimney),
    part(box(0.56, 0.1, 0.56), CHALET.baseDark, { p: [chimney.x, chimney.top + 0.05, chimney.z] }),
  );
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Gus's climbing rock
// ---------------------------------------------------------------------------

/** How high the flat shelf at the top of the face is: just under the boards of the deck on it. */
const SHELF = LEDGE.y - LEDGE.thick;

/**
 * The rock's outline at each height: how high, how far its flat climbing face
 * reaches either side of the middle, how far its back is from the middle of
 * the rock, and how far back from the face it is cut at that height. The face
 * rises to the shelf at the top, where the rock is cut back flat to
 * LEDGE.back, and rises again behind it, narrower and further back.
 */
const CRAG_RINGS: readonly (readonly [y: number, half: number, back: number, cutBack: number])[] = [
  [-0.6, 3.07, 3.5, 0],
  [1.6, 3.07, 3.45, 0],
  [3.8, 3.04, 3.3, 0],
  [6, 2.97, 3.15, 0],
  [8.2, 2.88, 2.95, 0],
  [SHELF, 2.8, 2.74, 0],
  [SHELF, 2.8, 2.74, LEDGE.back],
  [SHELF + 0.75, 2.3, 2.45, LEDGE.back + 0.1],
  [SHELF + 1.35, 1.35, 1.6, LEDGE.back + 0.35],
];

/** Where the layers of stone below the shelf begin: as high as the rows of holds are apart, the topmost reaching up to the shelf. */
const CRAG_LAYERS = Math.floor(SHELF / CLIMBING_WALL.rowGap);

/** Which layer of stone a height is in. */
const cragLayer = (y: number) => (y > SHELF ? CRAG_LAYERS + Math.floor((y - SHELF) / 0.75) : Math.min(CRAG_LAYERS - 1, Math.max(0, Math.floor(y / CLIMBING_WALL.rowGap))));

/** The rock's rings, with one at the foot of every layer: a layer is painted in one colour, so its edges have to be edges of faces too. */
function cragRings(): (typeof CRAG_RINGS)[number][] {
  const shelf = CRAG_RINGS.findIndex(([y]) => y === SHELF);
  const between = (y: number): (typeof CRAG_RINGS)[number] => {
    const above = CRAG_RINGS.findIndex((ring) => ring[0] >= y);
    const [a, b] = [CRAG_RINGS[above - 1], CRAG_RINGS[above]];
    const t = (y - a[0]) / (b[0] - a[0]);
    return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0];
  };
  return [CRAG_RINGS[0], ...Array.from({ length: CRAG_LAYERS - 1 }, (_, i) => between((i + 1) * CLIMBING_WALL.rowGap)), ...CRAG_RINGS.slice(shelf)];
}

/** How many points round the back of the rock, from one edge of its face to the other. */
const CRAG_BACK = 12;

/**
 * One ring of the rock: across its face from right to left as Milo looks at
 * it, then round its back, lumpy where it is far from the face. Rings at the
 * same height are lumpy in the same way, so the shelf between them is flat.
 */
function cragRing([y, half, back]: readonly [number, number, number, number]): Vec3[] {
  const seed = 2.3 + 0.32 * y;
  const ring: Vec3[] = [];
  for (let i = 0; i <= 4; i++) ring.push([half - (i / 4) * 2 * half, y, 0]);
  const corner = Math.atan2(half, CRAG_DEPTH);
  const cornerReach = Math.hypot(half, CRAG_DEPTH);
  for (let k = 1; k < CRAG_BACK; k++) {
    const t = k / CRAG_BACK;
    const angle = -corner - t * (TURN - 2 * corner);
    const nearFace = Math.cos(Math.PI * t) ** 4;
    const lump = 0.16 * wobble(Math.sin(angle), y * 0.3, Math.cos(angle), seed) * (1 - nearFace);
    const reach = Math.min(CRAG_ROCK.radius + 0.34, back + (cornerReach - back) * nearFace + lump);
    ring.push([Math.sin(angle) * reach, y, Math.min(-0.08, -CRAG_DEPTH + Math.cos(angle) * reach)]);
  }
  ring.push(ring[0]);
  return ring;
}

/** A ring cut back flat: every point of it closer to the front than `cutBack` behind the face is pushed straight back to there. */
function cutBack(ring: readonly Vec3[], cutBack: number): Vec3[] {
  return ring.map(([x, y, z]) => [x, y, Math.min(z, -cutBack)]);
}

/**
 * Gus's climbing rock: a tall crag with a flat face towards his clearing (+z)
 * as wide and as tall as the climbing wall, banded like layers of stone, with
 * a mossy shelf cut into the top of the face for the deck and the bell, the
 * rock rising again behind it to a red flag at the summit. The face is at
 * z = 0 and the middle of the rock CRAG_DEPTH behind it.
 */
export function buildCrag(): THREE.BufferGeometry {
  const rows = cragRings().map((ring) => cutBack(cragRing(ring), ring[3]));
  const summit = CRAG_RINGS[CRAG_RINGS.length - 1];
  const peak: Vec3 = [0, summit[0] + 0.3, -CRAG_DEPTH * 0.95];
  rows.push(rows[0].map(() => peak));
  const faceLight = ROCK.light;
  const faceShade = mixed(ROCK.light, ROCK.dark, 0.25);
  const sideShade = mixed(ROCK.dark, ROCK.light, 0.35);
  const body = rocky(
    paintByFace(faceted(skin(rows)), (middle, normal) => {
      if (normal.y > 0.55) return ROCK.moss;
      const even = cragLayer(middle.y) % 2 === 0;
      if (normal.z > 0.8 && middle.z > -0.5) return even ? faceLight : faceShade;
      return even ? sideShade : ROCK.dark;
    }),
  );
  const pole: Vec3 = [0.3, summit[0] + 0.1, -CRAG_DEPTH * 0.95];
  const flagTop = summit[0] + 1.5;
  return merge([
    body,
    paint(rod(pole, [pole[0], flagTop, pole[2]], 0.04, 6), FLAGS.pole),
    paint(
      twoSided(
        [
          [
            [pole[0], flagTop - 0.02, pole[2]],
            [pole[0], flagTop - 0.45, pole[2]],
            [pole[0] + 0.7, flagTop - 0.24, pole[2]],
          ],
        ],
        "each",
      ),
      FLAGS.red,
      0,
      0.05,
    ),
  ]);
}

// ---------------------------------------------------------------------------
// The holds, the deck and the bell on Gus's climbing rock
// ---------------------------------------------------------------------------

/**
 * The face of a hold: how far out towards its edge the pale face reaches,
 * how square its corners are (2 would be an oval; more is squarer, with room
 * for the corners of a letter), and its letter: how tall it is, half the
 * width of its strokes, and how far in front of the face it is painted.
 */
const HOLD_FACE = { share: 0.78, square: 3, letter: 0.25, weight: 0.03, lift: 0.006 } as const;

/** How many points round the outline of a hold. */
const HOLD_SIDES = 12;

/** Moves each point of a round outline, across and up (x, y), out onto a rounded square of the same size: a superellipse. */
function squareOff(geometry: THREE.BufferGeometry, square: number): THREE.BufferGeometry {
  const positions = geometry.attributes.position;
  const bend = (share: number) => Math.sign(share) * Math.abs(share) ** (2 / square);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const radius = Math.hypot(x, y);
    if (radius > 1e-9) positions.setXY(i, radius * bend(x / radius), radius * bend(y / radius));
  }
  return geometry;
}

/** The body of a hold and its face, shaped once and copied for every hold, which only paints them. */
let holdShapes: { body: THREE.BufferGeometry; face: THREE.BufferGeometry } | null = null;
const shapesOfAHold = () => (holdShapes ??= { body: shapeHoldBody(), face: shapeHoldFace() });

/** The body of a hold, round its middle: a soft pebble, its back to sink into the rock, open at the front for its face. */
function shapeHoldBody(): THREE.BufferGeometry {
  const [width, height, depth] = HOLDS.size;
  const outline: [number, number][] = [
    [0.84, -depth],
    [1, -0.36 * depth],
    [0.97, 0.36 * depth],
    [0.88, 0.8 * depth],
    [HOLD_FACE.share, depth],
  ];
  const body = turned(outline, HOLD_SIDES).rotateX(Math.PI / 2);
  squareOff(body, HOLD_FACE.square).scale(width, height, 1);
  // Smooth all the way round, with no seam where the lathe closes.
  body.deleteAttribute("normal");
  const welded = mergeVertices(body, 1e-6);
  welded.computeVertexNormals();
  return welded;
}

/** The flat face on the front of a hold, closing its body. */
function shapeHoldFace(): THREE.BufferGeometry {
  const [width, height, depth] = HOLDS.size;
  const face = disc(HOLD_FACE.share, HOLD_SIDES).rotateX(Math.PI / 2);
  return squareOff(face, HOLD_FACE.square).scale(width, height, 1).translate(0, 0, depth);
}

/** A letter standing on the face of a hold, facing out from the rock. */
function holdLetter(letter: string): THREE.BufferGeometry {
  return flatGlyph(letter, HOLD_FACE.letter, HOLD_FACE.weight)
    .rotateX(Math.PI / 2)
    .translate(0, 0, HOLDS.size[2] + HOLD_FACE.lift);
}

/**
 * One hold on the climbing rock, round its middle, facing out from the rock
 * (+z): a soft pebble in the colour of its row with a pale face, and on the
 * face its letter, or nothing for a hold still to come. The face of a hold
 * Milo has climbed lights up gold.
 */
export function buildHold(row: number, letter: string | null, climbed = false): THREE.BufferGeometry {
  const { body, face } = shapesOfAHold();
  const parts = [paint(body.clone(), HOLD.rows[row]), paint(face.clone(), climbed ? HOLD.lit : HOLD.faces[row])];
  if (letter) parts.push(paint(holdLetter(letter), HOLD.ink));
  return merge(parts);
}

/** A hold as it is drawn: where it is on the rock, its letter or none, and whether Milo has climbed it. */
export interface HoldLook {
  row: number;
  column: number;
  letter: string | null;
  climbed?: boolean;
}

/** Holds in their places on the climbing rock, all in one: in the rock's own frame, x across its face, y up from its foot, z out from it. */
export function buildHoldWall(holds: readonly HoldLook[]): THREE.BufferGeometry {
  return merge(holds.map(({ row, column, letter, climbed }) => buildHold(row, letter, climbed).translate(...holdMiddle(row, column))));
}

/** The boards of the deck: how far they reach either side of the middle of the face, how many lie side by side from front to back, and the slit between two. */
const DECK_BOARDS = { half: 2.55, count: 4, gap: 0.015 } as const;

/**
 * The wooden deck at the top of the climbing rock, where Milo stands to ring
 * the bell: boards laid across the flat shelf cut into the top of the face,
 * flat on top at LEDGE.y, from just over the edge of the face back
 * LEDGE.depth towards the rock behind.
 */
export function buildClimbLedge(): THREE.BufferGeometry {
  const { half, count, gap } = DECK_BOARDS;
  const board = (LEDGE.depth + LEDGE.lip - gap * (count - 1)) / count;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const front = LEDGE.lip - i * (board + gap);
    parts.push(part(box(2 * half, LEDGE.thick, board), i % 2 ? WOOD.plankDark : WOOD.plank, { p: [0, LEDGE.y - LEDGE.thick / 2, front - board / 2] }));
  }
  return merge(parts);
}

/**
 * The arch on the deck that the summit bell hangs from: its two posts, how
 * far either side of the bell they stand and how far behind the edge of the
 * face (out from it, so below 0), and how thick they are; and its crossbar,
 * how high and how thick.
 */
const BELL_ARCH = { x: 1.32, out: -0.55, post: 0.07, bar: LEDGE.y + 2.1, barThick: 0.16 } as const;

/** The hook under the middle of the crossbar: how big round, and how thick. */
const BELL_HOOK = { radius: 0.04, thick: 0.014 } as const;

/**
 * Where the summit bell hangs, in the rock's own frame: from the hook under
 * the middle of the arch, above the deck and between where Milo stands on
 * it; and how far it swings either way when it rings, towards the rock and
 * away from it.
 */
export const SUMMIT_BELL = { y: BELL_ARCH.bar - BELL_ARCH.barThick / 2 - (2 * BELL_HOOK.radius - BELL_HOOK.thick), out: BELL_ARCH.out, swing: 0.35 } as const;

/** The wooden arch on the deck, with a red knob on each post and the hook under its crossbar. */
export function buildBellArch(): THREE.BufferGeometry {
  const { x, out, post, bar, barThick } = BELL_ARCH;
  const top = bar + barThick / 2 + 0.06;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(paintGradient(rod([side * x, LEDGE.y - 0.04, out], [side * x, top, out], post, 8), BELL.post, BELL.postTop));
    parts.push(part(ball(0.1, 1), FLAGS.red, { p: [side * x, top + 0.06, out] }));
  }
  parts.push(paint(beam([-x - 0.16, bar, out], [x + 0.16, bar, out], barThick, barThick), BELL.post));
  parts.push(part(torus(BELL_HOOK.radius, BELL_HOOK.thick, 10, 4), BELL.clapper, { p: [0, SUMMIT_BELL.y + BELL_HOOK.radius - BELL_HOOK.thick, out] }));
  return merge(parts);
}

/**
 * Gus's climbing rock as it stands: the rock, with the deck on the shelf at
 * the top of its face and the bell's arch on the deck. Its holds and the bell
 * are drawn on their own, as they change during a climb.
 */
export function buildClimbingRock(): THREE.BufferGeometry {
  return merge([buildCrag(), buildClimbLedge(), buildBellArch()]);
}

/**
 * The summit bell: a big golden bell with a flared lip and a red band round
 * its waist, hanging from the loop on its crown: the inside of the top of
 * the loop is at the origin, where it hangs on its hook.
 */
export function buildSummitBell(): THREE.BufferGeometry {
  const body = turned(
    [
      [0.31, -0.7],
      [0.36, -0.72],
      [0.36, -0.68],
      [0.3, -0.58],
      [0.245, -0.45],
      [0.225, -0.3],
      [0.215, -0.18],
      [0.18, -0.1],
      [0.1, -0.065],
      [0, -0.06],
    ],
    12,
  );
  const loop = { radius: 0.05, thick: 0.016 };
  return merge([
    paintGradient(body, BELL.metalShade, BELL.metal),
    // Dark inside, though never quite black: lit as warm shadow.
    part(disc(0.31, 12), mixed(BELL.mouth, BELL.clapper, 0.5), { p: [0, -0.7, 0], r: [Math.PI, 0, 0] }),
    part(ball(0.08, 1), BELL.clapper, { p: [0, -0.69, 0] }),
    part(cylinder(0.235, 0.235, 0.07, 12, true), FLAGS.red, { p: [0, -0.3, 0] }),
    // Turned to swing round its own middle line, so it stays on the hook as the bell swings.
    part(torus(loop.radius, loop.thick, 10, 4), BELL.metalShade, { p: [0, -loop.radius + loop.thick, 0], r: [0, Math.PI / 2, 0] }),
  ]);
}

// ---------------------------------------------------------------------------
// The sled run
// ---------------------------------------------------------------------------

/** A sheet of squares in two colours, `columns` across and `rows` down, upright and facing +z: a racing banner. */
function chequered(left: number, right: number, bottom: number, top: number, columns: number, rows: number, light: string, dark: string): THREE.BufferGeometry {
  const grid: Vec3[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: Vec3[] = [];
    for (let i = 0; i <= columns; i++) row.push([left + ((right - left) * i) / columns, bottom + ((top - bottom) * j) / rows, 0]);
    grid.push(row);
  }
  const cell = (right - left) / columns;
  const tall = (top - bottom) / rows;
  return paintFaces(sheet(grid, "each"), (middle) => ((Math.floor((middle.x - left) / cell) + Math.floor((middle.y - bottom) / tall)) % 2 ? dark : light));
}

/**
 * The start gate at the top of the run: two striped posts either side of it,
 * a chequered banner high across it, and a pennant on each post.
 */
export function buildStartGate(): THREE.BufferGeometry {
  const span = runHalfWidth(0.5) + GATE_OUT;
  const post = 0.3;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * span;
    for (let k = 0; k < 5; k++) parts.push(part(cylinder(post, post, 0.62, 10, true), k % 2 ? GATE.white : GATE.stripe, { p: [x, -0.3 + 0.31 + k * 0.62, 0] }));
    parts.push(part(ball(post + 0.04, 1), GATE.bar, { p: [x, 3.0, 0] }));
    parts.push(paint(rod([x, 3.2, 0], [x, 4.15, 0], 0.035, 5), FLAGS.pole));
    parts.push(paint(twoSided([[[x, 4.12, 0], [x, 3.72, 0], [x, 3.92, 0.6]]], "each"), side < 0 ? FLAGS.red : FLAGS.blue, 0, 0.05));
  }
  parts.push(chequered(-span + post, span - post, 2.3, 2.95, 14, 2, FLAGS.checkLight, FLAGS.checkDark));
  parts.push(paint(rod([-span, 3.02, 0], [span, 3.02, 0], 0.08, 8), GATE.bar));
  return merge(parts);
}

/**
 * The finish arch at the bottom of the run: a fat rainbow of seven colours
 * standing on its two feet either side of the run, with a chequered banner
 * hanging high across it.
 */
export function buildFinishArch(): THREE.BufferGeometry {
  const span = runHalfWidth(RUN_FINISH) + GATE_OUT;
  const tube = 0.38;
  const lift = 0.35;
  const arch = paintFaces(at(torus(span, tube, 28, 8, Math.PI), { p: [0, lift, 0], s: [1, 1.1, 1] }), (middle) => {
    // Undoing the stretch, or the seams between two colours would run along the slant of the faces, like teeth.
    const angle = Math.atan2((middle.y - lift) / 1.1, middle.x);
    return GEM_RAINBOW[Math.min(6, Math.max(0, Math.floor((angle / Math.PI) * 7)))];
  });
  const parts = [arch];
  for (const side of [-1, 1]) parts.push(part(cylinder(tube, tube + 0.04, lift + 0.35, 8), GEM_RAINBOW[side < 0 ? 6 : 0], { p: [side * span, (lift - 0.35) / 2, 0] }));
  parts.push(chequered(-2.4, 2.4, 3.1, 3.6, 10, 2, FLAGS.checkLight, FLAGS.checkDark));
  return merge(parts);
}

/** A little flag on a pole beside the run. The flag takes the instance's colour; it flies downhill, along +z. */
export function buildRunFlag(): THREE.BufferGeometry {
  return merge([
    paint(at(cylinder(0.025, 0.03, 1.5, 4), { p: [0, 0.55, 0] }), FLAGS.pole),
    madeOf(paint(twoSided([[[0, 1.28, 0], [0, 0.98, 0], [0, 1.13, 0.42]]], "each"), "#ffffff", 1, 0.05), "cloth"),
  ]);
}

/** A snowman, with coal eyes and buttons, a carrot nose, a red hat and scarf, and twigs for arms. Looking along +z. */
function buildSnowman(): THREE.BufferGeometry {
  const snow = (radius: number, y: number) => paintGradient(at(ball(radius, 1), { p: [0, y, 0] }), SNOWMAN.snowShade, SNOWMAN.snow);
  const head = 1.86;
  const parts = [snow(0.6, 0.42), snow(0.45, 1.2), snow(0.32, head)];
  for (const side of [-1, 1]) parts.push(part(ball(0.045, 0), SNOWMAN.coal, { p: [side * 0.11, head + 0.08, 0.28] }));
  for (const dy of [-0.15, 0.05, 0.25]) parts.push(part(ball(0.045, 0), SNOWMAN.coal, { p: [0, 1.2 + dy, Math.sqrt(0.45 ** 2 - dy ** 2) + 0.01] }));
  parts.push(part(cone(0.06, 0.3, 6), SNOWMAN.carrot, { p: [0, head - 0.01, 0.44], r: [Math.PI / 2, 0, 0] }));
  parts.push(
    part(cylinder(0.3, 0.3, 0.04, 10), SNOWMAN.hat, { p: [0, head + 0.25, 0] }),
    part(cylinder(0.2, 0.21, 0.28, 10), SNOWMAN.hat, { p: [0, head + 0.4, 0] }),
    part(cylinder(0.215, 0.215, 0.06, 10, true), SNOWMAN.hatBand, { p: [0, head + 0.31, 0] }),
    part(torus(0.33, 0.065, 12, 4), SNOWMAN.hat, { p: [0, 1.58, 0], r: [Math.PI / 2, 0, 0] }),
    part(box(0.14, 0.4, 0.05), SNOWMAN.hat, { p: [0.18, 1.38, 0.36], r: [0.25, 0, 0.1] }),
  );
  for (const side of [-1, 1]) {
    const hand: Vec3 = [side * 0.86, 1.62, 0.05];
    parts.push(paint(rod([side * 0.38, 1.3, 0], hand, 0.03, 5), SNOWMAN.twig));
    parts.push(paint(rod(hand, [side * 1.0, 1.78, 0.08], 0.018, 4), SNOWMAN.twig));
    parts.push(paint(rod([side * 0.72, 1.54, 0.04], [side * 0.78, 1.74, 0.02], 0.018, 4), SNOWMAN.twig));
  }
  return merge(parts);
}

/** A big boulder with snow on its top, for the run to pass either side of. */
function buildForkRock(): THREE.BufferGeometry {
  const stone = at(boulder(1.02, 1.45, 4.2), { p: [0, -0.12, 0] });
  return merge([paintGradient(faceted(stone), ROCK.dark, ROCK.light), capOf(stone, 0.6, SNOW.cap)]);
}

/** A little snowy fir in the middle of a fork. */
function buildForkPine(): THREE.BufferGeometry {
  return conifer(
    { radius: 0.2, top: 0.6 },
    [
      { radius: 1, height: 1.25, bottom: 0.35 },
      { radius: 0.8, height: 1.15, bottom: 1.1 },
      { radius: 0.55, height: 1.05, bottom: 1.85 },
    ],
    true,
    { needle: NEEDLES.fir[1], shade: mixed(NEEDLES.fir[1], "#1d4d33", 0.4) },
  );
}

/** What stands in the middle of a fork of the run. */
export function buildForkMarker(kind: ForkMarkerSpec["kind"]): THREE.BufferGeometry {
  if (kind === "snowman") return buildSnowman();
  if (kind === "rock") return buildForkRock();
  return buildForkPine();
}

// ---------------------------------------------------------------------------
// The crystal grotto
// ---------------------------------------------------------------------------

/** How many points round a wall rock of the grotto. */
const PILLAR_SIDES = 10;

/**
 * One of the tall rocks round the crystal grotto, with clusters of crystals
 * growing out of its inside (+z), towards the grotto's floor.
 */
export function buildGrottoWall(index: number): THREE.BufferGeometry {
  const seed = index * 1.37 + 0.5;
  const tall = 3.1 + 0.9 * ((index * 0.618 + 0.3) % 1);
  const rings: readonly (readonly [number, number])[] = [
    [-0.4, 1.22],
    [0.8, 1.18],
    [1.7, 1.05],
    [2.5, 0.92],
    [tall - 0.45, 0.62],
    [tall, 0.22],
  ];
  const rows: Vec3[][] = rings.map(([y, radius]) =>
    Array.from({ length: PILLAR_SIDES + 1 }, (_, k) => {
      const angle = ((k % PILLAR_SIDES) / PILLAR_SIDES) * TURN;
      const reach = radius * (1 + 0.08 * wobble(Math.sin(angle), y * 0.4, Math.cos(angle), seed));
      return [Math.sin(angle) * reach, y, Math.cos(angle) * reach] as Vec3;
    }),
  );
  rows.push(rows[0].map(() => [0, tall + 0.08, 0] as Vec3));
  const rockShade = mixed(ROCK.dark, ROCK.light, 0.4);
  const parts = [
    rocky(paintByFace(faceted(skin(rows, true)), (middle, normal) => (normal.y > 0.6 ? ROCK.moss : Math.floor((Math.atan2(middle.x, middle.z) + Math.PI) / (TURN / PILLAR_SIDES)) % 2 ? ROCK.dark : rockShade))),
  ];
  const radiusAt = (y: number) => {
    for (let i = 0; i < rings.length - 1; i++) {
      const [y0, r0] = rings[i];
      const [y1, r1] = rings[i + 1];
      if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return rings[rings.length - 1][1];
  };
  const clusters = [
    { angle: -0.35, y: 1.5, size: 1 },
    { angle: 0.4, y: 2.25, size: 0.85 },
    { angle: 0.05, y: 0.2, size: 0.6 },
  ];
  clusters.forEach((cluster, c) => {
    for (let k = 0; k < 3; k++) {
      const angle = cluster.angle + (k - 1) * 0.28;
      const out = radiusAt(cluster.y) * 0.92;
      const base = new THREE.Vector3(Math.sin(angle) * out, cluster.y + (k - 1) * 0.12, Math.cos(angle) * out);
      const direction = new THREE.Vector3(Math.sin(angle + (k - 1) * 0.3), 1.1 + k * 0.35, Math.cos(angle + (k - 1) * 0.3)).normalize();
      const length = cluster.size * (0.55 - k * 0.08);
      const radius = cluster.size * 0.08;
      const tip = length * 0.45;
      const colour = CRYSTALS[(index + c + k) % CRYSTALS.length];
      const turn = turnTo(direction, UP);
      parts.push(
        part(cylinder(radius, radius, length, 6, true), colour, { p: base.clone().addScaledVector(direction, length / 2).toArray() as Vec3, r: turn }),
        part(cone(radius, tip, 6), colour, { p: base.clone().addScaledVector(direction, length + tip / 2).toArray() as Vec3, r: turn }),
      );
    }
  });
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The lambs' meadow
// ---------------------------------------------------------------------------

/** The longest a stretch of fence runs between two posts. */
const FENCE_SPAN = 1.1;
/** How high the two rails of the fence are above the ground. */
export const RAILS = [0.42, 0.78] as const;

/**
 * The fence round the lambs' meadow, in the world's own coordinates, its
 * posts standing on the ground wherever they are. The rails of the west pen
 * are blue and those of the east pen yellow, like the bells of the lambs that
 * live in them, and a coloured ball tops each post at their openings. Over
 * the open gate in the east fence is a high wooden arch.
 */
export function buildMeadowFence(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pens = PADDOCK.pens.map((pen) => ({ ...pen, colour: pen.x < PADDOCK.x ? PENS.blue : PENS.yellow }));
  const penAt = (x: number, z: number) => pens.find((pen) => Math.abs(x - pen.x) <= pen.halfWidth + 0.05 && z <= pen.z + pen.halfDepth + 0.05);
  const post = (x: number, z: number, tall: number) => {
    const y = terrainHeight(x, z);
    return paintGradient(at(box(0.14, tall + 0.25, 0.14), { p: [x, y + (tall - 0.25) / 2, z] }), PENS.fenceDark, PENS.post);
  };
  for (const run of MEADOW_FENCE) {
    const spans = Math.max(1, Math.ceil(Math.hypot(run.bx - run.ax, run.bz - run.az) / FENCE_SPAN));
    let last: Vec3 | null = null;
    for (let k = 0; k <= spans; k++) {
      const x = run.ax + ((run.bx - run.ax) * k) / spans;
      const z = run.az + ((run.bz - run.az) * k) / spans;
      const here: Vec3 = [x, terrainHeight(x, z), z];
      parts.push(post(x, z, 0.95));
      if (last) {
        const pen = penAt((x + last[0]) / 2, (z + last[2]) / 2);
        for (const lift of RAILS) {
          const rail = beam([last[0], last[1] + lift, last[2]], [here[0], here[1] + lift, here[2]], 0.07, 0.12);
          parts.push(pen ? paint(rail, pen.colour) : paintGradient(rail, PENS.fenceDark, PENS.fence));
        }
      }
      last = here;
    }
  }
  for (const pen of pens) {
    for (const side of [-1, 1]) {
      const x = pen.x + side * pen.halfWidth;
      const z = pen.z + pen.halfDepth;
      parts.push(post(x, z, 1.32), part(ball(0.2, 1), pen.colour, { p: [x, terrainHeight(x, z) + 1.48, z] }));
    }
  }
  // The arch over the gate, high above Milo and the lambs.
  const gate = MEADOW_GATE;
  const ends = [-1, 1].map((side) => gate.z + (side * gate.width) / 2);
  const high = Math.max(...ends.map((z) => terrainHeight(gate.x, z))) + 2.6;
  for (const z of ends) parts.push(post(gate.x, z, high - terrainHeight(gate.x, z) + 0.12));
  parts.push(
    paintGradient(beam([gate.x, high, ends[0] - 0.3], [gate.x, high, ends[1] + 0.3], 0.16, 0.18), PENS.fenceDark, PENS.fence),
    part(box(0.08, 0.36, 0.6), PENS.blue, { p: [gate.x, high - 0.3, gate.z - 0.3] }),
    part(box(0.08, 0.36, 0.6), PENS.yellow, { p: [gate.x, high - 0.3, gate.z + 0.3] }),
  );
  return merge(parts);
}

/**
 * The two leaves of the gate across a pen's mouth hang on its two corner
 * posts, each `inset` along the mouth from its post's middle, and meet in the
 * middle with a `gap` between them. Each hangs `foot` off the ground, as high
 * as the fence, with `stile`-thick uprights at its ends.
 */
export const PEN_GATE = { inset: 0.14, gap: 0.04, foot: 0.08, top: 0.95, stile: 0.08 } as const;

/** How long each leaf of a pen's gate is, from its hinge to its free end. */
export function penGateLength(pen: { halfWidth: number }): number {
  return pen.halfWidth - PEN_GATE.inset - PEN_GATE.gap / 2;
}

/**
 * One leaf of a pen's gate, hinged at the origin and reaching `length` along
 * +x, hanging just off the ground: a wooden upright at each end and, between
 * them, rails at the fence's own heights and a brace from the foot of the
 * hinge to the top of the free end, all three painted `colour`.
 */
export function buildPenGate(length: number, colour: string): THREE.BufferGeometry {
  const { foot, top, stile } = PEN_GATE;
  const tall = top - foot;
  const upright = (x: number) => paintGradient(at(box(stile, tall, stile), { p: [x, foot + tall / 2, 0] }), PENS.fenceDark, PENS.post);
  const from = stile;
  const to = length - stile;
  return merge([
    upright(stile / 2),
    upright(length - stile / 2),
    ...RAILS.map((y) => paint(beam([from, y, 0], [to, y, 0], 0.06, 0.11), colour)),
    paint(beam([from, RAILS[0] - 0.02, 0], [to, RAILS[1] + 0.02, 0], 0.05, 0.09), colour),
  ]);
}

// ---------------------------------------------------------------------------
// Things to hop onto and bounce on
// ---------------------------------------------------------------------------

/**
 * Round bales of hay standing on end: one bale for a low step, two stacked
 * for a high one. Milo stands on the flat top of the highest, where the straw
 * is rolled in a swirl.
 */
export function buildHayBale(step: StepSpec): THREE.BufferGeometry {
  const { radius: r, height: h } = step;
  const bales = h > 1.2 ? 2 : 1;
  const each = h / bales;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bales; i++) {
    const bottom = i === 0 ? -0.3 : i * each;
    const top = (i + 1) * each;
    const bale = turned(
      [
        [r * 0.97, bottom],
        [r, bottom + 0.12],
        [r, top - 0.12],
        [r - 0.05, top - 0.03],
        [r - 0.13, top],
        [0, top],
      ],
      16,
    );
    parts.push(paintGradient(bale, HAY.strawDark, HAY.straw));
    for (const share of [0.3, 0.7]) parts.push(part(cylinder(r + 0.015, r + 0.015, 0.06, 16, true), HAY.band, { p: [0, i * each + each * share, 0] }));
  }
  parts.push(paint(flatRing(r * 0.22, r * 0.3, h + 0.005), HAY.strawDark), paint(flatRing(r * 0.52, r * 0.6, h + 0.005), HAY.strawLight));
  return merge(parts);
}

/** A round stone of the lookout on the summit, its sides in chunky facets and a layer of snow on its flat top. */
export function buildLookoutStone(step: StepSpec): THREE.BufferGeometry {
  const { radius: r, height: h } = step;
  const pillar = turned(
    [
      [r * 1.04, -0.35],
      [r, h * 0.3],
      [r * 0.95, h - 0.12],
      [r * 0.9, h - 0.02],
      [r * 0.82, h],
      [0, h],
    ],
    9,
  );
  const shade = mixed(ROCK.dark, ROCK.light, 0.45);
  return merge([
    rocky(paintByFace(faceted(pillar), (middle, normal) => (normal.y > 0.7 ? ROCK.light : Math.floor((Math.atan2(middle.x, middle.z) + Math.PI) / (TURN / 9)) % 2 ? ROCK.dark : shade))),
    part(cylinder(r * 0.86, r * 0.9, 0.05, 9), SNOW.cap, { p: [0, h + 0.005, 0] }),
  ]);
}

/**
 * A round trampoline: a padded frame in red and cream on six short legs, and
 * a springy blue mat with paler rings. The mat is exactly as high as the
 * springy top Milo lands on.
 */
export function buildTrampoline(spec: BouncerSpec): THREE.BufferGeometry {
  const { capRadius: R, capHeight: H } = spec;
  const ring = R * 0.94;
  const tube = 0.09;
  const frameY = H - 0.045;
  const pads = 12;
  const parts: THREE.BufferGeometry[] = [
    paintFaces(at(torus(ring, tube, 24, 6), { r: [Math.PI / 2, 0, 0], p: [0, frameY, 0] }), (middle) =>
      Math.floor(((Math.atan2(middle.z, middle.x) + Math.PI) / TURN) * pads) % 2 ? TRAMPOLINE.frame : TRAMPOLINE.leg,
    ),
    part(disc(ring - 0.02, 24), TRAMPOLINE.mat, { p: [0, H - 0.02, 0] }),
    paint(flatRing(R * 0.45, R * 0.56, H - 0.012, 24), TRAMPOLINE.matLight),
    part(disc(R * 0.18, 16), TRAMPOLINE.matLight, { p: [0, H - 0.012, 0] }),
  ];
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * TURN + Math.PI / 6;
    const x = Math.cos(angle) * ring;
    const z = Math.sin(angle) * ring;
    parts.push(paint(rod([x, -0.25, z], [x, frameY, z], 0.055, 5), TRAMPOLINE.frameDark));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The summit, the nest and the cubs' bed
// ---------------------------------------------------------------------------

/** The summit cairn: five stones piled up, smaller and smaller, snow on the top ones, and a red pennant flying from a pole. */
export function buildCairn(): THREE.BufferGeometry {
  const stones: readonly (readonly [radius: number, half: number, middle: number, seed: number])[] = [
    [1, 0.45, 0.15, 1.2],
    [0.8, 0.36, 0.72, 2.3],
    [0.62, 0.3, 1.18, 3.1],
    [0.46, 0.24, 1.52, 4.4],
    [0.32, 0.2, 1.78, 5.2],
  ];
  const parts: THREE.BufferGeometry[] = [];
  stones.forEach(([radius, half, middle, seed], i) => {
    const stone = at(boulder(radius, half, seed), { p: [Math.sin(seed) * 0.08, middle, Math.cos(seed) * 0.08] });
    parts.push(paintGradient(faceted(stone), ROCK.dark, ROCK.light));
    if (i >= 2) parts.push(capOf(stone, 0.86, SNOW.cap));
  });
  const pole: Vec3 = [0, 1.7, 0];
  parts.push(
    paint(rod(pole, [0, 2.75, 0], 0.04, 6), SUMMIT.pole),
    paint(twoSided([[[0, 2.72, 0], [0, 2.3, 0], [0.65, 2.52, 0.05]]], "each"), SUMMIT.pennant, 0, 0.06),
  );
  return merge(parts);
}

/** Skye's nest: a big low ring of woven twigs round a soft floor of down, with a feather or two. */
export function buildNest(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(torus(1, 0.3, 18, 6), { r: [Math.PI / 2, 0, 0], p: [0, 0.28, 0], s: [1, 1, 0.8] }), NEST.twig, NEST.twigLight),
    paint(at(dome(0.85, 12, 3), { s: [1, 0.2, 1], p: [0, 0.02, 0] }), NEST.down),
  ];
  for (let k = 0; k < 10; k++) {
    const from = (k / 10) * TURN;
    const to = from + 0.9;
    const reach = 1.02 + 0.08 * Math.sin(k * 2.1);
    const y = 0.3 + 0.1 * Math.sin(k * 1.7) + 0.08;
    parts.push(paint(rod([Math.cos(from) * reach, y, Math.sin(from) * reach], [Math.cos(to) * reach, y + 0.08 * Math.cos(k), Math.sin(to) * reach], 0.035, 4), k % 2 ? NEST.twig : NEST.twigLight));
  }
  for (const angle of [0.7, 3.9]) {
    parts.push(paint(twoSided(leaf([Math.cos(angle) * 1.05, 0.5, Math.sin(angle) * 1.05], new THREE.Vector3(Math.cos(angle + 1.2), 0.35, Math.sin(angle + 1.2)), 0.32, 0.06)), NEST.down));
  }
  return merge(parts);
}

/** The cubs' bed: a low, soft heap of bamboo leaves, with loose leaves scattered over it. */
export function buildLeafBed(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [paintGradient(at(dome(1.5, 14, 3), { s: [1, 0.07, 1] }), LEAF_BED.leafDark, LEAF_BED.leaf)];
  const colours = [LEAF_BED.leaf, LEAF_BED.leafLight, LEAF_BED.leafDark];
  for (let k = 0; k < 26; k++) {
    const out = 0.2 + 1.3 * Math.sqrt((k * 0.618) % 1);
    const angle = k * 2.4;
    const base: Vec3 = [Math.cos(angle) * out, 0.105 * Math.sqrt(Math.max(0, 1 - (out / 1.5) ** 2)) + 0.025, Math.sin(angle) * out];
    const direction = new THREE.Vector3(Math.cos(angle + k), 0.05, Math.sin(angle + k));
    parts.push(paint(twoSided(leaf(base, direction, 0.26, 0.06, -0.015)), colours[k % 3]));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// The cable car
// ---------------------------------------------------------------------------

/** How far either side of the line of the cable car each of its two ropes runs, one cabin on each. */
export const CABLE_SPREAD = 1.2;

/** A cabin: how wide, how deep (along the rope) and how tall, from its floor to the top of its roof. */
export const CABIN_SIZE = { width: 1.7, depth: 1.9, height: 1.95 } as const;

/** How thick the cable car's ropes are, from their middle. */
export const ROPE_RADIUS = 0.04;

/**
 * The arm a cabin hangs from: up from its roof to under the rope, out beside
 * the rope, up again, and in to the grip. How far out it reaches, how far
 * under the rope it turns, how far under the rope it meets the grip, and how
 * thick it is.
 */
const ARM = { out: 0.3, under: 0.55, top: 0.1, thick: 0.045 } as const;

/** The plate of the grip that hangs down beside the rope, on the arm's side, and holds the arm. */
const GRIP_PLATE = { x: 0.12, half: 0.02, top: 0.3, bottom: -0.2, halfLength: 0.36 } as const;

/**
 * A cabin of the cable car: red below, windows all round, a white roof, and
 * doors at both ends. It hangs from an arm that reaches up round the outside
 * of its rope (+x) to the grip, CABIN_HANGER above its floor, so it passes the
 * wheels the towers hold up under the rope. The rope runs along z.
 */
export function buildCabin(): THREE.BufferGeometry {
  const { width: w, depth: d, height: h } = CABIN_SIZE;
  const sill = 1;
  const eaves = h - 0.3;
  const parts: THREE.BufferGeometry[] = [
    paintGradient(at(softBox(w - 0.02, sill, d - 0.02, 0.12, 1), { p: [0, sill / 2, 0] }), CABLE.cabinDark, CABLE.cabin),
    part(box(w - 0.16, eaves - sill + 0.04, d - 0.16), CABLE.window, { p: [0, (sill + eaves) / 2, 0] }),
    part(box(w - 0.04, 0.06, d - 0.04), CABLE.frame, { p: [0, sill + 0.02, 0] }),
    paintGradient(at(softBox(w, h - eaves, d, 0.12, 1), { p: [0, (h + eaves) / 2, 0] }), CABLE.frame, CABLE.roof),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) parts.push(part(box(0.12, eaves - sill, 0.12), CABLE.frame, { p: [sx * (w / 2 - 0.08), (sill + eaves) / 2, sz * (d / 2 - 0.08)] }));
    parts.push(part(box(0.05, eaves - sill, 0.05), CABLE.frame, { p: [sx * (w / 2 - 0.07), (sill + eaves) / 2, 0] }));
    parts.push(part(box(0.05, eaves - sill, 0.05), CABLE.frame, { p: [0, (sill + eaves) / 2, sx * (d / 2 - 0.07)] }));
    parts.push(part(box(0.7, 0.85, 0.03), CABLE.cabinDark, { p: [0, 0.48, sx * (d / 2 - 0.005)] }));
  }
  const low = CABIN_HANGER - ARM.under;
  const high = CABIN_HANGER - ARM.top;
  parts.push(
    paint(rod([0, h - 0.05, 0], [0, low, 0], ARM.thick, 6), CABLE.hanger),
    paint(rod([0, low, 0], [ARM.out, low, 0], ARM.thick, 6), CABLE.hanger),
    paint(rod([ARM.out, low, 0], [ARM.out, high, 0], ARM.thick, 6), CABLE.hanger),
    paint(rod([ARM.out, high, 0], [GRIP_PLATE.x, high, 0], ARM.thick, 6), CABLE.hanger),
  );
  return merge(parts);
}

/**
 * The grip that runs along the rope and holds a cabin's arm: two yellow wheels
 * on top of the rope, a bar over them, and a plate down the arm's side of the
 * rope (+x) that the arm is fixed to. Nothing of it hangs below the rope on
 * the other side, where each tower holds up its wheel. The rope's middle runs
 * along z through the origin; the grip tips to lie along the rope as it climbs.
 */
export function buildCabinGrip(): THREE.BufferGeometry {
  const wheel = 0.1;
  const axle = ROPE_RADIUS + wheel;
  const { x, half, top, bottom, halfLength } = GRIP_PLATE;
  const parts: THREE.BufferGeometry[] = [
    part(box(2 * half, top - bottom, 2 * halfLength), CABLE.hanger, { p: [x, (top + bottom) / 2, 0] }),
    part(box(x + half + 0.05, 0.05, 2 * halfLength), CABLE.hanger, { p: [(x + half - 0.05) / 2, top - 0.025, 0] }),
  ];
  for (const sz of [-1, 1]) {
    parts.push(
      part(cylinder(wheel, wheel, 0.08, 10), CABLE.wheel, { p: [0, axle, sz * 0.3], r: [0, 0, Math.PI / 2] }),
      part(cylinder(0.025, 0.025, x + 0.04, 6), CABLE.hanger, { p: [x / 2 - 0.02, axle, sz * 0.3], r: [0, 0, Math.PI / 2] }),
    );
  }
  return merge(parts);
}

/**
 * How to turn a cabin and its grip on the rope on one side of the line (the
 * side of +x in the frame of a tower or station, whose rope runs along z),
 * where the rope climbs `slope` for each metre it runs along +z: the cabin
 * turned so its arm reaches out away from the middle of the line, and the
 * grip, turned the same way, tipped to lie along the rope. The grip's turn is
 * the yaw first, then the pitch (Euler order YXZ).
 */
export function cabinTurn(side: -1 | 1, slope: number): { yaw: number; pitch: number } {
  return { yaw: side > 0 ? 0 : Math.PI, pitch: -side * Math.atan(slope) };
}

/** Where each tower holds a wheel from: a plate this far inside the rope, so the cabins' arms pass outside. */
const SHEAVE_HOLDER = CABLE_SPREAD - 0.12;

/**
 * A steel tower of the cable car, `height` to the middle of the ropes where
 * they run over it: a slim mast on a round footing, with a crossarm at the
 * top, a wheel under each rope held from the inside, and a red light on top.
 */
export function buildCableTower(height: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paintGradient(cylinder(0.8, 0.8, 0.6, 10), CABLE.towerDark, CABLE.hutBase),
    paintGradient(
      turned(
        [
          [0.55, 0.2],
          [0.42, height * 0.35],
          [0.26, height - 3.4],
          [0.22, height - 0.35],
          [0, height - 0.3],
        ],
        8,
      ),
      CABLE.towerDark,
      CABLE.tower,
    ),
    part(box(2 * SHEAVE_HOLDER, 0.24, 0.36), CABLE.towerDark, { p: [0, height - 0.33, 0] }),
    part(ball(0.13, 1), FLAGS.red, { p: [0, height - 0.15, 0] }),
  ];
  for (const y of [height * 0.2, height * 0.45]) parts.push(part(cylinder(0.5 - y * 0.02, 0.5 - y * 0.02, 0.12, 8, true), CABLE.towerDark, { p: [0, y, 0] }));
  const sheave = 0.18;
  const middle = height - ROPE_RADIUS - sheave;
  for (const side of [-1, 1]) {
    parts.push(
      part(cylinder(sheave, sheave, 0.1, 12), CABLE.wheel, { p: [side * CABLE_SPREAD, middle, 0], r: [0, 0, Math.PI / 2] }),
      part(box(0.04, 0.26, 0.3), CABLE.towerDark, { p: [side * (SHEAVE_HOLDER + 0.02), middle - 0.06, 0] }),
      part(cylinder(0.035, 0.035, CABLE_SPREAD + 0.05 - SHEAVE_HOLDER, 8), CABLE.towerDark, {
        p: [side * (SHEAVE_HOLDER + CABLE_SPREAD + 0.05) / 2, middle, 0],
        r: [0, 0, Math.PI / 2],
      }),
    );
  }
  return merge(parts);
}

/** The big wheel at the back of each station that both ropes turn round: how far behind the docks it is, and how far from its hub the middle of the rope runs round it. */
export const BULL_WHEEL = { z: -1.3, radius: CABLE_SPREAD } as const;

/**
 * How high the big wheel is, at a station whose rope climbs `rise` for each
 * metre it runs out of the station: on the line of the rope, so the rope runs
 * straight from the wheel through each dock and on up the line.
 */
export function bullWheelHeight(rise: number): number {
  return DOCK_FLOOR + CABIN_HANGER + BULL_WHEEL.z * rise;
}

/** How high the gable at the front of a station starts: above the ropes and the grips running on them as they leave. */
const FRONT_GABLE = 4.5;

/**
 * A station of the cable car: a wooden shelter over two docks, one under each
 * rope (at x = ±CABLE_SPREAD), with the big yellow wheel the ropes turn round
 * under its roof, behind the docks, where the rope climbs `rise` for each
 * metre out of the station. The line runs out along +z, where the shelter is
 * open up to its roof, so the cabins ride out under it.
 */
export function buildCableStation(rise: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [paintGradient(at(box(4.6, 0.28, 3), { p: [0, -0.06, 0] }), CABLE.hutBase, mixed(CABLE.hutBase, "#ffffff", 0.3))];
  const postX = 2.25;
  const postZ = 1.3;
  const eave = 2.75;
  const pitch = Math.atan(0.9 / eave);
  const under = 4.1 + Math.tan(pitch) * eave;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) parts.push(paintGradient(at(box(0.22, 4.4, 0.22), { p: [sx * postX, 2.1, sz * postZ] }), CABLE.hutBase, CABLE.hut));
    parts.push(
      paintGradient(at(box(0.12, 1.1, 2.4), { p: [sx * 2.3, 0.63, 0] }), mixed(CABLE.hut, "#000000", 0.12), CABLE.hut),
      part(box(0.2, 0.2, 2 * postZ + 0.22), CABLE.hut, { p: [sx * postX, 3.95, 0] }),
    );
    parts.push(paintByFace(roofSlab(sx, eave, under, pitch, 0.14, 3.6), (_, normal) => (normal.y > 0.4 ? CABLE.hutRoof : mixed(CABLE.hutRoof, "#000000", 0.15))));
  }
  // A beam across the back, and a gable over it; at the front only the top of the gable, above the ropes.
  parts.push(part(box(2 * postX + 0.22, 0.2, 0.2), CABLE.hut, { p: [0, 3.95, -postZ] }));
  const apex = under - 0.04;
  const gable = (bottom: number) => {
    const half = ((postX + 0.1) * (apex - bottom)) / (apex - 4.05);
    return extrude(new THREE.Shape([new THREE.Vector2(-half, bottom), new THREE.Vector2(half, bottom), new THREE.Vector2(0, apex)]), 0.1, 0);
  };
  parts.push(part(gable(4.05), CABLE.hut, { p: [0, 0, -(postZ + 0.1)] }), part(gable(FRONT_GABLE), CABLE.hut, { p: [0, 0, postZ + 0.1] }));
  // The big wheel, its hub and spokes, hanging from the ridge on its axle. The rope runs round the outside of its rim.
  const { z } = BULL_WHEEL;
  const y = bullWheelHeight(rise);
  const tube = 0.08;
  const radius = BULL_WHEEL.radius - ROPE_RADIUS - tube;
  parts.push(
    part(torus(radius, tube, 24, 6), CABLE.wheel, { p: [0, y, z], r: [Math.PI / 2, 0, 0] }),
    part(cylinder(0.2, 0.2, 0.25, 10), CABLE.towerDark, { p: [0, y, z] }),
    paint(rod([0, y, z], [0, under - 0.02, z], 0.08, 6), CABLE.tower),
  );
  // The spokes run square to the docks, clear of the grips of the cabins waiting in them.
  for (let k = 0; k < 4; k++) {
    const angle = (k * Math.PI) / 2;
    parts.push(paint(rod([0, y, z], [Math.cos(angle) * radius, y, z + Math.sin(angle) * radius], 0.04, 4), CABLE.wheel));
  }
  return merge(parts);
}
