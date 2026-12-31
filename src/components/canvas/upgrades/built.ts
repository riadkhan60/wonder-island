/**
 * What is built of a model, read for laying pictures on it: its facets, and
 * which of them make up one piece. A piece is a board, a wall, a roof: facets
 * that touch, of one material, painted as one part.
 */
import type * as THREE from "three";
import type { Vec3 } from "../lib/geometry";

export interface Built {
  /** Where each corner is and which way it looks, three numbers each, in metres as the model is drawn. */
  readonly places: Float32Array;
  readonly ways: Float32Array;
  /** The three corners of each facet. */
  readonly corners: Int32Array;
  /** Which way each facet looks, and how large it is. */
  readonly facing: Float32Array;
  readonly areas: Float32Array;
  /** How a facet is to be laid: see below. */
  readonly kinds: Uint8Array;
  /** The number of the spot each corner is at: corners of one part at the same place are at one spot. */
  readonly spot: Int32Array;
  readonly spots: number;
  /** The facets piece by piece, and where each piece begins; the last number is where the last one ends. */
  readonly order: Int32Array;
  readonly starts: Int32Array;
}

/** A facet that is lit as flat as it is. */
export const FLAT = 0;
/** One lit as if it were round, that shares its corners with nobody: the soft edge of a box, for one. */
export const LOOSE = 1;
/** One that shares its corners with others of which some are round: all of these can only be laid together. */
export const BOUND = 2;

/** After so many corners or facets the rest may wait for another turn. */
const BIT = 1000;
/** Places nearer to each other than this many to a metre are one; and a shift, so that no even number lies just where one ends and the next begins. */
const FINE = 1000;
const SHIFT = 0.2347;
/** How well the corners of a facet have to look the same way as itself for it to be flat: within a degree. */
const EVEN = 0.99985;

/** The numbers from nought, each at its own place: nothing is joined with anything yet. */
function apart(count: number): Int32Array {
  const all = new Int32Array(count);
  for (let i = 0; i < count; i++) all[i] = i;
  return all;
}

/** Follows each number to the one that stands for all that were joined with it. */
function rootOf(joined: Int32Array, i: number): number {
  while (joined[i] !== i) i = joined[i] = joined[joined[i]];
  return i;
}

/**
 * The reading itself. It is done once for a model and never again, by a
 * browser that has not warmed to it: so its loops keep to plain numbers, and
 * make nothing that has to be cleared away.
 */
class Reading {
  readonly places: Float32Array;
  readonly ways: Float32Array;
  readonly spot: Int32Array;
  spots = 0;
  /** Corners at one place are found by their numbers in a table of twice as many rooms as there can be spots. */
  private readonly table: Int32Array;
  private readonly first: Int32Array;
  private readonly near: Int32Array;

  readonly corners: Int32Array;
  readonly facing: Float32Array;
  readonly areas: Float32Array;
  readonly kinds: Uint8Array;
  facets = 0;
  /** Which spots hang together, and which corners do. */
  private pieces: Int32Array = new Int32Array(0);
  private skins: Int32Array = new Int32Array(0);
  /** How many facets a corner is part of, and whether what hangs together with it is round anywhere. */
  private readonly used: Uint8Array;
  private readonly round: Uint8Array;

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    private readonly scale: Readonly<Vec3>,
    private readonly picks: (mark: number) => boolean,
    readonly total: number,
    readonly count: number,
  ) {
    let rooms = 1024;
    while (rooms < total * 2) rooms *= 2;
    this.places = new Float32Array(total * 3);
    this.ways = new Float32Array(total * 3);
    this.spot = new Int32Array(total).fill(-1);
    this.table = new Int32Array(rooms).fill(-1);
    this.first = new Int32Array(total);
    this.near = new Int32Array(total * 3);
    this.corners = new Int32Array(count * 3);
    this.facing = new Float32Array(count * 3);
    this.areas = new Float32Array(count);
    this.kinds = new Uint8Array(count);
    this.used = new Uint8Array(total);
    this.round = new Uint8Array(total);
  }

  /** Reads corners, and finds which are at one spot. */
  readCorners(from: number, to: number): void {
    const { places, ways, spot, table, first, near, scale, picks } = this;
    const { position, normal, made } = this.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const last = table.length - 1;
    for (let i = from; i < to; i++) {
      const mark = made.getX(i);
      if (!picks(mark)) continue;
      const at = i * 3;
      const x = position.getX(i) * scale[0];
      const y = position.getY(i) * scale[1];
      const z = position.getZ(i) * scale[2];
      places[at] = x;
      places[at + 1] = y;
      places[at + 2] = z;
      const nx = normal.getX(i) / scale[0];
      const ny = normal.getY(i) / scale[1];
      const nz = normal.getZ(i) / scale[2];
      const by = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      ways[at] = nx * by;
      ways[at + 1] = ny * by;
      ways[at + 2] = nz * by;
      const a = Math.round(x * FINE + SHIFT);
      const b = Math.round(y * FINE + SHIFT);
      const c = Math.round(z * FINE + SHIFT);
      near[at] = a;
      near[at + 1] = b;
      near[at + 2] = c;
      let sum = Math.imul(mark ^ a, 0x5bd1e995);
      sum = Math.imul(sum ^ (sum >>> 15) ^ b, 0x5bd1e995);
      sum = Math.imul(sum ^ (sum >>> 15) ^ c, 0x5bd1e995);
      let room = (sum ^ (sum >>> 15)) & last;
      for (; table[room] >= 0; room = (room + 1) & last) {
        const other = first[table[room]];
        if (near[other * 3] === a && near[other * 3 + 1] === b && near[other * 3 + 2] === c && made.getX(other) === mark) break;
      }
      if (table[room] < 0) {
        first[this.spots] = i;
        table[room] = this.spots++;
      }
      spot[i] = table[room];
    }
  }

  startFacets(): void {
    this.pieces = apart(this.spots);
    this.skins = apart(this.total);
  }

  /** Reads facets, and joins what they join. */
  readFacets(from: number, to: number): void {
    const { places, ways, spot, corners, facing, areas, kinds, used, pieces, skins } = this;
    const { index } = this.geometry;
    for (let t = from; t < to; t++) {
      const a = index ? index.getX(t * 3) : t * 3;
      const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      if (spot[a] < 0 || spot[b] < 0 || spot[c] < 0) continue;
      const x1 = places[b * 3] - places[a * 3];
      const y1 = places[b * 3 + 1] - places[a * 3 + 1];
      const z1 = places[b * 3 + 2] - places[a * 3 + 2];
      const x2 = places[c * 3] - places[a * 3];
      const y2 = places[c * 3 + 1] - places[a * 3 + 1];
      const z2 = places[c * 3 + 2] - places[a * 3 + 2];
      const nx = y1 * z2 - z1 * y2;
      const ny = z1 * x2 - x1 * z2;
      const nz = x1 * y2 - y1 * x2;
      const long = Math.sqrt(nx * nx + ny * ny + nz * nz);
      // One squeezed into a line is not seen.
      if (long < 1e-9) continue;
      const x = nx / long;
      const y = ny / long;
      const z = nz / long;
      const f = this.facets++;
      corners[f * 3] = a;
      corners[f * 3 + 1] = b;
      corners[f * 3 + 2] = c;
      facing[f * 3] = x;
      facing[f * 3 + 1] = y;
      facing[f * 3 + 2] = z;
      areas[f] = long / 2;
      let even = true;
      for (let k = 0; k < 3; k++) {
        const corner = corners[f * 3 + k];
        even &&= Math.abs(ways[corner * 3] * x + ways[corner * 3 + 1] * y + ways[corner * 3 + 2] * z) > EVEN;
        if (used[corner] < 2) used[corner]++;
      }
      kinds[f] = even ? FLAT : LOOSE;
      pieces[rootOf(pieces, spot[b])] = rootOf(pieces, spot[a]);
      pieces[rootOf(pieces, spot[c])] = rootOf(pieces, spot[a]);
      if (!index) continue;
      skins[rootOf(skins, b)] = rootOf(skins, a);
      skins[rootOf(skins, c)] = rootOf(skins, a);
    }
  }

  /** Has all that shares a corner with something round be laid with it. */
  bind(): void {
    const { corners, kinds, used, skins, round, facets } = this;
    if (!this.geometry.index) return;
    for (let f = 0; f < facets; f++) if (kinds[f] !== FLAT) round[rootOf(skins, corners[f * 3])] = 1;
    for (let f = 0; f < facets; f++) {
      if (!round[rootOf(skins, corners[f * 3])]) continue;
      const alone = used[corners[f * 3]] < 2 && used[corners[f * 3 + 1]] < 2 && used[corners[f * 3 + 2]] < 2;
      kinds[f] = alone ? LOOSE : BOUND;
    }
  }

  /** The facets in the order of their pieces. */
  sorted(): Pick<Built, "order" | "starts"> {
    const { corners, spot, pieces, facets, spots } = this;
    const many = new Int32Array(spots);
    for (let f = 0; f < facets; f++) many[rootOf(pieces, spot[corners[f * 3]])]++;
    let all = 0;
    for (let i = 0; i < spots; i++) if (many[i]) all++;
    const starts = new Int32Array(all + 1);
    let from = 0;
    let piece = 0;
    for (let i = 0; i < spots; i++) {
      if (!many[i]) continue;
      starts[piece++] = from;
      from += many[i];
      many[i] = starts[piece - 1];
    }
    starts[piece] = from;
    const order = new Int32Array(facets);
    for (let f = 0; f < facets; f++) order[many[rootOf(pieces, spot[corners[f * 3]])]++] = f;
    return { order, starts };
  }
}

/** Reads a model. `picks` says of a corner's mark whether what bears it is built. */
export function* readBuilt(geometry: THREE.BufferGeometry, scale: Readonly<Vec3>, picks: (mark: number) => boolean): Generator<void, Built> {
  const total = geometry.attributes.position.count;
  const count = Math.floor((geometry.index ? geometry.index.count : total) / 3);
  const reading = new Reading(geometry, scale, picks, total, count);
  yield;
  for (let i = 0; i < total; i += BIT) {
    reading.readCorners(i, Math.min(total, i + BIT));
    yield;
  }
  reading.startFacets();
  for (let i = 0; i < count; i += BIT) {
    reading.readFacets(i, Math.min(count, i + BIT));
    yield;
  }
  reading.bind();
  yield;
  const { places, ways, corners, facing, areas, kinds, spot, spots } = reading;
  return { places, ways, corners, facing, areas, kinds, spot, spots, ...reading.sorted() };
}
