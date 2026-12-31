/**
 * The map that the ripples on the water are read from. It is a square of water
 * that goes on without a seam in every direction, worked out once: rounded
 * swells of many lengths that come from all sides and run through one another.
 * Each of its dots says how the water leans there, and how much light such
 * water gathers on the ground below it.
 */
import { createRng, randRange } from "@/game/core/rng";

/** So many dots along each side. */
export const SIZE = 256;

/** What the numbers of a dot are; there is room for a fourth. A slope is 0 at one end, level in the middle and 255 at the other end. */
export const CHANNELS = { slopeX: 0, slopeZ: 1, net: 2 } as const;

const SEED = 508;
/** How many swells there are, and how often the longest and the shortest of them fit into the square. */
const SWELLS = 22;
const OFTEN = { from: 2.6, to: 9 } as const;
/** The way most of them go, and how far to either side of it the others do, in radians. */
const WAY = 0.6;
const ASTRAY = 2.4;
/** The shorter a swell, the lower it is: by this power of how often it fits. */
const FALLS = 1.75;
/** How far under the water the light lands: so far, as a share of the square, that its lines are just sharp for the steepest swells. */
const BELOW = 0.045;
/** Light as strong as the even light is not part of the net, and how soon more of it counts in full. */
const EVEN = 0.9;
const BRIGHTENS = 0.85;

/** One turn of a wave in as many steps as the square has dots, so that no sine is worked out twice. */
const TURN = Float32Array.from({ length: SIZE }, (_, i) => Math.sin((i / SIZE) * Math.PI * 2));
const LAST = SIZE - 1;

interface Swell {
  /** How often it fits into the square along x and along z: whole numbers, or there would be a seam. */
  x: number;
  z: number;
  high: number;
  /** Where in its turn it begins, in steps of `TURN`. */
  from: number;
}

function swells(): Swell[] {
  const chance = createRng(SEED);
  const all: Swell[] = [];
  while (all.length < SWELLS) {
    const often = OFTEN.from * (OFTEN.to / OFTEN.from) ** (all.length / (SWELLS - 1)) * randRange(chance, 0.91, 1.09);
    const way = WAY + randRange(chance, -ASTRAY, ASTRAY);
    const [x, z] = [Math.round(often * Math.cos(way)), Math.round(often * Math.sin(way))];
    const from = Math.floor(chance() * SIZE);
    // Two that go the same way, or against each other, at the same length would only make one.
    if (all.some((other) => (other.x === x && other.z === z) || (other.x === -x && other.z === -z))) continue;
    all.push({ x, z, high: Math.hypot(x, z) ** -FALLS, from });
  }
  return all;
}

/** Makes the map a few rows at a time, and gives it at the end. */
export function* rippleSteps(): Generator<void, Uint8Array, undefined> {
  const dots = SIZE * SIZE;
  const [slopeX, slopeZ] = [new Float32Array(dots), new Float32Array(dots)];
  const all = swells();
  let steepest = 0;
  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      let sx = 0;
      let sz = 0;
      for (let s = 0; s < all.length; s++) {
        const swell = all[s];
        // How fast it rises here.
        const rises = swell.high * TURN[(swell.x * x + swell.z * z + swell.from) & LAST];
        sx += rises * swell.x;
        sz += rises * swell.z;
      }
      const i = z * SIZE + x;
      slopeX[i] = sx;
      slopeZ[i] = sz;
      steepest = Math.max(steepest, sx * sx + sz * sz);
    }
    if (z % 4 === 3) yield;
  }
  steepest = Math.sqrt(steepest);

  // Every dot sends its light down to where the water bends it, and what lands there is shared out among the four dots round that place.
  let light = new Float32Array(dots);
  const far = (BELOW * SIZE) / steepest;
  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      const i = z * SIZE + x;
      const toX = x - slopeX[i] * far;
      const toZ = z - slopeZ[i] * far;
      const x0 = Math.floor(toX);
      const z0 = Math.floor(toZ);
      const east = toX - x0;
      const south = toZ - z0;
      const left = x0 & LAST;
      const right = (x0 + 1) & LAST;
      const top = (z0 & LAST) * SIZE;
      const bottom = ((z0 + 1) & LAST) * SIZE;
      light[top + left] += (1 - east) * (1 - south);
      light[top + right] += east * (1 - south);
      light[bottom + left] += (1 - east) * south;
      light[bottom + right] += east * south;
    }
    if (z % 8 === 7) yield;
  }
  // Softened a little, as the sun is not one point.
  for (let again = 0; again < 2; again++) {
    const soft = new Float32Array(dots);
    for (let z = 0; z < SIZE; z++) {
      const [row, north, south] = [z * SIZE, ((z - 1) & LAST) * SIZE, ((z + 1) & LAST) * SIZE];
      for (let x = 0; x < SIZE; x++) {
        const west = (x - 1) & LAST;
        const east = (x + 1) & LAST;
        const straight = light[row + west] + light[row + east] + light[north + x] + light[south + x];
        const across = light[north + west] + light[north + east] + light[south + west] + light[south + east];
        soft[row + x] = (light[row + x] * 4 + straight * 2 + across) / 16;
      }
      if (z % 16 === 15) yield;
    }
    light = soft;
  }

  const map = new Uint8Array(dots * 4).fill(255);
  for (let i = 0; i < dots; i++) {
    map[i * 4 + CHANNELS.slopeX] = Math.round(127.5 + (slopeX[i] / steepest) * 127.5);
    map[i * 4 + CHANNELS.slopeZ] = Math.round(127.5 + (slopeZ[i] / steepest) * 127.5);
    map[i * 4 + CHANNELS.net] = Math.round(255 * (1 - Math.exp(-BRIGHTENS * Math.max(0, light[i] - EVEN))));
    if (i % (SIZE * 32) === SIZE * 32 - 1) yield;
  }
  return map;
}
