/**
 * Lays a picture on a skin as a box is unfolded: each facet as large as it is
 * and with the strokes along the grain, and where two of them do not meet,
 * that is evened out over all of them. It is for what has no one axis to be
 * rolled round, such as the hull of a boat, which is as thin as a leaf
 * towards its bow.
 */
import type { Vec3 } from "../lib/geometry";
import { crossed, dot, squareTo } from "./axes";
import { BOUND, type Built } from "./built";

/** So many times it is evened out at the most, or until so small a share is left of what did not meet, or next to nothing at all. */
const [ROUNDS, LEFT, NOTHING] = [60, 1e-8, 1e-12];
/** After so many facets the rest may wait for another turn. */
const BIT = 2000;

/** `walk` tells the facets, each by one of its corners times three; `on` holds two numbers for every corner, where on the picture it is, in metres, to begin with and in the end. */
export function* unfold({ corners, places, facing, areas, kinds, spot }: Built, walk: Int32Array, grain: Readonly<Vec3>, on: Float32Array): Generator<void, void> {
  const many = walk.length;
  /** What moves as one: a corner that facets share, or all the corners at one spot where they share none. */
  const numbers = new Int32Array(many * 3);
  const found = new Map<number, number>();
  const at: number[] = [];
  /** How far across and along from the middle of its facet each corner should be. */
  const wanted = new Float32Array(many * 6);
  const sizes = new Float32Array(many);
  for (let i = 0; i < many; i++) {
    const f = Math.floor(walk[i] / 3);
    sizes[i] = areas[f];
    const face: Vec3 = [facing[f * 3], facing[f * 3 + 1], facing[f * 3 + 2]];
    const along = squareTo(face, grain, [0, 1, 0], [1, 0, 0]);
    const across = crossed(along, face);
    let [middle, upper] = [0, 0];
    for (let k = i * 3; k < i * 3 + 3; k++) {
      const corner = corners[f * 3 + (k % 3)];
      const key = kinds[f] === BOUND ? corner : -1 - spot[corner];
      let number = found.get(key);
      if (number === undefined) {
        found.set(key, (number = found.size));
        at.push(on[corner * 2], on[corner * 2 + 1]);
      }
      numbers[k] = number;
      const place: Vec3 = [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]];
      wanted[k * 2] = dot(place, across);
      wanted[k * 2 + 1] = dot(place, along);
      middle += wanted[k * 2] / 3;
      upper += wanted[k * 2 + 1] / 3;
    }
    for (let k = i * 3; k < i * 3 + 3; k++) {
      wanted[k * 2] -= middle;
      wanted[k * 2 + 1] -= upper;
    }
  }
  yield;
  const spots = Float64Array.from(at);
  yield* settle(spots, numbers, wanted, sizes);
  for (let k = 0; k < numbers.length; k++) {
    const corner = corners[Math.floor(walk[Math.floor(k / 3)] / 3) * 3 + (k % 3)];
    on[corner * 2] = spots[numbers[k] * 2];
    on[corner * 2 + 1] = spots[numbers[k] * 2 + 1];
  }
}

/**
 * Moves the spots to where the least is left of all that does not meet, each
 * facet having as much to say as it is large. To put every spot where its
 * facets would have it, again and again, would come to the same in the end;
 * but that takes hundreds of rounds, and to go straight downhill and never
 * the same way twice (by conjugate gradients) a few dozen.
 */
function* settle(spots: Float64Array, numbers: Int32Array, wanted: Float32Array, sizes: Float32Array): Generator<void, void> {
  const many = sizes.length;
  const size = spots.length;
  /** How far each spot is from where its facets would have it, times all that they weigh: beside each other as they are, or, with `apart` at nought, all at one place. */
  const pull = (from: Float64Array, apart: number, into: Float64Array) => {
    into.fill(0);
    for (let i = 0; i < many; i++) {
      const a = numbers[i * 3] * 2;
      const b = numbers[i * 3 + 1] * 2;
      const c = numbers[i * 3 + 2] * 2;
      const u = (from[a] + from[b] + from[c]) / 3;
      const v = (from[a + 1] + from[b + 1] + from[c + 1]) / 3;
      for (let k = i * 3; k < i * 3 + 3; k++) {
        const n = numbers[k] * 2;
        into[n] += sizes[i] * (u + apart * wanted[k * 2] - from[n]);
        into[n + 1] += sizes[i] * (v + apart * wanted[k * 2 + 1] - from[n + 1]);
      }
    }
  };
  const weights = new Float64Array(size);
  for (let k = 0; k < numbers.length; k++) {
    weights[numbers[k] * 2] += sizes[Math.floor(k / 3)];
    weights[numbers[k] * 2 + 1] += sizes[Math.floor(k / 3)];
  }
  const left = new Float64Array(size);
  pull(spots, 1, left);
  const step = new Float64Array(size);
  const pulled = new Float64Array(size);
  let since = 0;
  let before = 0;
  let first = 0;
  for (let round = 0; round < ROUNDS; round++) {
    let now = 0;
    for (let n = 0; n < size; n++) now += (left[n] * left[n]) / weights[n];
    if (round === 0) first = now;
    if (now <= LEFT * first || now < NOTHING) return;
    for (let n = 0; n < size; n++) step[n] = left[n] / weights[n] + (round ? now / before : 0) * step[n];
    before = now;
    pull(step, 0, pulled);
    let along = 0;
    for (let n = 0; n < size; n++) along -= step[n] * pulled[n];
    for (let n = 0; n < size; n++) {
      spots[n] += (now / along) * step[n];
      left[n] += (now / along) * pulled[n];
    }
    since += many;
    if (since < BIT) continue;
    since = 0;
    yield;
  }
}
