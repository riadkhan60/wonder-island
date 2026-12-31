/**
 * A brush, and the sheet it paints on. A sheet goes on without end: whatever
 * goes out at one edge comes in at the other, so that sheets laid side by
 * side show no seam. What is painted is light and dark alone; the colour is
 * that of the thing the sheet is laid on.
 */

/** So many dots a sheet has, across and along. */
export const DOTS = 256;

export interface Sheet {
  /** How much of a thing it covers, in metres: across the grain, and along it. */
  readonly wide: number;
  readonly long: number;
  /** How light each dot is, row by row: about -1 for dark to 1 for light. */
  readonly tones: Float32Array;
}

export const sheet = (wide: number, long: number, tone = 0): Sheet => ({ wide, long, tones: new Float32Array(DOTS * DOTS).fill(tone) });

/** One stroke of the brush. All lengths are in metres. */
export interface Stroke {
  /** Its middle. */
  x: number;
  y: number;
  /** How far it is turned from the way the grain runs, in radians. */
  turn: number;
  long: number;
  wide: number;
  /** How light it is. */
  tone: number;
  /** How much of what lies under it it covers, from 0 to 1. */
  firm: number;
  /** How much the hairs of the brush differ in tone. */
  hairs?: number;
  /** How far its middle is bent aside. */
  bend?: number;
  /** How much of its half width is soft. */
  soft?: number;
  /** It keeps between these two places across the sheet. */
  within?: readonly [from: number, to: number];
  seed: number;
}

export const smooth = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Turns up a number from -1 to 1 for two whole ones: always the same. */
function dice(i: number, j: number, seed: number): number {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(seed, 0x9e3779b1) ^ Math.imul(j, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483647.5 - 1;
}

const eased = (t: number): number => t * t * (3 - 2 * t);

/** Chance along a line: a number from -1 to 1 that changes smoothly, over about 1. */
export function chance(at: number, seed: number): number {
  const i = Math.floor(at);
  const share = eased(at - i);
  return dice(i, 0, seed) * (1 - share) + dice(i + 1, 0, seed) * share;
}

/** The same all over a sheet, of which it has so many swells across and along. */
export function chanceOn({ wide, long }: Sheet, x: number, y: number, across: number, along: number, seed: number): number {
  const [u, v] = [(x / wide) * across, (y / long) * along];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [right, up] = [eased(u - i), eased(v - j)];
  const at = (di: number, dj: number) => dice((((i + di) % across) + across) % across, (((j + dj) % along) + along) % along, seed);
  return (at(0, 0) * (1 - right) + at(1, 0) * right) * (1 - up) + (at(0, 1) * (1 - right) + at(1, 1) * right) * up;
}

/** So many hairs lie side by side in a brush. */
const HAIRS = 9;

/** Lays a stroke over what is there: soft at its sides, and ragged at its ends, where each hair lifts off at another place. */
export function lay({ wide, long, tones }: Sheet, stroke: Stroke): void {
  const { x, y, turn, tone, firm, hairs = 0.3, bend = 0, soft = 0.35, within, seed } = stroke;
  const [across, along] = [wide / DOTS, long / DOTS];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [half, side] = [stroke.long / 2, stroke.wide / 2];
  const reachX = Math.abs(sin) * half + Math.abs(cos) * side + Math.abs(bend);
  const reachY = Math.abs(cos) * half + Math.abs(sin) * side + Math.abs(bend);
  const [left, right] = [Math.floor((x - reachX) / across), Math.ceil((x + reachX) / across)];
  const top = Math.ceil((y + reachY) / along);
  for (let row = Math.floor((y - reachY) / along); row < top; row++) {
    const dy = (row + 0.5) * along - y;
    for (let column = left; column < right; column++) {
      const place = (column + 0.5) * across;
      if (within && (place < within[0] || place >= within[1])) continue;
      const dx = place - x;
      // Where in the stroke this is: from -1 to 1 along it, and from one side of it to the other.
      const at = (dx * sin + dy * cos) / half;
      if (at <= -1 || at >= 1) continue;
      const aside = (dx * cos - dy * sin - bend * (at * at - 1 / 3)) / side;
      if (aside <= -1 || aside >= 1) continue;
      const hair = chance((aside + 2) * HAIRS * 0.5, seed);
      const edge = 1 - smooth(1 - soft, 1, Math.abs(aside) + 0.12 * chance(at * 2.2 + 9, seed + 5));
      const end = 1 - smooth(0.62 + 0.22 * hair, 0.9 + 0.1 * hair, Math.abs(at));
      const on = edge * end * firm;
      if (on <= 0) continue;
      const dot = (((row % DOTS) + DOTS) % DOTS) * DOTS + (((column % DOTS) + DOTS) % DOTS);
      tones[dot] += (tone + hairs * hair - tones[dot]) * on;
    }
  }
}

/** After so many rows the rest of a sheet may wait for another turn. */
const ROWS = 8;

/** Gives every dot another tone, told its place in metres and the tone it has. */
export function* each({ wide, long, tones }: Sheet, to: (x: number, y: number, tone: number) => number): Generator<void, void> {
  for (let row = 0, dot = 0; row < DOTS; row++) {
    const y = ((row + 0.5) / DOTS) * long;
    for (let column = 0; column < DOTS; column++, dot++) tones[dot] = to(((column + 0.5) / DOTS) * wide, y, tones[dot]);
    if (row % ROWS === ROWS - 1) yield;
  }
}

/** So many patches of a sheet, across and along, are made as light as each other. */
const PATCHES = 4;

/**
 * Takes the large light and dark patches out of a sheet, and leaves what is
 * smaller as it is: on a wall the sheet goes on again and again, and it is
 * by such a patch that everybody would see it.
 */
export function* levelled(on: Sheet): Generator<void, void> {
  const size = DOTS / PATCHES;
  // Once is not enough, as a patch is not all that is taken away over its whole width.
  for (let round = 0; round < 3; round++) {
    const means = new Float32Array(PATCHES * PATCHES);
    for (let i = 0; i < on.tones.length; i++) means[Math.floor(i / DOTS / size) * PATCHES + Math.floor((i % DOTS) / size)] += on.tones[i] / (size * size);
    let dot = 0;
    for (let row = 0; row < DOTS; row++) {
      const v = (row + 0.5) / size - 0.5 + PATCHES;
      const below = (Math.floor(v) % PATCHES) * PATCHES;
      const above = ((Math.floor(v) + 1) % PATCHES) * PATCHES;
      const up = eased(v % 1);
      for (let column = 0; column < DOTS; column++, dot++) {
        const u = (column + 0.5) / size - 0.5 + PATCHES;
        const left = Math.floor(u) % PATCHES;
        const right = (left + 1) % PATCHES;
        const over = eased(u % 1);
        on.tones[dot] -= (means[below + left] * (1 - over) + means[below + right] * over) * (1 - up) + (means[above + left] * (1 - over) + means[above + right] * over) * up;
      }
      if (row % ROWS === ROWS - 1) yield;
    }
  }
}

/** Dots to go to one after the other, so far apart that they lie scattered all over a sheet. */
const SCATTERED = 40503;

/**
 * The sheet as it is given to the shaders: numbers from 0 to 255, whose mean
 * is exactly one half, so that a thing keeps its colour as a whole, and from
 * far off at every dot. `contrast` says how far from the middle they lie, as
 * a share of the way to the ends.
 */
export function evened({ tones }: Sheet, contrast: number): Uint8Array {
  let mean = 0;
  for (const tone of tones) mean += tone / tones.length;
  let spread = 0;
  for (const tone of tones) spread += (tone - mean) ** 2 / tones.length;
  const scale = spread > 0 ? (contrast * 127.5) / Math.sqrt(spread) : 0;
  const dots = new Uint8Array(tones.length);
  let missing = 127.5 * dots.length;
  for (let i = 0; i < dots.length; i++) {
    dots[i] = Math.round(Math.min(255, Math.max(0, 127.5 + (tones[i] - mean) * scale)));
    missing -= dots[i];
  }
  // What rounding and the two ends have taken is given back a little at a time, all over the sheet.
  for (let i = 0; missing !== 0; i++) {
    const dot = (i * SCATTERED) % dots.length;
    const step = Math.sign(missing);
    if (dots[dot] + step < 0 || dots[dot] + step > 255) continue;
    dots[dot] += step;
    missing -= step;
  }
  return dots;
}
