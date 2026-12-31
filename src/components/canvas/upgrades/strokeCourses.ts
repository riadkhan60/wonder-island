/** The strokes of what is laid in courses, one row on another: cut stone, bricks, and the tiles of a roof. */
import { randRange, type Rng } from "@/game/core/rng";
import { chanceOn, each, lay, smooth, type Sheet, type Stroke } from "./brush";

/** One stone, or one brick: its middle and how wide it is, in metres, and how light. */
interface Block {
  x: number;
  y: number;
  wide: number;
  tone: number;
}

/** How a wall is laid. */
interface Bond {
  rows: number;
  /** How far the corners of a block are rounded, and half as wide as the joint between two, in metres. */
  round: number;
  gap: number;
  /** How light the joint is, and how much the light catches the upper edge of a block. */
  joint: number;
  lit: number;
}

/** The nearest way from one place to another on a sheet that has no end. */
const nearest = (apart: number, long: number): number => apart - Math.round(apart / long) * long;

/** Strokes that go across the courses, all over a sheet. */
function* across(on: Sheet, rng: Rng, many: number, stroke: () => Pick<Stroke, "turn" | "long" | "wide">): Generator<void, void> {
  for (let i = 0; i < many; i++) {
    const { turn, long, wide } = stroke();
    lay(on, { x: rng() * on.wide, y: ((i + rng()) / many) * on.long * 2, turn: Math.PI / 2 + turn, long, wide, tone: randRange(rng, -0.4, 0.4), firm: 0.6, hairs: 0.2, soft: 0.5, seed: Math.floor(rng() * 1e6) });
    if (i % 6 === 5) yield;
  }
}

/** Gives each block its own tone and round edges, and leaves the joints between them. */
function* laid(on: Sheet, blocks: readonly (readonly Block[])[], { rows, round, gap, joint, lit }: Bond): Generator<void, void> {
  const high = on.long / rows;
  yield* each(on, (x, y, tone) => {
    const row = Math.min(rows - 1, Math.floor(y / high));
    const up = y - (row + 0.5) * high;
    let [out, block, aside] = [Infinity, blocks[row][0], 0];
    for (const one of blocks[row]) {
      const dx = nearest(x - one.x, on.wide);
      const [over, above] = [Math.abs(dx) - one.wide / 2 + gap + round, Math.abs(up) - high / 2 + gap + round];
      const far = Math.min(Math.max(over, above), 0) + Math.hypot(Math.max(over, 0), Math.max(above, 0)) - round;
      if (far < out) [out, block, aside] = [far, one, dx];
    }
    out += 0.004 * chanceOn(on, x, y, Math.round(on.wide * 9), Math.round(on.long * 9), 31);
    const between = smooth(-0.006, 0.008, out);
    const rim = 1 - smooth(0, 0.04, -out);
    const light = (up / high) * 1.6 - (aside / block.wide) * 0.8;
    return (tone + block.tone + 2 * lit * rim * light) * (1 - between) + joint * between;
  });
}

/** Cut stone: four rows of four blocks, none quite as long as the next. */
export function* courses(on: Sheet, rng: Rng): Generator<void, void> {
  const [ROWS, BLOCKS] = [4, 4];
  const blocks = Array.from({ length: ROWS }, (_, row) => {
    const cuts = Array.from({ length: BLOCKS }, (_, i) => ((i + (row % 2) * 0.5 + randRange(rng, -0.16, 0.16)) / BLOCKS) * on.wide);
    return cuts.map((from, i) => {
      const to = i + 1 < BLOCKS ? cuts[i + 1] : cuts[0] + on.wide;
      return { x: (from + to) / 2, y: 0, wide: to - from, tone: randRange(rng, -0.42, 0.42) };
    });
  });
  yield* across(on, rng, 70, () => ({ turn: randRange(rng, -0.5, 0.5), long: randRange(rng, 0.3, 0.6), wide: randRange(rng, 0.09, 0.17) }));
  yield* laid(on, blocks, { rows: ROWS, round: 0.03, gap: 0.011, joint: -1.5, lit: 0.26 });
}

/** Bricks: eight rows of four, each row half a brick further on than the one below, in light mortar. */
export function* bricks(on: Sheet, rng: Rng): Generator<void, void> {
  const [ROWS, BLOCKS] = [8, 4];
  const wide = on.wide / BLOCKS;
  const blocks = Array.from({ length: ROWS }, (_, row) => Array.from({ length: BLOCKS }, (_, i) => ({ x: (i + 0.5 + (row % 2) * 0.5) * wide, y: 0, wide, tone: randRange(rng, -0.55, 0.55) })));
  yield* across(on, rng, 110, () => ({ turn: randRange(rng, -0.2, 0.2), long: randRange(rng, 0.14, 0.3), wide: randRange(rng, 0.045, 0.085) }));
  yield* laid(on, blocks, { rows: ROWS, round: 0.018, gap: 0.007, joint: 1.35, lit: 0.2 });
}

/** Tiles: four rows of four with a round lower edge, each row lying over the one below and throwing its shade on it. */
export function* tiles(on: Sheet, rng: Rng): Generator<void, void> {
  const [ROWS, BLOCKS] = [4, 4];
  const [high, wide] = [on.long / ROWS, on.wide / BLOCKS];
  const tones = Array.from({ length: ROWS * BLOCKS }, () => randRange(rng, -0.4, 0.4));
  yield* across(on, rng, 90, () => ({ turn: Math.PI / 2 + randRange(rng, -0.2, 0.2), long: randRange(rng, 0.16, 0.32), wide: randRange(rng, 0.055, 0.1) }));
  yield* each(on, (x, y, tone) => {
    // The uppermost tile that reaches down to here is the one that is seen.
    for (let row = Math.floor(y / high) + 1; ; row--) {
      const shift = (((row % 2) + 2) % 2) * 0.5;
      const i = Math.floor(x / wide - shift);
      const aside = (x - (i + 0.5 + shift) * wide) / (wide / 2);
      const up = y - (row * high - 0.055 + 0.075 * (1 - Math.sqrt(Math.max(0, 1 - 0.96 * aside * aside))));
      if (up < 0) continue;
      const own = tones[(((row % ROWS) + ROWS) % ROWS) * BLOCKS + (((i % BLOCKS) + BLOCKS) % BLOCKS)];
      const side = 1 - smooth(0.004, 0.014, (1 - Math.abs(aside)) * (wide / 2));
      const edge = 1 - smooth(0.004, 0.02, up);
      const shade = smooth(high * 0.72, high * 1.12, up);
      return (tone + own + 0.34 * (1 - smooth(0.02, 0.12, up)) - 0.35 * (up / high)) * (1 - 0.7 * Math.max(side, edge)) - 1.1 * side - 1.25 * edge - 0.75 * shade;
    }
  });
}
