/**
 * Where the leaves of a tree grow. Points are scattered over the crown of a
 * model once, by a chance of its own, in an order of which every beginning is
 * spread evenly over all of it: so a tree far off can be drawn with the first
 * few of them, and one close by with all.
 */
import * as THREE from "three";
import { fbm2D } from "@/game/core/noise";
import { createRng } from "@/game/core/rng";
import { madeAt } from "../lib/geometry";
import { SURFACES, type Surface } from "../lib/surfaces";
import { NEEDLES } from "./leafPicture";
import { PointsNearBy } from "./nearBy";

/**
 * A card is told by so many numbers: where it stands and how long its sides
 * are; the way the crown faces there and the way it is lit, folded into two
 * numbers each; its colour and its tone; how far it takes the colour of its
 * tree, how far it sways, how it is turned, and which cluster it shows, with
 * how far on it is in the list behind the point.
 */
export const CARD_NUMBERS = 16;
/** Cards are drawn so many at a time. */
export const RUN = 16;

/** A part of a tree that comes and goes as one: its middle, how far its cards stand from that, and which they are. */
export interface Part {
  x: number;
  y: number;
  z: number;
  radius: number;
  first: number;
  count: number;
}

export interface Leaves {
  cards: Float32Array;
  parts: readonly Part[];
}

/** A crown with less to it than this, in square metres, is no tree. */
const LEAST = 0.9;
/** Leaves cover a crown so many times over; a hedge has less need of them, as its clean faces are what makes it one. */
const COVER = { round: 1.5, clipped: 0.55 } as const;
/** How far cards stand out of the crown at the most, in metres. */
const OUT = { round: 0.07, needle: 0.03, clipped: 0.03 } as const;
/** Cards keep so far away from fruit and snow, as a share of their size: a leaf may reach over the edge of it, and no more. Closer by they are smaller, down to this share of what they would be, and then there are none. */
const CLEAR = 0.46;
const SMALLEST = 0.35;
/** Half of how far the points on fruit and snow are apart, as a share of how clear of them cards keep. */
const GAP = 0.12;
/** A triangle that reaches no farther than this from its middle, in metres, may lie partly inside a crown; a larger one is a wall behind it. */
const SMALL = 0.8;
/** The part of a card with three even sides that is leaves, as a share of the square of a side. */
const FILLED = 0.433 * 0.55;
/** A crown longer than this, in metres, is dealt out to parts of about that length. */
const PART = { round: 8, clipped: 5 } as const;
/** How far a crown is lit as one round shape, and not each of its lumps by itself. */
const WHOLE = 0.45;

const number = (surface: Surface) => SURFACES.indexOf(surface);
const NEEDLE = number("needle");
const GROWN: ReadonlySet<number> = new Set([number("crown"), NEEDLE]);
/** What comes out of a crown with the leaves close about it. */
const STEMS: ReadonlySet<number> = new Set([number("wood"), number("bark")]);

/** So many triangles are looked at, places tried, lumps asked about fruit and snow, or cards made before the next turn may begin. */
const TURN = { faces: 250, places: 12, lumps: 3000, cards: 48 } as const;

/** A way of length one folded into two numbers, as if the skin of an eight-sided dice were laid out flat. */
export function folded(x: number, y: number, z: number): [number, number] {
  const all = Math.abs(x) + Math.abs(y) + Math.abs(z);
  const [u, v] = [x / all, y / all];
  if (z >= 0) return [u, v];
  return [(1 - Math.abs(v)) * (u >= 0 ? 1 : -1), (1 - Math.abs(u)) * (v >= 0 ? 1 : -1)];
}

/** The way that was folded. */
export function unfolded(u: number, v: number): [number, number, number] {
  const z = 1 - Math.abs(u) - Math.abs(v);
  const [x, y] = z >= 0 ? [u, v] : [(1 - Math.abs(v)) * (u >= 0 ? 1 : -1), (1 - Math.abs(u)) * (v >= 0 ? 1 : -1)];
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

/** One triangle: its corners in the model, how large it is and which way it faces. */
interface Face {
  corners: readonly [number, number, number];
  points: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  area: number;
  way: THREE.Vector3;
}

/** A piece of a crown that hangs together. */
interface Lump {
  faces: Face[];
  area: number;
  box: THREE.Box3;
}

/** Lumps that touch: one tree, or one hedge. */
interface Crown extends Lump {
  lumps: Lump[];
  clipped: boolean;
}

/** Which corners of a model the eye sees, from the first to the one behind the last. It may hold a simpler shape of itself as well, which is left out but for its shadow. */
function seenOf({ index, attributes, drawRange: { start, count } }: THREE.BufferGeometry): [first: number, end: number] {
  return [start, Math.min(start + count, index ? index.count : attributes.position.count)];
}

const low = new THREE.Vector3();
const high = new THREE.Vector3();

/** The triangles of a model that the eye sees and that are made of what is `wanted`; with `near`, only those that reach into it. */
function* facesOf(geometry: THREE.BufferGeometry, wanted: (surface: number) => boolean, near?: THREE.Box3): Generator<void, Face[]> {
  const { index } = geometry;
  const { position } = geometry.attributes;
  const [first, end] = seenOf(geometry);
  const found: Face[] = [];
  for (let at = first, gone = 1; at < end; at += 3, gone++) {
    if (gone % TURN.faces === 0) yield;
    const [a, b, c] = index ? [index.getX(at), index.getX(at + 1), index.getX(at + 2)] : [at, at + 1, at + 2];
    if (!wanted(madeAt(geometry, a))) continue;
    if (near) {
      low.fromBufferAttribute(position, a);
      high.copy(low);
      for (const corner of [b, c]) {
        const [x, y, z] = [position.getX(corner), position.getY(corner), position.getZ(corner)];
        low.set(Math.min(low.x, x), Math.min(low.y, y), Math.min(low.z, z));
        high.set(Math.max(high.x, x), Math.max(high.y, y), Math.max(high.z, z));
      }
      if (low.x > near.max.x || low.y > near.max.y || low.z > near.max.z || high.x < near.min.x || high.y < near.min.y || high.z < near.min.z) continue;
    }
    const points = [a, b, c].map((corner) => new THREE.Vector3().fromBufferAttribute(position, corner)) as unknown as Face["points"];
    const way = new THREE.Vector3().subVectors(points[1], points[0]).cross(new THREE.Vector3().subVectors(points[2], points[0]));
    const area = way.length() / 2;
    if (area > 1e-8) found.push({ corners: [a, b, c], points, area, way: way.divideScalar(area * 2) });
  }
  return found;
}

/** Puts together whatever is joined: `join` says of which two that is so, by their numbers. */
function* together<T>(things: readonly T[], join: (unite: (a: number, b: number) => void) => Generator<void, void>): Generator<void, T[][]> {
  const leader = things.map((_, i) => i);
  const lead = (i: number): number => {
    while (leader[i] !== i) i = leader[i] = leader[leader[i]];
    return i;
  };
  yield* join((a, b) => {
    leader[lead(a)] = lead(b);
  });
  const groups = new Map<number, T[]>();
  things.forEach((thing, i) => {
    const group = groups.get(lead(i));
    if (group) group.push(thing);
    else groups.set(lead(i), [thing]);
  });
  return [...groups.values()];
}

function* lumpsOf(faces: readonly Face[]): Generator<void, Lump[]> {
  const groups = yield* together(faces, function* (unite) {
    const there = new Map<string, number>();
    for (let i = 0; i < faces.length; i++) {
      for (const { x, y, z } of faces[i].points) {
        const key = `${Math.round(x * 500)} ${Math.round(y * 500)} ${Math.round(z * 500)}`;
        const before = there.get(key);
        if (before === undefined) there.set(key, i);
        else unite(i, before);
      }
      if (i % TURN.faces === TURN.faces - 1) yield;
    }
  });
  yield;
  return groups.map((own) => {
    const box = new THREE.Box3();
    let area = 0;
    for (const face of own) {
      area += face.area;
      for (const point of face.points) box.expandByPoint(point);
    }
    return { faces: own, area, box };
  });
}

/** Whether a lump has a side as flat and as large as only a hedge has. */
function isClipped({ faces, area }: Lump): boolean {
  const upright = faces.filter(({ way }) => Math.abs(way.y) < 0.6).sort((a, b) => b.area - a.area);
  if (upright.length === 0) return false;
  const flat = upright.reduce((sum, face) => sum + (face.way.dot(upright[0].way) > 0.985 ? face.area : 0), 0);
  return flat > area * 0.14;
}

function* crownsOf(lumps: readonly Lump[]): Generator<void, Crown[]> {
  const groups = yield* together(lumps, function* (unite) {
    const wide = lumps.map(({ box }) => box.clone().expandByScalar(0.03));
    for (let a = 0; a < wide.length; a++) {
      for (let b = a + 1; b < wide.length; b++) if (wide[a].intersectsBox(wide[b])) unite(a, b);
      if (a % 20 === 19) yield;
    }
  });
  return groups.map((own) => {
    const box = new THREE.Box3();
    for (const lump of own) box.union(lump.box);
    const area = own.reduce((sum, lump) => sum + lump.area, 0);
    const flat = own.reduce((sum, lump) => sum + (isClipped(lump) ? lump.area : 0), 0);
    return { lumps: own, faces: own.flatMap(({ faces }) => faces), area, box, clipped: flat > area * 0.5 };
  });
}

/** Whether a point lies inside a lump, at least so deep under its skin. */
function lies(point: THREE.Vector3, { faces, box }: Lump, deep: number): boolean {
  if (!box.containsPoint(point)) return false;
  return faces.every(({ points, way }) => (point.x - points[0].x) * way.x + (point.y - points[0].y) * way.y + (point.z - points[0].z) * way.z < -deep);
}

/** A round about a triangle: its middle and how far its corners are from that. */
function roundOf({ points: [a, b, c] }: Face): THREE.Sphere {
  const middle = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3);
  return new THREE.Sphere(middle, Math.max(middle.distanceTo(a), middle.distanceTo(b), middle.distanceTo(c)));
}

/** A place where a card may stand. */
interface Place {
  at: THREE.Vector3;
  way: THREE.Vector3;
  corners: Face["corners"];
  shares: readonly [number, number, number];
  room: number;
}

/** What keeps cards away: points close together on small things, as far as they look out of the crown, and large walls whole. */
interface InTheWay {
  points: PointsNearBy;
  walls: { face: Face; round: THREE.Sphere }[];
}

function* inTheWayOf(crown: Crown, other: readonly Face[], apart: number, reach: number): Generator<void, InTheWay> {
  const points = new PointsNearBy(reach);
  const walls: InTheWay["walls"] = [];
  let asked = 0;
  for (const face of other) {
    const round = roundOf(face);
    asked++;
    if (round.radius > SMALL) walls.push({ face, round });
    else {
      const about = crown.lumps.filter(({ box }) => box.intersectsSphere(round));
      const steps = Math.max(1, Math.ceil((round.radius * 1.8) / apart));
      asked += crown.lumps.length + ((steps + 1) * (steps + 2) * about.length) / 2;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const point = new THREE.Vector3();
          face.points.forEach((corner, k) => point.addScaledVector(corner, [steps - u - v, u, v][k] / steps));
          // What lies inside a crown is not to be seen, and keeps nothing away.
          if (!about.some((lump) => lies(point, lump, 0))) points.add(point);
        }
      }
    }
    if (asked >= TURN.lumps) {
      asked = 0;
      yield;
    }
  }
  return { points, walls };
}

/** Places all over a crown by chance, `many` of them if none were hidden: none inside another lump, and none too close to what is to be seen on it. */
function* scatter(crown: Crown, other: readonly Face[], many: number, clear: number, normal: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, rng: () => number): Generator<void, Place[]> {
  const { points, walls } = yield* inTheWayOf(crown, other, 2 * GAP * clear, clear + GAP * clear);
  const triangle = new THREE.Triangle();
  const nearest = new THREE.Vector3();
  /** How large a card may be here, as a share of what it would be with nothing about. */
  const roomAt = (place: THREE.Vector3) => {
    // What lies between two of the points may be nearer than both.
    let near = Math.max(0, Math.sqrt(points.nearest(place)) - GAP * clear) ** 2;
    for (const { face, round } of walls) {
      if (place.distanceToSquared(round.center) > (round.radius + clear) ** 2) continue;
      [triangle.a, triangle.b, triangle.c] = face.points;
      near = Math.min(near, triangle.closestPointToPoint(place, nearest).distanceToSquared(place));
    }
    return Math.sqrt(near) / clear;
  };
  const homes = crown.lumps.flatMap((lump) => {
    const beside = crown.lumps.filter((next) => next !== lump && next.box.intersectsBox(lump.box));
    return lump.faces.map((face) => ({ face, beside }));
  });
  const places: Place[] = [];
  let home = 0;
  let passed = homes[0].face.area;
  for (let i = 0; i < many; i++) {
    const wanted = ((i + rng()) / many) * crown.area;
    while (passed < wanted && home < homes.length - 1) passed += homes[++home].face.area;
    const { face, beside } = homes[home];
    let [u, v] = [rng(), rng()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const shares = [1 - u - v, u, v] as const;
    const at = new THREE.Vector3();
    const way = new THREE.Vector3();
    face.points.forEach((point, k) => at.addScaledVector(point, shares[k]));
    face.corners.forEach((corner, k) => way.addScaledVector(nearest.fromBufferAttribute(normal, corner), shares[k]));
    way.normalize();
    if (beside.some((lump) => lies(at, lump, 0.015))) continue;
    const room = roomAt(at);
    if (room >= SMALLEST) places.push({ at, way, corners: face.corners, shares, room });
    if (i % TURN.places === 0) yield;
  }
  return places;
}

/** Takes `many` of the places, always the one farthest from all taken before. */
function* spread(places: readonly Place[], many: number): Generator<void, Place[]> {
  const far = new Float32Array(places.length).fill(Infinity);
  const taken: Place[] = [];
  let next = 0;
  while (taken.length < many) {
    const { at } = places[next];
    taken.push(places[next]);
    let most = -1;
    for (let i = 0; i < places.length; i++) {
      const { x, y, z } = places[i].at;
      const apart = (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2;
      if (apart < far[i]) far[i] = apart;
      if (far[i] > most) [most, next] = [far[i], i];
    }
    if (taken.length % TURN.places === 0) yield;
  }
  return taken;
}

/** The places of a long crown dealt out to parts of it, none of them longer than `most`. */
function dealtOut(places: readonly Place[], { min, max }: THREE.Box3, most: number): Place[][] {
  const [wide, deep] = [max.x - min.x, max.z - min.z].map((long) => Math.max(1, Math.ceil(long / most)));
  const parts: Place[][] = Array.from({ length: wide * deep }, () => []);
  const part = (at: number, from: number, to: number, many: number) => Math.min(many - 1, Math.max(0, Math.floor(((at - from) / (to - from)) * many)));
  for (const place of places) {
    const column = part(place.at.x, min.x, max.x, wide);
    const row = part(place.at.z, min.z, max.z, deep);
    parts[row * wide + column].push(place);
  }
  return parts.filter((part) => part.length > 0);
}

/** The leaves of a model, or none if there is no crown to speak of on it. Work for `lib/background.ts`. */
export function* leavesOf(geometry: THREE.BufferGeometry): Generator<void, Leaves | null> {
  const { normal, color, traits, made } = geometry.attributes;
  if (!made || !color || !normal) return null;
  const faces = yield* facesOf(geometry, (surface) => GROWN.has(surface));
  if (faces.reduce((sum, { area }) => sum + area, 0) < LEAST) return null;
  const rng = createRng(4021);
  const cards: number[] = [];
  const parts: Part[] = [];
  for (const crown of yield* crownsOf(yield* lumpsOf(faces))) {
    if (crown.area < LEAST) continue;
    const { clipped, box } = crown;
    const needle = madeAt(geometry, crown.faces[0].corners[0]) === NEEDLE;
    const middle = box.getCenter(new THREE.Vector3());
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    // As a ball with as much skin, but no larger than suits a flat roof of leaves or a low bush.
    const round = Math.min(Math.sqrt(crown.area / (4 * Math.PI)), 1.5 * Math.min(half.x, half.y, half.z));
    const size = clipped ? 0.32 : Math.min(0.8, Math.max(0.34, 0.28 + 0.13 * round));
    const cover = clipped ? COVER.clipped : COVER.round;
    const farOut = clipped ? OUT.clipped : needle ? OUT.needle : OUT.round;
    // So many cards the crown would have if none of it were hidden, and more places than that to choose from.
    const wanted = (cover * crown.area) / (size * size * FILLED);
    const many = Math.max(300, Math.round(2.5 * wanted));
    const clear = size * CLEAR;
    const other = yield* facesOf(geometry, (surface) => !GROWN.has(surface) && !STEMS.has(surface), box.clone().expandByScalar(clear));
    const places = yield* scatter(crown, other, many, clear, normal, rng);
    for (const own of dealtOut(places, box, clipped ? PART.clipped : PART.round)) {
      const taken = yield* spread(own, Math.min(own.length, Math.max(1, Math.round((own.length * wanted) / many))));
      const first = cards.length / CARD_NUMBERS;
      const soft = new THREE.Vector3();
      for (let i = 0; i < taken.length; i++) {
        const { at, way, corners, shares, room } = taken[i];
        const mixed = (attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, part: 0 | 1 | 2) =>
          shares.reduce((sum, share, k) => sum + share * attribute.getComponent(corners[k], part), 0);
        const layer = rng();
        const out = 0.01 + farOut * layer;
        const above = half.y > 0 ? (at.y - middle.y) / half.y : 0;
        const clump = fbm2D(at.x * 1.6 + 9, at.y * 1.6 + at.z * 1.3, 5, 2) - 0.5;
        const tone = (1 + 0.1 * above) * (0.95 + 0.1 * rng()) * (1 + 0.2 * clump) * (0.94 + 0.12 * layer);
        // Towards the tip of a pine, where there is less and less of it, its tufts are smaller.
        const slim = needle ? Math.min(1, 0.4 + Math.hypot(at.x - middle.x, at.z - middle.z) / (1.4 * size)) : 1;
        soft.subVectors(at, middle).divide(half).divide(half).normalize().multiplyScalar(clipped ? 0 : WHOLE).addScaledVector(way, clipped ? 1 : 1 - WHOLE).normalize();
        cards.push(
          ...[at.x + way.x * out, at.y + way.y * out, at.z + way.z * out, size * slim * room * (0.8 + 0.25 * rng())],
          ...folded(way.x, way.y, way.z),
          ...folded(soft.x, soft.y, soft.z),
          ...[mixed(color, 0), mixed(color, 1), mixed(color, 2), tone],
          ...[traits ? mixed(traits, 0) : 0, traits ? mixed(traits, 1) : 0, rng() * Math.PI * 2, (needle ? NEEDLES : Math.floor(rng() * NEEDLES)) + (i + 0.5) / taken.length],
        );
        if (i % TURN.cards === TURN.cards - 1) yield;
      }
      const reach = new THREE.Box3();
      for (let i = first; i < first + taken.length; i++) reach.expandByPoint(soft.fromArray(cards, i * CARD_NUMBERS));
      const { x, y, z } = reach.getCenter(new THREE.Vector3());
      let radius = 0;
      for (let i = first * CARD_NUMBERS; i < cards.length; i += CARD_NUMBERS) radius = Math.max(radius, Math.hypot(cards[i] - x, cards[i + 1] - y, cards[i + 2] - z));
      parts.push({ x, y, z, radius, first, count: taken.length });
      while (cards.length % (RUN * CARD_NUMBERS)) cards.push(0);
      yield;
    }
  }
  return parts.length > 0 ? { cards: Float32Array.from(cards), parts } : null;
}
