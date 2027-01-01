/**
 * The grass near Milo. The island is cut into squares of a few steps, and of
 * each square near him one row of a small picture says what stands in it, tuft
 * by tuft, for the graphics card to read. As he walks on, squares he leaves
 * behind make room for new ones before him, always so far away that no grass
 * is to be seen there yet: nothing ever pops up. Which squares are drawn is
 * found out anew for every picture.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { sendPart } from "../lib/sendPart";
import { chance, newPlace, type Turf } from "./turf";

/** How long and wide a square is, in metres. */
export const SQUARE = 3;
/** It is sown six times over, each time evenly all over it, in so many rows of so many tufts: near Milo all six are drawn, and far away the first alone. */
export const SOWINGS = 6;
export const ROWS = 5;
export const SOWN = ROWS * ROWS;
export const TUFTS = SOWINGS * SOWN;
/** The tufts of a square are drawn a bunch at a time, as many of them as there are to be so far away. */
export const BUNCH = 5;
export const BUNCHES = TUFTS / BUNCH;

/** All of the grass stands up to `full` metres from Milo, and none from `last` on. */
export interface Reach {
  full: number;
  last: number;
}
/** How far that is on Medium and on High. */
export const REACH: Record<1 | 2, Reach> = { 1: { full: 2.5, last: 12 }, 2: { full: 3.5, last: 21 } };
/** The camera may be so many metres from grass, on top of how far that may be from Milo: from further off it would be nothing but a shimmer. */
export const BEHIND = 9;

/** The share of the tufts that stand so far away. */
export function thickness(away: number, { full, last }: Reach): number {
  const near = clamp((last - away) / (last - full), 0, 1);
  return near * near * Math.sqrt(near);
}
/** A tuft grows from nothing to its height while the share goes on by so much from where its turn comes. */
export const GROWS = 0.12;
/** New grass comes up in so many seconds, where it is in sight at all: on landing, say. */
const COMES_UP = 0.9;
/** When there is not room for all of it the share that stands is found in steps so fine, with a little to spare, or it would tremble as squares come into sight and go. */
const FINELY = 1 / 64;
const SPARE = 0.96;
/** It goes to that share by so much of all in a second: slowly when there is room for more again, and quicker when there is not. */
const EASES = { more: 0.4, less: 1.2 } as const;

/** What the numbers in the picture stand for: a tuft is at most so high, and the ground from so low on in steps so fine (metres). */
export const TALLEST = 0.28;
export const LOWEST = -4;
export const FINE = 1 / 250;

/** The order of the places of a sowing, so that the first few of them already lie all over the square. */
const SCATTER = Array.from({ length: SOWN }, (_, i) => (i * 7) % SOWN);
/** Each place is shared by the tufts of all six sowings, one in each sixth of it, two across and three down: they come in one of these orders. */
const TURNS = [[0, 5, 2, 3, 4, 1], [1, 4, 3, 2, 5, 0], [2, 1, 4, 5, 0, 3], [3, 0, 5, 4, 1, 2], [4, 1, 0, 3, 2, 5], [5, 0, 1, 2, 3, 4], [0, 3, 4, 1, 2, 5], [5, 2, 1, 4, 3, 0]];
const [ACROSS, DOWN] = [2, SOWINGS / 2];
/** Which question about a place is which. */
const ASKED = { turn: 1, x: 2, z: 3, turned: 4, light: 5, warm: 6, lean: 7 } as const;

const wrapped = (i: number, wide: number) => ((i % wide) + wide) % wide;
const byte = (share: number) => Math.round(clamp(share, 0, 1) * 255);
const seen = new THREE.Matrix4();

export class Meadow {
  /** What stands where: a square in each row, and a tuft in each dot of it. */
  readonly picture: THREE.DataTexture;
  /** What is drawn, bunch by bunch: the corner of its square, where in the picture it begins, and how far it has come up. */
  readonly sown: THREE.InstancedBufferAttribute;
  /** How many bunches are drawn. */
  count = 0;
  /** The share of the grass that there is room for, as things look just now. */
  thin = 1;

  private readonly wide: number;
  /** The squares round the one Milo is in, from the nearest on. */
  private readonly round: readonly (readonly [x: number, z: number])[];
  private readonly numbers: Uint32Array;
  /** For each row of the picture: the square it is about, when that was sown, how low and how high its ground lies, in how many of its first bunches there is any grass, and which of the sowings before this one it is still from. */
  private readonly squares: Int32Array;
  private readonly born: Float32Array;
  private readonly levels: Float32Array;
  private readonly grassy: Uint8Array;
  private readonly age: Uint32Array;
  /** How far each row is from where grass is thickest, or -1 for one that is out of sight. */
  private readonly away: Float32Array;
  private turf: Turf;
  private season = 1;
  private now = 0;
  /** The square Milo was in when all round him was sown. */
  private done = "";
  private readonly place = newPlace();
  private readonly eye = new THREE.Vector3();
  private readonly feet = new THREE.Vector3();
  private readonly sight = new THREE.Frustum();
  private readonly box = new THREE.Box3();

  /** `most` is how many bunches may be drawn in one picture. */
  constructor(
    turf: Turf,
    readonly reach: Reach,
    readonly most: number,
  ) {
    this.turf = turf;
    // Two squares to spare on each side: one because he may be anywhere in his own, and one for the time it takes to sow the next.
    const wide = Math.ceil(reach.last / SQUARE) * 2 + 4;
    const all = wide * wide;
    this.wide = wide;
    this.round = Array.from({ length: all }, (_, i) => [(i % wide) - wide / 2, Math.floor(i / wide) - wide / 2] as const).sort(([ax, az], [bx, bz]) => Math.hypot(ax, az) - Math.hypot(bx, bz));
    this.numbers = new Uint32Array(all * TUFTS * 4);
    this.picture = new THREE.DataTexture(this.numbers, TUFTS, all, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
    this.picture.name = "meadow";
    this.picture.needsUpdate = true;
    this.sown = new THREE.InstancedBufferAttribute(new Float32Array(Math.min(most, all * BUNCHES) * 4), 4, false, BUNCH);
    this.sown.setUsage(THREE.DynamicDrawUsage);
    this.squares = new Int32Array(all * 2);
    this.born = new Float32Array(all);
    this.levels = new Float32Array(all * 2);
    this.grassy = new Uint8Array(all * (BUNCHES + 1));
    this.age = new Uint32Array(all);
    this.away = new Float32Array(all);
  }

  /** Sows up to `few` of the squares round a place that are not sown yet, the nearest first. False once there are none. */
  sow(x: number, z: number, few: number): boolean {
    const [midX, midZ] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];
    const here = `${midX} ${midZ}`;
    if (this.done === here) return false;
    let left = few;
    for (const [dx, dz] of this.round) {
      const [ix, iz] = [midX + dx, midZ + dz];
      const row = wrapped(ix, this.wide) * this.wide + wrapped(iz, this.wide);
      const mine = this.age[row] > 0 && this.squares[row * 2] === ix && this.squares[row * 2 + 1] === iz;
      if (mine && this.age[row] === this.season) continue;
      if (left-- === 0) return true;
      this.sowSquare(row, ix, iz);
      // Where grass stood before, what stands now is there at once.
      if (!mine) this.born[row] = this.now;
    }
    this.done = here;
    return left < few;
  }

  /** From now on this is what grows: all is sown again, and what stands stays until its turn comes. */
  sowAnew(turf: Turf): void {
    this.turf = turf;
    this.season++;
    this.done = "";
  }

  private sowSquare(row: number, ix: number, iz: number): void {
    const { place, numbers, grassy } = this;
    const start = row * TUFTS * 4;
    let [low, high] = [Infinity, -Infinity];
    let [many, bunches] = [0, 0];
    for (let sowing = 0; sowing < SOWINGS; sowing++) {
      for (let i = 0; i < SOWN; i++) {
        const [placeX, placeZ] = [ix * ROWS + (SCATTER[i] % ROWS), iz * ROWS + Math.floor(SCATTER[i] / ROWS)];
        const sixth = TURNS[Math.floor(chance(placeX, placeZ, ASKED.turn) * TURNS.length)][sowing];
        // Which of the sixths of the whole island this is, for every tuft to have luck of its own.
        const [cx, cz] = [placeX * ACROSS + (sixth % ACROSS), placeZ * DOWN + Math.floor(sixth / ACROSS)];
        const [x, z] = [((cx + chance(cx, cz, ASKED.x)) * SQUARE) / ROWS / ACROSS, ((cz + chance(cx, cz, ASKED.z)) * SQUARE) / ROWS / DOWN];
        const tall = this.turf.tall(x, z, place);
        const tuft = sowing * SOWN + i;
        const at = start + tuft * 4;
        numbers[at] = 0;
        if (tall > 0) many++;
        if (tuft % BUNCH === BUNCH - 1) {
          if (many > 0) bunches++;
          many = 0;
          grassy[row * (BUNCHES + 1) + (tuft + 1) / BUNCH] = bunches;
        }
        if (tall <= 0) continue;
        low = Math.min(low, place.y);
        high = Math.max(high, place.y);
        // Dark colours are told apart more finely than bright ones, as the eye does it.
        numbers[at] = (byte(Math.sqrt(place.r)) | (byte(Math.sqrt(place.g)) << 8) | (byte(Math.sqrt(place.b)) << 16) | (Math.max(1, byte(tall / TALLEST)) << 24)) >>> 0;
        numbers[at + 1] = (byte(x / SQUARE - ix) | (byte(z / SQUARE - iz) << 8) | (Math.round(clamp((place.y - LOWEST) / FINE, 0, 65535)) << 16)) >>> 0;
        numbers[at + 2] = (byte(place.nx * 0.5 + 0.5) | (byte(place.nz * 0.5 + 0.5) << 8) | (byte(chance(cx, cz, ASKED.turned)) << 16) | (byte(chance(cx, cz, ASKED.light)) << 24)) >>> 0;
        numbers[at + 3] = (byte(chance(cx, cz, ASKED.warm)) | (byte(chance(cx, cz, ASKED.lean)) << 8)) >>> 0;
      }
    }
    this.squares[row * 2] = ix;
    this.squares[row * 2 + 1] = iz;
    this.levels[row * 2] = low;
    this.levels[row * 2 + 1] = high;
    this.age[row] = this.season;
    this.picture.addUpdateRange(start, TUFTS * 4);
    this.picture.needsUpdate = true;
  }

  /** How many bunches of a square stand, as far away as it is, if there is room for so much of the grass. */
  private stand(row: number, thin: number): number {
    return Math.min(BUNCHES, Math.ceil(thickness(this.away[row], this.reach) * thin * (1 + GROWS) * BUNCHES));
  }

  /** How many bunches would be drawn then, of all that is in sight. */
  private needed(thin: number): number {
    let all = 0;
    for (let row = 0; row < this.away.length; row++) if (this.away[row] >= 0) all += this.grassy[row * (BUNCHES + 1) + this.stand(row, thin)];
    return all;
  }

  /** Finds out what is to be drawn: `milo` is where he is, x, y and z. Done for every picture, and so it leaves as little behind in memory as it can. */
  look(camera: THREE.Camera, milo: { x: number; y: number; z: number }, delta: number): void {
    const { eye, feet, sight, box, away, levels, squares, grassy, reach } = this;
    this.now += delta;
    eye.setFromMatrixPosition(camera.matrixWorld);
    feet.set(milo.x, milo.y, milo.z);
    sight.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const midX = Math.floor(milo.x / SQUARE);
    const midZ = Math.floor(milo.z / SQUARE);
    const half = this.wide / 2;
    for (let row = 0; row < away.length; row++) {
      away[row] = -1;
      if (this.age[row] === 0 || levels[row * 2] > levels[row * 2 + 1]) continue;
      const ix = squares[row * 2];
      const iz = squares[row * 2 + 1];
      if (ix < midX - half || ix >= midX + half || iz < midZ - half || iz >= midZ + half) continue;
      box.min.set(ix * SQUARE, levels[row * 2], iz * SQUARE);
      box.max.set((ix + 1) * SQUARE, levels[row * 2 + 1] + TALLEST, (iz + 1) * SQUARE);
      const far = Math.max(box.distanceToPoint(feet), box.distanceToPoint(eye) - BEHIND);
      if (far < reach.last && sight.intersectsBox(box)) away[row] = far;
    }

    // The most steps there is room for: more grass always needs more room.
    let fits = 0;
    let over = 1 / FINELY + 1;
    while (over - fits > 1) {
      const between = (fits + over) >> 1;
      if (this.needed(between * FINELY) <= this.most * SPARE) fits = between;
      else over = between;
    }
    this.thin += clamp(fits * FINELY - this.thin, -EASES.less * delta, EASES.more * delta);
    while (this.needed(this.thin) > this.most) this.thin = Math.max(0, this.thin - FINELY);

    const list = this.sown.array;
    let same = Infinity;
    this.count = 0;
    for (let row = 0; row < away.length; row++) {
      if (away[row] < 0) continue;
      const first = row * (BUNCHES + 1);
      const up = clamp((this.now - this.born[row]) / COMES_UP, 0, 1);
      for (let bunch = 0, many = this.stand(row, this.thin); bunch < many; bunch++) {
        // One without any grass is left out.
        if (grassy[first + bunch + 1] === grassy[first + bunch]) continue;
        const at = this.count++ * 4;
        const x = list[at];
        const z = list[at + 1];
        const from = list[at + 2];
        const was = list[at + 3];
        list[at] = squares[row * 2] * SQUARE;
        list[at + 1] = squares[row * 2 + 1] * SQUARE;
        list[at + 2] = row * TUFTS + bunch * BUNCH;
        list[at + 3] = up;
        if (at < same && (list[at] !== x || list[at + 1] !== z || list[at + 2] !== from || list[at + 3] !== was)) same = at;
      }
    }
    // While nobody moves it is the same list in every picture.
    if (same < Infinity) sendPart(this.sown, same, this.count * 4 - same);
  }

  dispose(): void {
    this.picture.dispose();
  }
}
