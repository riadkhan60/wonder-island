/** Smooth chance in space, for what has no front and no back, such as the dents and ridges of a rock. The same place always has the same. */

/** What a crossing of the grid has: a number from -1 to 1. */
function crossing(ix: number, iy: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(iz, 0x1b873593) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483647.5 - 1;
}

const eased = (t: number) => t * t * (3 - 2 * t);

/** A number from -1 to 1 that changes smoothly from place to place, over about a metre each way. */
export function swell(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = eased(x - ix);
  const fy = eased(y - iy);
  const fz = eased(z - iz);
  let sum = 0;
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 2; j++) {
      const here = crossing(ix, iy + j, iz + k, seed);
      const along = here + (crossing(ix + 1, iy + j, iz + k, seed) - here) * fx;
      sum += along * (j ? fy : 1 - fy) * (k ? fz : 1 - fz);
    }
  }
  return sum;
}
