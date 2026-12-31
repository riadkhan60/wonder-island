/** The corners of the triangles of a model, three for each: which of them lie in the same place, how the light falls on those, and one in place of many. */
import * as THREE from "three";

/** For each corner its place, the way it faces, and its colour, with how much the sun lights it. */
export interface Corners {
  places: Float32Array;
  facing: Float32Array;
  paint: Float32Array;
}

/** Corners closer than so many metres are one, and so are those that face or are painted alike to one part in so many. */
const ONE = 0.002;
const [TURNS, TONES] = [24, 64];
/** Faces that meet are lit as one round face where they bend by less than this (its cosine): more of them can then be left out without its being seen. */
const BEND = Math.cos(1.1);

/** Gives rows of `wide` whole numbers a number each, the same to those that are alike, and says which row was the first with each of them. */
export function numbered(rows: Int32Array, wide: number): { numbers: Uint32Array; firsts: Uint32Array } {
  const count = rows.length / wide;
  let slots = 4;
  while (slots < count * 2) slots *= 2;
  const taken = new Int32Array(slots).fill(-1);
  const [numbers, firsts] = [new Uint32Array(count), new Uint32Array(count)];
  let kinds = 0;
  for (let row = 0; row < count; row++) {
    let hash = 0x811c9dc5;
    for (let k = 0; k < wide; k++) hash = Math.imul(hash ^ rows[row * wide + k], 0x01000193);
    let slot = (hash ^ (hash >>> 15)) & (slots - 1);
    for (;;) {
      const kind = taken[slot];
      if (kind < 0) {
        taken[slot] = kinds;
        firsts[kinds] = row;
        numbers[row] = kinds++;
        break;
      }
      let k = 0;
      while (k < wide && rows[firsts[kind] * wide + k] === rows[row * wide + k]) k++;
      if (k === wide) {
        numbers[row] = kind;
        break;
      }
      slot = (slot + 1) & (slots - 1);
    }
  }
  return { numbers, firsts: firsts.subarray(0, kinds) };
}

/** Gives each corner the direction that all those in its place have on the average, if they face about the same way as it does. */
export function smoothed(places: Float32Array, facing: Float32Array): void {
  const count = places.length / 3;
  const rows = new Int32Array(places.length);
  for (let i = 0; i < places.length; i++) rows[i] = Math.round(places[i] / ONE);
  const { numbers, firsts } = numbered(rows, 3);
  // Each corner knows the next one in its place.
  const last = new Int32Array(firsts.length).fill(-1);
  const next = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    next[i] = last[numbers[i]];
    last[numbers[i]] = i;
  }
  const flat = Float32Array.from(facing);
  for (let i = 0; i < count; i++) {
    const [a, b, c] = [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]];
    let [x, y, z] = [0, 0, 0];
    for (let j = last[numbers[i]]; j >= 0; j = next[j]) {
      if (a * flat[j * 3] + b * flat[j * 3 + 1] + c * flat[j * 3 + 2] < BEND) continue;
      x += flat[j * 3];
      y += flat[j * 3 + 1];
      z += flat[j * 3 + 2];
    }
    const long = Math.hypot(x, y, z) || 1;
    facing[i * 3] = x / long;
    facing[i * 3 + 1] = y / long;
    facing[i * 3 + 2] = z / long;
  }
}

/** The model with one corner in place of all those that are alike, as it can be made simpler (see `simplified`). */
export function joined({ places, facing, paint }: Corners): THREE.BufferGeometry {
  const count = places.length / 3;
  const rows = new Int32Array(count * 9);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      rows[i * 9 + k] = Math.round(places[i * 3 + k] / ONE);
      rows[i * 9 + 3 + k] = Math.round(facing[i * 3 + k] * TURNS);
      rows[i * 9 + 6 + k] = Math.round(paint[i * 4 + k] * TONES);
    }
  }
  const { numbers, firsts } = numbered(rows, 9);
  const kept = (values: Float32Array, each: number) => {
    const own = new Float32Array(firsts.length * each);
    for (let i = 0; i < firsts.length; i++) for (let k = 0; k < each; k++) own[i * each + k] = values[firsts[i] * each + k];
    return new THREE.BufferAttribute(own, each);
  };
  const index = new Uint32Array(count);
  let used = 0;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [numbers[i], numbers[i + 1], numbers[i + 2]];
    if (a === b || b === c || c === a) continue;
    index[used++] = a;
    index[used++] = b;
    index[used++] = c;
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute("position", kept(places, 3));
  whole.setAttribute("normal", kept(facing, 3));
  whole.setAttribute("color", kept(paint, 4));
  whole.setIndex(new THREE.BufferAttribute(index.slice(0, used), 1));
  return whole;
}
