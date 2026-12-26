/**
 * The grain of the ground: one small picture that is laid over all of it
 * again and again, so that a lawn is made of blades and a path of pebbles
 * right in front of a child's nose, for next to nothing. Its four channels are
 * four kinds of grain. Each is as light as it is dark on the whole: far off,
 * where nobody could tell a blade from the next, the ground has its own colour
 * and no other.
 *
 * It is made here, in code, and is the same every time.
 */
import { TAU } from "@/game/core/math";
import { createRng, randRange, type Rng } from "@/game/core/rng";

/** How many pixels wide and high it is: a power of two. */
export const GRAIN_SIZE = 256;

const CELLS = GRAIN_SIZE * GRAIN_SIZE;
/** A pixel's place in the picture, going on at the other side where it runs over the edge. */
const cell = (x: number, y: number) => (((y % GRAIN_SIZE) + GRAIN_SIZE) % GRAIN_SIZE) * GRAIN_SIZE + (((x % GRAIN_SIZE) + GRAIN_SIZE) % GRAIN_SIZE);

/** Lays a soft leaf over what is there: broad near its foot and pointed at its tip. A round one is a pebble. */
function leaf(out: Float32Array, x: number, y: number, long: number, wide: number, way: number, light: number): void {
  const [c, s] = [Math.cos(way), Math.sin(way)];
  const reach = Math.ceil(Math.max(long, wide)) + 1;
  const [ix, iy] = [Math.round(x), Math.round(y)];
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const along = (dx * c + dy * s) / long;
      if (along <= -1 || along >= 1) continue;
      const half = Math.sqrt(1 - along * along) * (0.75 - 0.35 * along);
      const inside = 1 - Math.abs((dy * c - dx * s) / wide) / half;
      if (inside <= 0) continue;
      const i = cell(ix + dx, iy + dy);
      out[i] += (light - out[i]) * Math.min(1, inside * 2.2);
    }
  }
}

/** Smooth noise from 0 to 1 whose lumps are so many pixels wide. */
function lumps(wide: number, rng: Rng): Float32Array {
  const many = GRAIN_SIZE / wide;
  const lattice = Float32Array.from({ length: many * many }, rng);
  const at = (ix: number, iy: number) => lattice[(iy % many) * many + (ix % many)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  return Float32Array.from({ length: CELLS }, (_, i) => {
    const [x, y] = [(i % GRAIN_SIZE) / wide, Math.floor(i / GRAIN_SIZE) / wide];
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [ease(x - ix), ease(y - iy)];
    return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
  });
}

/** Moves a channel so that on the whole it is neither lighter nor darker than the ground: a half. */
function even(channel: Float32Array): Float32Array {
  const off = channel.reduce((sum, value) => sum + value, 0) / CELLS - 0.5;
  return channel.map((value) => Math.min(1, Math.max(0, value - off)));
}

/** The picture, pixel by pixel. Red: blades of grass. Green: pebbles, lit from one side, and dents. Blue: soft clouds, for ragged edges and wide patches. Alpha: ripples. */
export function grainPixels(): Uint8Array {
  const rng = createRng(2718);
  const [blades, pebbles] = [new Float32Array(CELLS).fill(0.5), new Float32Array(CELLS).fill(0.5)];
  for (let i = 0; i < 620; i++) {
    const light = i % 2 === 0 ? randRange(rng, 0.78, 1) : randRange(rng, 0, 0.22);
    leaf(blades, rng() * GRAIN_SIZE, rng() * GRAIN_SIZE, randRange(rng, 5, 11), randRange(rng, 1.7, 3.2), rng() * TAU, light);
  }
  // Little dents first, then the pebbles, each with its shadow under it.
  for (let i = 0; i < 150; i++) leaf(pebbles, rng() * GRAIN_SIZE, rng() * GRAIN_SIZE, randRange(rng, 2, 4.5), randRange(rng, 1.6, 3), rng() * TAU, 0.2);
  for (let i = 0; i < 230; i++) {
    const [x, y, wide] = [rng() * GRAIN_SIZE, rng() * GRAIN_SIZE, randRange(rng, 1.7, 4.4)];
    leaf(pebbles, x + 1, y + 1.3, wide, wide, 0, 0.12);
    leaf(pebbles, x, y, wide, wide * 0.92, 0, randRange(rng, 0.74, 1));
  }
  const [big, middling, small] = [64, 32, 16].map((wide) => lumps(wide, rng));
  const clouds = big.map((value, i) => 0.5 + ((value - 0.5) * 0.55 + (middling[i] - 0.5) * 0.3 + (small[i] - 0.5) * 0.15) * 1.35);
  const bend = lumps(64, rng);
  const ripples = Float32Array.from({ length: CELLS }, (_, i) => 0.5 + 0.5 * Math.sin((Math.floor(i / GRAIN_SIZE) / GRAIN_SIZE) * TAU * 8 + bend[i] * 7));

  const pixels = new Uint8Array(CELLS * 4);
  [blades, pebbles, clouds, ripples].forEach((channel, k) => even(channel).forEach((value, i) => void (pixels[i * 4 + k] = Math.round(value * 255))));
  return pixels;
}
