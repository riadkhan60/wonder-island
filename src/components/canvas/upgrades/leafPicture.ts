/**
 * The pictures the leaves of trees are cut from, worked out here and nowhere
 * drawn: clusters of small rounded leaves and a tuft of needles for the cards
 * that stand on a crown, and leaves over leaves without end for the crown
 * itself. A picture says how light a leaf is and where there is one; its
 * colour is that of the tree.
 */
import { createRng, randRange } from "@/game/core/rng";

/** A picture in one of its sizes, row by row from the bottom. */
export interface Level {
  data: Uint8Array;
  width: number;
  height: number;
}

/** The tone, from 0 to 255, of a leaf that is just as light as its crown. */
export const TONE = 160;

/** So many clusters stand side by side in the picture of the cards, the last of them of needles. */
export const CLUSTERS = 4;
export const NEEDLES = CLUSTERS - 1;
/** How many dots wide and high each is. */
export const CELL = 128;
/** Whatever is there by less than this is cut away. */
export const CUT = 0.42;

const SIN = Math.sqrt(3) / 2;
/**
 * A card has three even sides: its corners, seen from its middle, all one
 * away from it. A round cluster fills it as well as a card with four, with
 * half as many triangles.
 */
export const CARD = [
  [0, 1],
  [-SIN, -0.5],
  [SIN, -0.5],
] as const;

/** Clear all round a card within its cell, as a share of the cell: clusters side by side keep out of each other however small they are drawn. */
const MARGIN = 1 / 16;
/** How much of a cell is as long as from the middle of a card to a corner. */
export const CARD_IN_CELL = (1 - 2 * MARGIN) / (2 * SIN);
/** Where in its cell a spot of a card lies, from 0 to 1 both ways. */
export const inCell = (x: number, y: number): [number, number] => [0.5 + x * CARD_IN_CELL, MARGIN + (y + 0.5) * CARD_IN_CELL];

/** The leaves painted on a crown go on again after so many dots. */
export const COAT = 256;
/** So many leaves lie on it both ways. */
const COAT_LEAVES = 10;

/** A leaf from its stalk to its tip: where, which way, how long and half as wide as it is, in dots, and how light. */
interface Leaf {
  x: number;
  y: number;
  turn: number;
  long: number;
  wide: number;
  tone: number;
}

/** What is painted on: how light each dot is, and how much of it is covered. */
interface Sheet {
  size: number;
  tones: Float32Array;
  there: Float32Array;
  /** Whether what goes over one edge comes in at the other. */
  endless: boolean;
}

const sheet = (size: number, endless: boolean, ground = 0): Sheet => ({
  size,
  tones: new Float32Array(size * size).fill(ground),
  there: new Float32Array(size * size).fill(ground ? 1 : 0),
  endless,
});

/** No shade makes a dot deeper than this. */
const DEEPEST = 0.52;

const between = (least: number, value: number, most: number) => Math.min(most, Math.max(least, value));

/** Half the width of a leaf along its length, both from 0 to 1: round at the stalk, and drawn out softly to the tip. */
const outline = (along: number) => (along <= 0 || along >= 1 ? 0 : Math.sin(Math.PI * along ** 0.84) ** 0.62);

/**
 * Lays a leaf over what is there: lighter towards its tip, with a rib and one
 * half a little lighter than the other, and a soft shade on whatever lies
 * under its edge.
 */
function lay({ size, tones, there, endless }: Sheet, leaf: Leaf, shade: number): void {
  const [cos, sin] = [Math.cos(leaf.turn), Math.sin(leaf.turn)];
  const soft = leaf.wide * 0.6;
  const reach = leaf.wide + soft;
  const [endX, endY] = [leaf.x + cos * leaf.long, leaf.y + sin * leaf.long];
  const left = Math.floor(Math.min(leaf.x, endX) - reach);
  const right = Math.ceil(Math.max(leaf.x, endX) + reach);
  const top = Math.ceil(Math.max(leaf.y, endY) + reach);
  for (let y = Math.floor(Math.min(leaf.y, endY) - reach); y < top; y++) {
    if (!endless && (y < 0 || y >= size)) continue;
    for (let x = left; x < right; x++) {
      if (!endless && (x < 0 || x >= size)) continue;
      const [dx, dy] = [x + 0.5 - leaf.x, y + 0.5 - leaf.y];
      const along = (dx * cos + dy * sin) / leaf.long;
      const aside = (dy * cos - dx * sin) / leaf.wide;
      // How far within the leaf, in dots; less than nothing outside it.
      const deep =
        along > 0 && along < 1 ? (outline(along) - Math.abs(aside)) * leaf.wide : -Math.hypot((along <= 0 ? along : along - 1) * leaf.long, aside * leaf.wide);
      if (deep <= -soft) continue;
      const at = ((y + size) % size) * size + ((x + size) % size);
      if (deep < 0) tones[at] += Math.min(0, DEEPEST - tones[at]) * shade * (1 + deep / soft) ** 2;
      const on = between(0, deep + 0.5, 1);
      if (on === 0) continue;
      const rib = Math.max(0, 1 - Math.abs(aside) / 0.09) * (1 - along);
      const tone = leaf.tone * (0.86 + 0.24 * along) * (aside > 0 ? 1.035 : 0.965) * (1 + 0.1 * rib);
      // What is only partly there has the tone of the leaf all the same.
      const over = on + there[at] * (1 - on);
      tones[at] = (tone * on + tones[at] * there[at] * (1 - on)) / over;
      there[at] = over;
    }
  }
}

/** From the middle of a card to a corner, in dots. */
const UNIT = CARD_IN_CELL * CELL;

/** How far a spot of a card lies within its three sides, measured like its corners. */
const within = (x: number, y: number) => Math.min(0.5 + y, 0.5 - SIN * x - y / 2, 0.5 + SIN * x - y / 2);

/** A leaf measured like the corners of its card, cut shorter and moved in until it lies wholly within the card. */
function fitted({ x, y, turn, long, wide, tone }: Leaf): Leaf {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const free = (scale: number) =>
    [0.2, 0.4, 0.6, 0.8, 1].every((along) =>
      [-1, 1].every((side) => {
        const aside = outline(along) * side * wide * scale;
        return within(x * scale + (cos * along * long - sin * aside / scale) * scale, y * scale + (sin * along * long + (cos * aside) / scale) * scale) > 0.02;
      }),
    );
  let scale = 1;
  while (scale > 0.4 && !free(scale)) scale -= 0.02;
  return { x: x * scale, y: y * scale, turn, long: long * scale, wide: wide * scale, tone };
}

/** One of the leaves that grow outwards from a stalk: which way from it, how far off it starts, and how much its own way may differ. */
const grown = (rng: () => number, stalk: readonly [number, number], turn: number, off: number, bend: number, long: number, wide: number, tone: number): Leaf => ({
  x: stalk[0] + Math.cos(turn) * off,
  y: stalk[1] + Math.sin(turn) * off,
  turn: turn + randRange(rng, -bend, bend),
  long,
  wide,
  tone,
});

/** The leaves of a cluster from the undermost up: large ones that reach out to all sides, and over them smaller, lighter ones about the middle. */
function rosette(rng: () => number, large: number, small: number): Leaf[] {
  const start = rng() * Math.PI * 2;
  const round = (i: number, many: number) => start + (i / many) * Math.PI * 2 + randRange(rng, -0.2, 0.2);
  return [
    ...Array.from({ length: large }, (_, i) =>
      grown(rng, [0, 0], round(i, large), randRange(rng, 0.16, 0.26), 0.35, randRange(rng, 0.5, 0.62), randRange(rng, 0.19, 0.225), randRange(rng, 0.8, 0.92)),
    ),
    ...Array.from({ length: small }, (_, i) =>
      grown(rng, [0, 0], round(i + 0.5, small), randRange(rng, 0.03, 0.15), 0.55, randRange(rng, 0.37, 0.45), randRange(rng, 0.14, 0.17), randRange(rng, 0.98, 1.12)),
    ),
    grown(rng, [0, 0], rng() * Math.PI * 2, -0.14, 0.5, 0.4, 0.155, 1.14),
  ];
}

/** The end of a twig, whose leaves all grow from its foot at the side of the card: longer ones like the fingers of a hand, and shorter ones over them. */
function spray(rng: () => number): Leaf[] {
  const foot = [0, -0.4] as const;
  const fan = (i: number, many: number, wide: number) => Math.PI / 2 + ((i / (many - 1)) * 2 - 1) * wide;
  const order = [0, 6, 1, 5, 2, 4, 3];
  return [
    ...order.map((i) => grown(rng, foot, fan(i, 7, 1.5), randRange(rng, 0.12, 0.34), 0.2, randRange(rng, 0.56, 0.7), randRange(rng, 0.19, 0.22), randRange(rng, 0.8, 0.94))),
    ...[0, 4, 1, 3, 2].map((i) => grown(rng, foot, fan(i, 5, 1.15), randRange(rng, 0.0, 0.22), 0.3, randRange(rng, 0.42, 0.52), randRange(rng, 0.15, 0.175), randRange(rng, 0.98, 1.14))),
  ];
}

/** Needles that hang from the top of the card like the hair of a brush, the undermost and longest first. */
const tuft = (rng: () => number): Leaf[] =>
  Array.from({ length: 24 }, (_, i) => {
    const side = ((i * 7) % 24) / 11.5 - 1;
    const row = Math.floor(i / 8);
    return {
      x: side * 0.17,
      y: 0.7 - row * 0.2 - rng() * 0.06,
      turn: -Math.PI / 2 + side * 0.72 + randRange(rng, -0.1, 0.1),
      long: randRange(rng, 0.85, 1.05) - Math.abs(side) * 0.1,
      wide: 0.095,
      tone: 0.82 + row * 0.12 + rng() * 0.08,
    };
  });

/** The leaves of each cluster, one after the other from the undermost up. */
const PLANTED: readonly ((rng: () => number) => Leaf[])[] = [(rng) => rosette(rng, 8, 5), spray, (rng) => rosette(rng, 7, 6), tuft];

/** Spreads the tones of what is there out into the clear dots, so that whatever is mixed with those keeps the colour of leaves. */
function bleed({ size, tones, there }: Sheet): void {
  let edge: number[] = [];
  const known = there.map((share) => (share > 0 ? 1 : 0));
  known.forEach((is, at) => {
    if (is) edge.push(at);
  });
  while (edge.length > 0) {
    const next: number[] = [];
    for (const at of edge) {
      const [x, y] = [at % size, Math.floor(at / size)];
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const to = ny * size + nx;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || known[to]) continue;
        known[to] = 1;
        tones[to] = tones[at];
        next.push(to);
      }
    }
    edge = next;
  }
}

/** Makes the tones as light as the crown on the whole. */
function balance({ tones, there }: Sheet): void {
  let [sum, all] = [0, 0];
  tones.forEach((tone, at) => {
    sum += tone * there[at];
    all += there[at];
  });
  tones.forEach((tone, at) => {
    tones[at] = (tone * all) / sum;
  });
}

const toByte = (value: number) => between(0, Math.round(value), 255);

/** The same picture of the clusters at half the size, each made just so much fuller that as much of it is there after the cut. */
function smaller({ data, width, height }: Level, shares: readonly number[]): Level {
  const [wide, high] = [width / 2, height / 2];
  const tones = new Float32Array(wide * high);
  const there = new Float32Array(wide * high);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const at = y * wide + x;
      for (const from of [(y * 2 * width + x * 2) * 2, (y * 2 * width + x * 2 + 1) * 2, ((y * 2 + 1) * width + x * 2) * 2, ((y * 2 + 1) * width + x * 2 + 1) * 2]) {
        tones[at] += data[from] / 4;
        there[at] += data[from + 1] / 4;
      }
    }
  }
  const small = new Uint8Array(wide * high * 2);
  shares.forEach((share, cluster) => {
    const own: number[] = [];
    for (let y = 0; y < high; y++) for (let x = 0; x < high; x++) own.push(there[y * wide + cluster * high + x]);
    own.sort((a, b) => b - a);
    // The last dot that is still to be seen comes to lie just above the cut.
    const last = own[between(1, Math.round(share * own.length), own.length) - 1];
    const fuller = (CUT * 255 + 1.5) / Math.max(last, 1);
    for (let y = 0; y < high; y++) {
      for (let x = 0; x < high; x++) {
        const at = y * wide + cluster * high + x;
        small[at * 2] = toByte(tones[at]);
        small[at * 2 + 1] = toByte(there[at] * fuller);
      }
    }
  });
  return { data: small, width: wide, height: high };
}

/** The picture of the clusters in all its sizes: first the tone of each dot, then how much of a leaf is there. */
export function* leafCards(): Generator<void, Level[]> {
  const data = new Uint8Array(CELL * CELL * CLUSTERS * 2);
  const shares: number[] = [];
  for (let cluster = 0; cluster < CLUSTERS; cluster++) {
    const rng = createRng(511 + cluster * 83);
    const page = sheet(CELL, false);
    for (const leaf of PLANTED[cluster](rng)) {
      const { x, y, turn, long, wide, tone } = fitted(leaf);
      const [u, v] = inCell(x, y);
      lay(page, { x: u * CELL, y: v * CELL, turn, long: long * UNIT, wide: wide * UNIT, tone }, 0.26);
      yield;
    }
    balance(page);
    bleed(page);
    let seen = 0;
    page.tones.forEach((tone, at) => {
      const to = (Math.floor(at / CELL) * CELL * CLUSTERS + cluster * CELL + (at % CELL)) * 2;
      data[to] = toByte(tone * TONE);
      data[to + 1] = toByte(page.there[at] * 255);
      if (data[to + 1] > CUT * 255) seen++;
    });
    shares.push(seen / (CELL * CELL));
    yield;
  }
  const levels: Level[] = [{ data, width: CELL * CLUSTERS, height: CELL }];
  while (levels[levels.length - 1].height > 4) {
    levels.push(smaller(levels[levels.length - 1], shares));
    yield;
  }
  return levels;
}

/** Leaves over leaves without end, in all sizes down to a single dot: only the tone of each dot, as there are leaves everywhere. */
export function* leafCoat(): Generator<void, Level[]> {
  const rng = createRng(77);
  const page = sheet(COAT, true, 0.62);
  const apart = COAT / COAT_LEAVES;
  const leaves: Leaf[] = Array.from({ length: COAT_LEAVES ** 2 }, (_, i) => {
    const long = apart * randRange(rng, 1.75, 2.3);
    return {
      x: ((i % COAT_LEAVES) + rng() * 0.9) * apart,
      y: (Math.floor(i / COAT_LEAVES) + rng() * 0.9) * apart,
      turn: -Math.PI / 2 + randRange(rng, -1.3, 1.3),
      long,
      wide: long * randRange(rng, 0.36, 0.44),
      tone: randRange(rng, 0.78, 1.14),
    };
  });
  // The lighter ones lie on top, more or less.
  leaves.sort((a, b) => Math.round((a.tone - b.tone) * 5));
  for (const leaf of leaves) {
    lay(page, leaf, 0.34);
    yield;
  }
  balance(page);
  const levels: Level[] = [{ data: Uint8Array.from(page.tones, (tone) => toByte(tone * TONE)), width: COAT, height: COAT }];
  while (levels[levels.length - 1].width > 1) {
    const { data, width } = levels[levels.length - 1];
    const wide = width / 2;
    const small = new Uint8Array(wide * wide);
    small.forEach((_, at) => {
      const from = Math.floor(at / wide) * 2 * width + (at % wide) * 2;
      small[at] = toByte((data[from] + data[from + 1] + data[from + width] + data[from + width + 1]) / 4);
    });
    levels.push({ data: small, width: wide, height: wide });
    yield;
  }
  return levels;
}
