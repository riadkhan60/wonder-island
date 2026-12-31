/**
 * Light copies of what stands on an island, for its picture in the water
 * alone: it is small there, faint, and moved about by the ripples, so a tree
 * may do with thirty triangles. A model that reaches far, such as all the
 * houses of a harbour in one, is cut into pieces that can be drawn and left
 * out by themselves.
 */
import * as THREE from "three";
import { simplified } from "../../lib/simplify";
import { joined, smoothed } from "./corners";

/** Models that reach further than so many metres are cut into squares so many metres wide. */
const [LONG, SQUARE] = [20, 14];
/** And whatever has more triangles than this then is cut in half across the way it is longest, until it has not: no step may take long. */
const MOST = 1600;
/** The surface of a copy may lie so far from that of the model, as a share of how large it is, and at least and at most so many metres. */
const OFF = { share: 0.085, least: 0.03, most: 0.45 } as const;
/** And it may be lit as if it were turned by so much (in radians) for the same cost as lying that far off: the ripples leave little of its light and shade. */
const TURN = 1.4;
/** So many triangles are sorted in one step. */
const STEP = 4000;

const size = new THREE.Vector3();
export const offFor = (box: THREE.Box3): number => {
  box.getSize(size);
  return Math.min(OFF.most, Math.max(OFF.least, OFF.share * Math.max(size.x, size.y, size.z)));
};

/** What a model is painted with where its corners say nothing, and whether it shines by itself, as a lamp does, or is lit by the sun. */
export interface Paint {
  color: THREE.Color;
  shines: boolean;
}

type Places = THREE.BufferGeometry["attributes"][string];

const place = new THREE.Vector3();
function boxOf(places: Places, all: Uint32Array): THREE.Box3 {
  const box = new THREE.Box3();
  for (let i = 0; i < all.length; i++) box.expandByPoint(place.fromBufferAttribute(places, all[i]));
  return box;
}

/** Sorts triangles, given by their corners, into squares by where the middle of each is. */
function* squares(places: Places, all: Uint32Array): Generator<void, Uint32Array[]> {
  const sorted = new Map<number, number[]>();
  for (let i = 0; i < all.length; i += 3) {
    const [a, b, c] = [all[i], all[i + 1], all[i + 2]];
    const [x, z] = [places.getX(a) + places.getX(b) + places.getX(c), places.getZ(a) + places.getZ(b) + places.getZ(c)];
    const at = Math.floor(x / 3 / SQUARE) * 1000 + Math.floor(z / 3 / SQUARE);
    const square = sorted.get(at);
    if (square) square.push(a, b, c);
    else sorted.set(at, [a, b, c]);
    if ((i / 3) % STEP === STEP - 1) yield;
  }
  return Array.from(sorted.values(), (corners) => Uint32Array.from(corners));
}

/** Cuts triangles, given by their corners, in two across the way they reach furthest, or not at all where they lie in a heap. */
function halved(places: Places, all: Uint32Array): [Uint32Array, Uint32Array] | null {
  const middle = (i: number, k: number) => places.getComponent(all[i], k) + places.getComponent(all[i + 1], k) + places.getComponent(all[i + 2], k);
  let [along, from, wide] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i < all.length; i += 3) {
      low = Math.min(low, middle(i, k));
      high = Math.max(high, middle(i, k));
    }
    if (high - low > wide) [along, from, wide] = [k, low, high - low];
  }
  const halves: [number[], number[]] = [[], []];
  for (let i = 0; i < all.length; i += 3) halves[middle(i, along) < from + wide / 2 ? 0 : 1].push(all[i], all[i + 1], all[i + 2]);
  return halves[0].length > 0 && halves[1].length > 0 ? [Uint32Array.from(halves[0]), Uint32Array.from(halves[1])] : null;
}

/**
 * The copies of a model, each with the place, the direction and the colour of
 * every corner and nothing else; the fourth part of the colour is 1 for what
 * the sun lights and 0 for what shines. Wait for `simplifierReady` first. The
 * model is left as it was.
 */
export function* lightShapes(model: THREE.BufferGeometry, { color, shines }: Paint): Generator<void, THREE.BufferGeometry[]> {
  const { position, normal, color: painted } = model.attributes;
  const { index } = model;
  const count = index ? index.count : position.count;
  const every = new Uint32Array(count);
  for (let i = 0; i < count; i++) every[i] = index ? index.getX(i) : i;
  if (!model.boundingBox) model.computeBoundingBox();
  const { min, max } = model.boundingBox!;
  const tone = color.toArray();

  const cut = Math.max(max.x - min.x, max.z - min.z) > LONG ? yield* squares(position, every) : [every];
  // The halves of a piece are as rough as the whole of it would be.
  const waiting = cut.map((all) => ({ all, off: offFor(boxOf(position, all)) }));
  const made: THREE.BufferGeometry[] = [];
  while (waiting.length > 0) {
    const { all, off } = waiting.pop()!;
    if (all.length > MOST * 3) {
      const halves = halved(position, all);
      yield;
      if (halves) {
        waiting.push(...halves.map((half) => ({ all: half, off })));
        continue;
      }
    }
    const [places, facing, paint] = [new Float32Array(all.length * 3), new Float32Array(all.length * 3), new Float32Array(all.length * 4)];
    for (let i = 0; i < all.length; i++) {
      for (let k = 0; k < 3; k++) {
        places[i * 3 + k] = position.getComponent(all[i], k);
        facing[i * 3 + k] = normal ? normal.getComponent(all[i], k) : Number(k === 1);
        paint[i * 4 + k] = (painted ? painted.getComponent(all[i], k) : 1) * tone[k];
      }
      paint[i * 4 + 3] = shines ? 0 : 1;
    }
    yield;
    smoothed(places, facing);
    yield;
    const whole = joined({ places, facing, paint });
    yield;
    const light = simplified(whole, off, true, TURN);
    if (light.index!.count > 0) made.push(light);
    yield;
  }
  return made;
}
