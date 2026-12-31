/**
 * Where the lamps of a model are. Its corners remember what they are made of
 * (see `lib/surfaces.ts`), so nobody has to say it a second time: all that is
 * a lamp and hangs together, or lies close together and looks the same way, is
 * one light, such as the panes of a window. Of a paper lantern, which shines
 * as a whole, all is a lamp but what is dark, such as its string.
 */
import * as THREE from "three";
import { finish } from "../lib/background";
import { madeAt } from "../lib/geometry";
import { SURFACES } from "../lib/surfaces";

export interface LampSpot {
  /** Its middle. */
  at: THREE.Vector3;
  /** It is as large as a disc this wide, from the middle to the rim. */
  size: number;
  /** Which way it shines: of length one from a window, which is flat, and the shorter the more it shines all round. */
  facing: THREE.Vector3;
  /** Whether it is a pane with a front and a back, which shines out of both. */
  bothSides: boolean;
  color: THREE.Color;
  /** How much it takes of the colour that a copy of the model has for itself, from 0 to 1. */
  tint: number;
  surface: "lamp" | "crystal";
}

/** What belongs to one light, summed up over its triangles by how large they are. */
interface Sum {
  surface: "lamp" | "crystal";
  area: number;
  /** All that it fills. */
  box: THREE.Box3;
  at: THREE.Vector3;
  facing: THREE.Vector3;
  /** The same for its triangles without telling front from back: how much each pair of directions has in common, as a table of three by three. */
  sides: THREE.Matrix3;
  color: THREE.Color;
  tint: number;
}

const NONE: readonly LampSpot[] = [];
/** So many triangles are looked at in one step of the work, or so many pairs of pieces. */
const STEP = 3000;
/** What is found in each model: by its marks, or in all of it. */
const [byMarks, inAll] = [new WeakMap<THREE.BufferGeometry, readonly LampSpot[]>(), new WeakMap<THREE.BufferGeometry, readonly LampSpot[]>()];

/** What is no brighter than this does not shine, even where all the rest does. */
const DARK = 0.35;
/** What reaches further from its middle than so many times its size is no lamp but a ring or a tube, with nothing in its middle that shines. */
const LONGEST = 3.6;

const [LAMP, CRYSTAL] = [SURFACES.indexOf("lamp"), SURFACES.indexOf("crystal")];

const [a, b, c, middle, across] = Array.from({ length: 5 }, () => new THREE.Vector3());
const tone = new THREE.Color();
const pair = new THREE.Matrix3();

/** Corners closer together than a millimetre are one. */
const near = ({ x, y, z }: THREE.Vector3): string => `${Math.round(x * 1000)} ${Math.round(y * 1000)} ${Math.round(z * 1000)}`;

const newSum = (surface: "lamp" | "crystal"): Sum => ({ surface, area: 0, box: new THREE.Box3(), at: new THREE.Vector3(), facing: new THREE.Vector3(), sides: new THREE.Matrix3().multiplyScalar(0), color: new THREE.Color(0), tint: 0 });

/** All triangles that shine, those that hang together summed up as one. */
function* pieces(geometry: THREE.BufferGeometry, all: boolean): Generator<void, Sum[], undefined> {
  const { position, color, traits } = geometry.attributes;
  const { index } = geometry;
  const count = index ? index.count : position.count;
  const cornerOf = (i: number) => (index ? index.getX(i) : i);

  // Which corner a corner hangs together with, by the place where it is, until one that hangs together with none but itself.
  const joined = new Map<string, string>();
  const root = (key: string): string => {
    let at = key;
    for (let next = joined.get(at)!; next !== at; next = joined.get(at)!) at = next;
    joined.set(key, at);
    return at;
  };
  const shining: { key: string; corner: number; surface: "lamp" | "crystal" }[] = [];
  for (let i = 0; i < count; i += 3) {
    if (i % (3 * STEP) === 0) yield;
    const made = all ? LAMP : madeAt(geometry, cornerOf(i));
    if (made !== LAMP && made !== CRYSTAL) continue;
    if (all && color) {
      const { r, g, b: blue } = tone.fromBufferAttribute(color as THREE.BufferAttribute, cornerOf(i));
      if (Math.max(r, g, blue) < DARK) continue;
    }
    const surface = made === LAMP ? "lamp" : "crystal";
    const keys = [a, b, c].map((corner, k) => surface + near(corner.fromBufferAttribute(position, cornerOf(i + k))));
    for (const key of keys) if (!joined.has(key)) joined.set(key, key);
    for (const key of keys) joined.set(root(key), root(keys[0]));
    shining.push({ key: keys[0], corner: i, surface });
  }

  const sums = new Map<string, Sum>();
  for (const { key, corner, surface } of shining) {
    const own = root(key);
    let sum = sums.get(own);
    if (!sum) sums.set(own, (sum = newSum(surface)));
    const first = cornerOf(corner);
    a.fromBufferAttribute(position, first);
    b.fromBufferAttribute(position, cornerOf(corner + 1));
    c.fromBufferAttribute(position, cornerOf(corner + 2));
    for (const point of [a, b, c]) sum.box.expandByPoint(point);
    middle.copy(a).add(b).add(c).divideScalar(3);
    across.crossVectors(b.sub(a), c.sub(a)).multiplyScalar(0.5);
    const area = across.length();
    if (area === 0) continue;
    sum.area += area;
    add(sum.sides, pair.set(across.x * across.x, across.x * across.y, across.x * across.z, across.y * across.x, across.y * across.y, across.y * across.z, across.z * across.x, across.z * across.y, across.z * across.z), 1 / area);
    sum.at.addScaledVector(middle, area);
    sum.facing.add(across);
    if (color) sum.color.add(tone.fromBufferAttribute(color as THREE.BufferAttribute, first).multiplyScalar(area));
    if (traits) sum.tint += traits.getX(first) * area;
  }
  return [...sums.values()].filter(({ area }) => area > 0);
}

function add(sum: THREE.Matrix3, other: THREE.Matrix3, share = 1): void {
  other.elements.forEach((value, i) => (sum.elements[i] += value * share));
}

/** The way most of the triangles look, or away from it, and how many of them do: a third of a globe, and nearly all of a thin pane. */
function axisOf({ sides, area }: Sum): { axis: THREE.Vector3; share: number } {
  const axis = new THREE.Vector3(0.51, 0.62, 0.6);
  // Turned a few times by what they have in common, any way comes to lie along the strongest.
  let share = 0;
  for (let n = 0; n < 12; n++) {
    axis.applyMatrix3(sides);
    share = axis.length() / area;
    axis.normalize();
  }
  return { axis, share };
}

/** The light that a sum of triangles makes. Of a globe one sees a quarter of all it has at a time, of a pane with a back half, and of one without all. */
function spotOf(sum: Sum): LampSpot {
  const { surface, area, at, facing, color, tint } = sum;
  const flat = facing.clone().divideScalar(area);
  let seen = flat.length();
  let bothSides = false;
  if (seen < 0.5) {
    const { axis, share } = axisOf(sum);
    const pane = THREE.MathUtils.smoothstep(share, 0.55, 0.85);
    if (pane > seen) {
      flat.copy(axis).multiplyScalar(pane);
      bothSides = true;
    }
    seen = Math.max(seen, 0.25 + 0.25 * pane);
  }
  return { surface, at: at.clone().divideScalar(area), size: Math.sqrt((area * seen) / Math.PI), facing: flat, bothSides, color: color.clone().multiplyScalar(1 / area), tint: tint / area };
}

/** How far it reaches from its middle, for how large it is. */
const longness = (sum: Sum): number => sum.box.getSize(across).length() / 2 / spotOf(sum).size;

/** Two of them as one light if they are parts of one: close together for how large they are, and not looking to different sides. Of a long row of bulbs only a few are, as the next is too far from the middle of those. */
function together(one: Sum, other: Sum): Sum | null {
  if (one.surface !== other.surface) return null;
  const [p, q] = [spotOf(one), spotOf(other)];
  if (p.at.distanceTo(q.at) > 1.3 * (p.size + q.size) + 0.1) return null;
  const [flat, too, alike] = [p.facing.length(), q.facing.length(), p.facing.dot(q.facing)];
  if (flat >= 0.5 && too >= 0.5 && (p.bothSides || q.bothSides ? Math.abs(alike) : alike) <= 0.5 * flat * too) return null;
  const both = newSum(one.surface);
  for (const part of [one, other]) {
    both.area += part.area;
    both.box.union(part.box);
    both.at.add(part.at);
    both.facing.add(part.facing);
    add(both.sides, part.sides);
    both.color.add(part.color);
    both.tint += part.tint;
  }
  return both;
}

/** The lights of a model if they have been looked for already, and of one that has none for sure. `all` is for one that shines as a whole. */
export const knownLamps = (geometry: THREE.BufferGeometry, all = false): readonly LampSpot[] | undefined => (all ? inAll.get(geometry) : geometry.attributes.made ? byMarks.get(geometry) : NONE);

/** Looks for every light of a model, a step at a time: a whole village is one model. After that they are known. */
export function* findLamps(geometry: THREE.BufferGeometry, all = false): Generator<void, readonly LampSpot[], undefined> {
  const before = knownLamps(geometry, all);
  if (before) return before;
  const sums = yield* pieces(geometry, all);
  let looks = 0;
  for (let i = 0; i < sums.length; i++) {
    for (let j = i + 1; j < sums.length; j++) {
      if (++looks % STEP === 0) yield;
      const both = together(sums[i], sums[j]);
      if (!both) continue;
      sums[i] = both;
      sums.splice(j, 1);
      // It is larger now and may reach one that was too far off before.
      j = i;
    }
  }
  const spots = sums.filter((sum) => sum.surface === "crystal" || longness(sum) < LONGEST).map(spotOf);
  (all ? inAll : byMarks).set(geometry, spots);
  return spots;
}

/** Every light of a model, all at once. */
export const lampSpots = (geometry: THREE.BufferGeometry, all = false): readonly LampSpot[] => finish(findLamps(geometry, all));
