/**
 * Which of the still things of an island are in the picture in its water. It
 * is settled once for all: whatever is chosen stays in, however the camera
 * turns, so that nothing comes and goes in the water. So it is tried from
 * everywhere and every way beforehand, the largest things first, and what
 * would be too much in any one picture is left out.
 */
import { FADES } from "./upsideDown";

/** Something that stands on the island, as far as the choice goes by it: where, how far it reaches from there, how many triangles its copy has and how much of the water it fills. */
export interface Standing {
  x: number;
  z: number;
  reach: number;
  triangles: number;
  fills: number;
}

/** The island is looked at from places so many metres apart, a little beyond its edges too, and so many ways from each. */
const APART = 15;
const BEYOND = 20;
const WAYS = 16;
/** So far to either side of where it looks a picture reaches, in radians, with what lies between two of the ways. A picture of 16 to 9 reaches 0.69. */
const HALF = 0.69 + Math.PI / WAYS;
/** Looked at from between two places a thing may be so many metres nearer or further to the side. */
const BETWEEN = APART * 0.35;
/** So many things are tried in one step. */
const STEP = 8;

/** Says of each thing whether it is chosen (1) or not (0). */
export function* chosenOf(things: readonly Standing[], room: number, extent: number): Generator<void, Uint8Array<ArrayBuffer>> {
  const chosen = new Uint8Array(things.length);
  const across = Math.ceil((extent + 2 * BEYOND) / APART) + 1;
  const first = -((across - 1) * APART) / 2;
  const used = new Float64Array(across * across * WAYS);
  const views = new Int32Array(used.length);
  const order = things.map((_, i) => i).filter((i) => things[i].fills > 0);
  order.sort((a, b) => things[b].fills - things[a].fills || things[a].triangles - things[b].triangles);
  yield;

  for (let k = 0; k < order.length; k++) {
    const { x, z, reach, triangles } = things[order[k]];
    let count = 0;
    let fits = triangles <= room;
    for (let place = 0; place < across * across && fits; place++) {
      const dx = x - (first + (place % across) * APART);
      const dz = z - (first + Math.floor(place / across) * APART);
      const far = Math.hypot(dx, dz);
      if (far - reach - BETWEEN > FADES.to) continue;
      // Where one stands in it, it is in the picture whichever way one looks.
      const half = far > reach + BETWEEN ? HALF + Math.asin((reach + BETWEEN) / far) : Math.PI;
      const way = Math.atan2(dx, dz) / ((2 * Math.PI) / WAYS);
      const wide = Math.min(WAYS / 2, half / ((2 * Math.PI) / WAYS));
      for (let turn = Math.ceil(way - wide); turn < way + wide; turn++) {
        const view = place * WAYS + (((turn % WAYS) + WAYS) % WAYS);
        if (used[view] + triangles > room) {
          fits = false;
          break;
        }
        views[count++] = view;
      }
    }
    if (fits) {
      chosen[order[k]] = 1;
      for (let i = 0; i < count; i++) used[views[i]] += triangles;
    }
    if (k % STEP === STEP - 1) yield;
  }
  return chosen;
}
