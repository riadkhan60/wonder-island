/**
 * What the strokes on a surface look like: a picture for each family of
 * them, painted here and nowhere drawn, as the pages of a picture book are:
 * in broad, soft strokes. None has a colour, and none has an end.
 */
import { createRng, randRange, type Rng } from "@/game/core/rng";
import { chanceOn, each, evened, lay, levelled, sheet, smooth, type Sheet, type Stroke } from "./brush";
import { bricks, courses, tiles } from "./strokeCourses";

/** The pictures, in the order they lie one on another in the texture. */
export const PICTURES = [
  /** Large soft clouds of tone: laid over all the others, much larger, so that nobody sees them go on again and again. */
  "wash",
  /** A wall painted with a wide brush, this way and that. */
  "plaster",
  /** Paint on wood that has no boards to be seen. */
  "brush",
  /** Boards under paint, side by side. */
  "painted",
  /** Bare boards, side by side. */
  "boards",
  /** A single bare board, or a post. */
  "grain",
  "bark",
  "stone",
  "brick",
  "tiles",
  "straw",
  "cloth",
  "rock",
  /** Leaves and moss. */
  "dabs",
] as const;
export type PictureName = (typeof PICTURES)[number];

export interface Picture {
  /** How much of a thing it covers before it goes on again, in metres: across the grain, and along it. */
  readonly wide: number;
  readonly long: number;
  /** How far its tones lie from the middle, as a share of the way to black and white. */
  readonly contrast: number;
  /** It is made of parts, each a little lighter or darker than the next, and stays so. */
  readonly parted?: boolean;
  readonly paint: (on: Sheet, rng: Rng) => Generator<void, void>;
}

const TURN = Math.PI * 2;
const seedFrom = (rng: Rng) => Math.floor(rng() * 1e6);
/** After so many strokes the rest may wait for another turn. */
const STROKES = 6;

/** Strokes all over a sheet, so many across and along: spread evenly, but not in rows, and laid in no order. */
function* cover(on: Sheet, rng: Rng, [across, along]: readonly [number, number], stroke: () => Omit<Stroke, "x" | "y" | "seed">): Generator<void, void> {
  const order = Array.from({ length: across * along }, (_, i) => ({ i, turn: rng() })).sort((a, b) => a.turn - b.turn);
  for (const [n, { i }] of order.entries()) {
    const x = (((i % across) + rng()) / across) * on.wide;
    const y = ((Math.floor(i / across) + rng()) / along) * on.long;
    lay(on, { x, y, seed: seedFrom(rng), ...stroke() });
    if (n % STROKES === STROKES - 1) yield;
  }
}

/** Lines of grain that run along a board, round its knots, and strokes of the brush among them. Keeps between two places across the sheet, or goes on over its edge if it is to cover the whole of it. */
function* grain(on: Sheet, rng: Rng, within: readonly [number, number] | undefined, knots: number): Generator<void, void> {
  const [from, to] = within ?? [0, on.wide];
  const wide = to - from;
  const spots = Array.from({ length: knots }, () => ({ x: from + wide * randRange(rng, 0.3, 0.7), y: rng() * on.long, r: randRange(rng, 0.018, 0.028) }));
  for (let i = 0; i < wide * 80; i++) {
    lay(on, {
      x: from + rng() * wide,
      y: rng() * on.long,
      turn: randRange(rng, -0.02, 0.02),
      long: randRange(rng, 0.5, 1.3),
      wide: randRange(rng, 0.025, 0.07),
      tone: randRange(rng, -0.7, 0.7),
      firm: 0.6,
      bend: randRange(rng, -0.012, 0.012),
      within,
      seed: seedFrom(rng),
    });
    if (i % STROKES === STROKES - 1) yield;
  }
  const seed = seedFrom(rng);
  yield* each(on, (x, y, tone) => {
    if (x < from || x >= to) return tone;
    let [run, knot] = [x, 0];
    for (const spot of spots) {
      const dx = x - spot.x;
      const dy = y - spot.y - Math.round((y - spot.y) / on.long) * on.long;
      const away = Math.hypot(dx, dy * 0.32);
      run -= (dx / (away + 1e-4)) * spot.r * Math.exp(-((away / (spot.r * 2.6)) ** 2));
      knot = Math.max(knot, 1 - smooth(spot.r * 0.55, spot.r * 1.05, away));
    }
    run += 0.01 * chanceOn(on, 0, y, 1, Math.round(on.long * 1.5), seed);
    const lines = chanceOn(on, run, 0, Math.round(on.wide * 62), 1, seed + 1) * (0.6 + 0.4 * chanceOn(on, x, y, Math.round(on.wide * 8), Math.round(on.long * 2), seed + 2));
    return (tone + 0.34 * lines) * (1 - knot) - 0.95 * knot;
  });
}

const SIDE_BY_SIDE = 4;
/** How much lighter or darker each of four boards is than the rest. */
const BOARD_TONES = [0.2, -0.24, 0.06, -0.04];

/** Four boards side by side with a narrow gap between them, one edge of it catching the light. Bare ones show their grain, and where one ends and the next begins. */
function* boards(on: Sheet, rng: Rng, bare: boolean): Generator<void, void> {
  const wide = on.wide / SIDE_BY_SIDE;
  const ends: number[] = [];
  for (let i = 0; i < SIDE_BY_SIDE; i++) {
    const within = [i * wide, (i + 1) * wide] as const;
    ends.push(rng() * on.long);
    if (bare) yield* grain(on, rng, within, i === 1 || i === 2 ? 1 : 0);
    else {
      for (let k = 0; k < 20; k++) {
        lay(on, { x: randRange(rng, ...within), y: ((k + rng()) / 10) * on.long, turn: randRange(rng, -0.03, 0.03), long: randRange(rng, 0.5, 1.1), wide: randRange(rng, 0.08, 0.15), tone: randRange(rng, -0.5, 0.5), firm: 0.7, within, seed: seedFrom(rng) });
        if (k % STROKES === STROKES - 1) yield;
      }
    }
  }
  const seed = seedFrom(rng);
  yield* each(on, (x, y, tone) => {
    const i = Math.min(SIDE_BY_SIDE - 1, Math.floor(x / wide));
    const off = (x + 0.0025 * chanceOn(on, 0, y, 1, Math.round(on.long * 3), seed) - i * wide + wide) % wide;
    const gap = 1 - smooth(0.004, 0.015, Math.min(off, wide - off));
    const rim = off > 0.012 && off < 0.04 ? Math.sin(((off - 0.012) / 0.028) * Math.PI) : 0;
    const end = Math.abs(y - ends[i] - Math.round((y - ends[i]) / on.long) * on.long);
    const joint = bare ? 1.3 * (1 - smooth(0.004, 0.012, end)) : 0;
    return (tone + BOARD_TONES[i] - joint) * (1 - 0.6 * gap) - 1.7 * gap + 0.22 * rim;
  });
}

/** Ridges that run up a trunk, joining and parting, broken here and there. */
function* bark(on: Sheet, rng: Rng): Generator<void, void> {
  const RIDGES = 11;
  const seed = seedFrom(rng);
  yield* cover(on, rng, [10, 4], () => ({ turn: randRange(rng, -0.08, 0.08), long: randRange(rng, 0.35, 0.8), wide: randRange(rng, 0.07, 0.13), tone: randRange(rng, -0.55, 0.55), firm: 0.7, hairs: 0.25, soft: 0.6 }));
  yield* each(on, (x, y, tone) => {
    const run = (x / on.wide) * RIDGES + 0.75 * chanceOn(on, x, y, 4, 3, seed) + 0.3 * chanceOn(on, x, y, 9, 7, seed + 1);
    const ridge = Math.abs(Math.sin(run * Math.PI)) ** 0.7;
    const broken = smooth(0.35, 0.8, chanceOn(on, x, y, 13, 6, seed + 2));
    return tone * 0.55 + 1.5 * (ridge - 0.7) - 0.6 * broken * (1 - ridge * 0.5);
  });
}

/** Folds that hang down, a wide brush that went the same way, and only a breath of the weave. */
function* cloth(on: Sheet, rng: Rng): Generator<void, void> {
  const seed = seedFrom(rng);
  yield* each(on, (x, y) => {
    const run = x + 0.07 * chanceOn(on, x, y, 3, 2, seed);
    const deep = 0.6 + 0.4 * chanceOn(on, x, y, 3, 2, seed + 1);
    return 0.6 * Math.sin((run / on.wide) * TURN * 3) * deep + 0.25 * Math.sin((run / on.wide) * TURN * 5 + 1.3);
  });
  yield* cover(on, rng, [8, 4], () => ({ turn: randRange(rng, -0.08, 0.08), long: randRange(rng, 0.7, 1.3), wide: randRange(rng, 0.16, 0.3), tone: randRange(rng, -0.45, 0.45), firm: 0.35, hairs: 0.1, bend: randRange(rng, -0.04, 0.04), soft: 0.9 }));
  yield* each(on, (x, y, tone) => tone + 0.05 * (chanceOn(on, x, y, 80, 10, seed + 2) + chanceOn(on, x, y, 10, 80, seed + 3)));
}

/** Blots, and hatching that slants all one way, as a pen gives a rock its weight. */
function* rock(on: Sheet, rng: Rng): Generator<void, void> {
  const seed = seedFrom(rng);
  const SLANT = 0.72;
  yield* each(on, (x, y) => 0.4 * chanceOn(on, x, y, 5, 5, seed));
  yield* cover(on, rng, [5, 5], () => ({ turn: randRange(rng, 0.4, 1.2), long: randRange(rng, 0.5, 0.95), wide: randRange(rng, 0.25, 0.45), tone: randRange(rng, -0.65, 0.65), firm: 0.6, hairs: 0.15, bend: randRange(rng, -0.08, 0.08), soft: 0.6 }));
  for (let i = 0; i < 17; i++) {
    const [x, y, turn] = [rng() * on.wide, rng() * on.long, SLANT + randRange(rng, -0.16, 0.16)];
    const [tone, long, apart] = [rng() < 0.7 ? -0.6 : 0.6, randRange(rng, 0.3, 0.6), randRange(rng, 0.105, 0.13)];
    const lines = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < lines; k++) {
      const off = (k - lines / 2) * apart;
      lay(on, { x: x + off * Math.cos(turn), y: y - off * Math.sin(turn), turn: turn + randRange(rng, -0.06, 0.06), long: long * randRange(rng, 0.7, 1.1), wide: randRange(rng, 0.055, 0.08), tone, firm: 0.5, hairs: 0.06, soft: 0.95, seed: seedFrom(rng) });
    }
    yield;
  }
}

const LAYERS: Readonly<Record<PictureName, Picture>> = {
  wash: {
    wide: 2.5,
    long: 2.5,
    contrast: 0.45,
    // It is its patches that are wanted.
    parted: true,
    *paint(on, rng) {
      yield* each(on, (x, y) => 0.7 * chanceOn(on, x, y, 4, 4, 3) + 0.35 * chanceOn(on, x, y, 8, 8, 4));
      yield* cover(on, rng, [4, 4], () => ({ turn: randRange(rng, -0.9, 0.9), long: randRange(rng, 0.8, 1.3), wide: randRange(rng, 0.3, 0.5), tone: randRange(rng, -0.6, 0.6), firm: 0.5, hairs: 0.12, bend: randRange(rng, -0.1, 0.1), soft: 0.7 }));
    },
  },
  plaster: {
    wide: 2.5,
    long: 2.5,
    contrast: 0.34,
    *paint(on, rng) {
      yield* each(on, (x, y) => 0.28 * chanceOn(on, x, y, 4, 4, 6) + 0.2 * chanceOn(on, x, y, 9, 9, 7));
      yield* cover(on, rng, [6, 6], () => ({ turn: (rng() < 0.5 ? 1 : -1) * randRange(rng, 0.7, 1.4), long: randRange(rng, 0.5, 0.9), wide: randRange(rng, 0.2, 0.34), tone: randRange(rng, -0.5, 0.5), firm: 0.5, hairs: 0.1, bend: randRange(rng, -0.08, 0.08), soft: 0.95 }));
      yield* cover(on, rng, [5, 7], () => ({ turn: (rng() < 0.5 ? 1 : -1) * randRange(rng, 0.9, 1.5), long: randRange(rng, 0.35, 0.7), wide: randRange(rng, 0.08, 0.14), tone: randRange(rng, -0.45, 0.55), firm: 0.3, hairs: 0.2, bend: randRange(rng, -0.05, 0.05), soft: 0.7 }));
    },
  },
  brush: {
    wide: 1,
    long: 2,
    contrast: 0.42,
    *paint(on, rng) {
      for (let i = 0; i < 2; i++) yield* cover(on, rng, [10, 4], () => ({ turn: randRange(rng, -0.05, 0.05), long: randRange(rng, 0.6, 1.25), wide: randRange(rng, 0.09, 0.17), tone: randRange(rng, -0.6, 0.6), firm: 0.7, bend: randRange(rng, -0.015, 0.015), soft: 0.4 }));
    },
  },
  painted: { wide: 1, long: 3, contrast: 0.42, parted: true, paint: (on, rng) => boards(on, rng, false) },
  boards: { wide: 1, long: 3, contrast: 0.44, parted: true, paint: (on, rng) => boards(on, rng, true) },
  grain: { wide: 0.5, long: 2, contrast: 0.42, paint: (on, rng) => grain(on, rng, undefined, 1) },
  bark: { wide: 1, long: 1.6, contrast: 0.5, paint: bark },
  stone: { wide: 2, long: 1.2, contrast: 0.42, parted: true, paint: courses },
  brick: { wide: 1, long: 1, contrast: 0.45, parted: true, paint: bricks },
  tiles: { wide: 1, long: 1, contrast: 0.45, parted: true, paint: tiles },
  straw: {
    wide: 1,
    long: 1.5,
    contrast: 0.42,
    *paint(on, rng) {
      // It is bound in layers, each a little in the shade of the one above.
      yield* each(on, (x, y) => 0.4 * Math.cos((y / on.long) * TURN * 3 + 0.4 * chanceOn(on, x, y, 6, 3, 8)));
      for (let i = 0; i < 2; i++) yield* cover(on, rng, [24, 8], () => ({ turn: randRange(rng, -0.14, 0.14), long: randRange(rng, 0.22, 0.5), wide: randRange(rng, 0.02, 0.038), tone: randRange(rng, -0.75, 0.75), firm: 0.7, hairs: 0.05, bend: randRange(rng, -0.012, 0.012), soft: 0.6 }));
    },
  },
  cloth: { wide: 2, long: 2, contrast: 0.4, paint: cloth },
  rock: { wide: 2.5, long: 2.5, contrast: 0.42, paint: rock },
  dabs: {
    wide: 1.5,
    long: 1.5,
    contrast: 0.38,
    *paint(on, rng) {
      // Short and round, as leaves lie, each lit from above.
      for (let i = 0; i < 2; i++) yield* cover(on, rng, [13, 13], () => ({ turn: (rng() < 0.5 ? 1 : -1) * randRange(rng, 0.5, 1.2), long: randRange(rng, 0.13, 0.22), wide: randRange(rng, 0.08, 0.12), tone: randRange(rng, -0.6, 0.6), firm: 0.7, hairs: 0.08, bend: randRange(rng, -0.015, 0.015), soft: 0.6 }));
    },
  },
};

export const pictureOf = (name: PictureName): Picture => LAYERS[name];

/** Paints one of the pictures: its dots, row by row from the bottom. The same every time. */
export function* paintedPicture(name: PictureName): Generator<void, Uint8Array> {
  const { wide, long, contrast, parted, paint } = LAYERS[name];
  const on = sheet(wide, long);
  yield* paint(on, createRng(PICTURES.indexOf(name) + 100));
  if (!parted) yield* levelled(on);
  return evened(on, contrast);
}
