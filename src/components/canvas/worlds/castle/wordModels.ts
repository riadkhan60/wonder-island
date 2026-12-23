/**
 * Everything that is read in the castle, as things of the scene: the letters
 * on the stones of the moat, Percy's banners, the pictures of the tapestry,
 * the books of the library, and the leaves of the sleepy windows. All of it
 * is drawn in one batch and in its own light, so that a word is as plain in
 * the shade of the hall as it is out on the bridge.
 *
 * A thing is known by its look, such as `banner:cat` or `tale:hat:3`, and
 * `buildLook` makes the model for any of them. Each looks along +z.
 */
import * as THREE from "three";
import { reachOf, written } from "@/game/logic/lettering";
import { layersOf, withinCard, type Layer } from "@/game/world/castle/drawing";
import { WORD_ART, pictureOf } from "@/game/world/castle/pictures";
import { storyPictureOf } from "@/game/world/castle/storyPictures";
import { SHUTTER } from "../../world/shutterModel";
import { at, box, heartShape, insideOut, moonShape, paint, starShape } from "../../lib/geometry";
import { nameBoard } from "./castleModels";
import { CLOTH, ROOF, TIMBER } from "./palette";
import { LIFT, layered, pictureCard } from "./pictureModel";
import { writing } from "./signs";

type Geo = THREE.BufferGeometry;

export type Look =
  /** Letters on their plate, for a stone; and the same letters bare, for the board on the far bank. */
  | `stone:${string}`
  | `part:${string}`
  /** The picture of a word in a gold frame. */
  | `card:${string}`
  /** A banner with a word and its picture, and a small one with a letter. */
  | `banner:${string}`
  | `flag:${string}`
  /** One of the flags that go up for the Royal Orders, counted from 0. */
  | `pennant:${number}`
  /** One picture of a story. */
  | `tale:${string}:${number}`
  | `book:${string}`
  /** The whole alphabet, for the edge of the shelf. */
  | "alphabet"
  /** A shutter's leaf with half a word, what is behind both leaves, and the board with the whole word. */
  | `leaf:${string}:${"left" | "right"}`
  | `view:${string}`
  | `name:${string}`
  /** The arrow that helps, and the gold edge round what is picked out. */
  | "pointer"
  | `halo:${"stone" | "banner" | "flag" | "tale" | "book" | "gap"}`;

/** The plate on a stone: just inside the stone's flat top. */
export const STONE_LETTERS = { radius: 0.7, most: 1.2 } as const;
/** Banners, measured from the rod they hang by. */
export const BANNER = { wide: 1.7, high: 2.4, picture: 1.24, most: 0.52 } as const;
export const FLAG = { wide: 1.2, high: 1.5, letter: 1.05 } as const;
export const ORDER_FLAG = { long: 2.1, high: 1.3 } as const;
export const CARD = { wide: 2.2 } as const;
export const TALE = { wide: 2.06 } as const;
export const BOOK = { wide: 1.25, high: 1.5, thick: 0.24, most: 0.46 } as const;
/** The strip with the alphabet, its middle at the origin. */
export const ALPHABET = { wide: 7.7, high: 0.42, letter: 0.33 } as const;
/** A leaf of the shutters, from its hinge to the middle of the window. */
export const LEAF = { wide: SHUTTER.half - 0.008, low: SHUTTER.low + 0.006, high: SHUTTER.high - 0.006, thick: 0.03 } as const;
/** The letters on the board on the far bank. */
export const PART_SIZE = 0.6;

const GLOW = "#ffd23f";
/** Half the width of a stroke, for letters whose box is one high. */
const WEIGHT = 0.068;
/** How far one flat thing stands in front of the next. */
const STEP = 0.004;

// ---------------------------------------------------------------------------
// Flat shapes
// ---------------------------------------------------------------------------

/** Shapes given in metres, with y up, one in front of the other from `z` on. */
const flat = (shapes: readonly { colour: string; points: readonly number[] }[], z = 0, lift = STEP): Geo => layered(shapes, (x, y) => [x, y], lift).translate(0, 0, z);

const round = (colour: string, radius: number, sides = 20): Layer => ({
  colour,
  points: Array.from({ length: sides }, (_, i) => (i / sides) * Math.PI * 2).flatMap((a) => [Math.cos(a) * radius, Math.sin(a) * radius]),
});

const oblong = (colour: string, left: number, bottom: number, right: number, top: number): Layer => ({ colour, points: [left, bottom, right, bottom, right, top, left, top] });

/** A cloth that hangs from y = 0, with two tips; `inset` is how far inside the whole cloth it stays. */
const cloth = (colour: string, wide: number, high: number, inset = 0): Layer => {
  const half = wide / 2 - inset;
  const notch = wide * 0.2;
  return { colour, points: [-half, -inset, -half, -high + inset * 1.8, 0, -high + notch + inset * 0.8, half, -high + inset * 1.8, half, -inset] };
};

/** The largest size, up to `most`, that a word fits in at `room` wide. */
const fitted = (word: string, room: number, most: number): number => Math.min(most, room / (written(word).width + 2 * WEIGHT));

/** The largest size, up to `most`, at which every stroke of some letters lies inside a round of this radius, set in its middle. */
function fittedRound(letters: string, radius: number, most: number): number {
  const { top, bottom } = reachOf(letters);
  const points = written(letters).letters.flatMap((l) => l.strokes.flat());
  const far = Math.max(...points.map(([x, y]) => Math.hypot(x, y - (top + bottom) / 2)));
  return Math.min(most, radius / (far + WEIGHT));
}

/** A word in ink on a line that is `y` high, its middle at `x`: words side by side stand on the same line, whatever their letters are. */
const inked = (word: string, size: number, y: number, z: number, x = 0): Geo => at(writing(word, size, size * WEIGHT, CLOTH.ink), { p: [x, y, z] });

/** Joins parts for the batch: where each corner is and its colour, by an index. */
function batched(parts: readonly Geo[]): Geo {
  const corners = parts.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(corners * 3);
  const color = new Float32Array(corners * 3);
  const index: number[] = [];
  let first = 0;
  for (const g of parts) {
    position.set(g.attributes.position.array, first * 3);
    color.set(g.attributes.color.array, first * 3);
    const count = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index.push(first + g.index.getX(i));
    else for (let i = 0; i < count; i++) index.push(first + i);
    first += count;
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(position, 3));
  joined.setAttribute("color", new THREE.BufferAttribute(color, 3));
  joined.setIndex(index);
  return joined;
}

// ---------------------------------------------------------------------------
// The models
// ---------------------------------------------------------------------------

function buildStoneLetters(letters: string): Geo[] {
  const { radius, most } = STONE_LETTERS;
  const { top, bottom } = reachOf(letters);
  const size = fittedRound(letters, radius - 0.06, most);
  return [flat([round(ROOF.gold, radius), round(CLOTH.cream, radius - 0.05)]), inked(letters, size, (-size * (top + bottom)) / 2, STEP * 2)];
}

/** A picture in a frame, its middle at the origin. */
function framed(picture: ReturnType<typeof pictureOf>, wide: number, edge: string, rim = 0.09): Geo[] {
  return [pictureCard({ tone: edge, layers: [] }, wide), at(pictureCard(picture, wide - 2 * rim), { p: [0, 0, STEP] })];
}

function buildBanner(word: string): Geo[] {
  const { wide, high, picture, most } = BANNER;
  const size = fitted(word, wide - 0.3, most);
  return [
    flat([cloth(CLOTH.rose, wide, high), cloth(CLOTH.cream, wide, high, 0.08), oblong(TIMBER.dark, -wide / 2 - 0.08, -0.045, wide / 2 + 0.08, 0.045)]),
    at(pictureCard(pictureOf(word), picture), { p: [0, -0.16 - picture / 2, STEP * 3] }),
    inked(word, size, -1.66, STEP * 3),
  ];
}

function buildFlag(letters: string): Geo[] {
  const { wide, high, letter } = FLAG;
  return [flat([cloth(CLOTH.rose, wide, high), cloth(CLOTH.cream, wide, high, 0.08), oblong(TIMBER.dark, -wide / 2 - 0.08, -0.045, wide / 2 + 0.08, 0.045)]), inked(letters, fitted(letters, wide - 0.3, letter), -0.67, STEP * 3)];
}

/** What is on the flags: they differ in more than their color. */
const CROWN = [-0.34, -0.24, 0.34, -0.24, 0.42, 0.26, 0.17, 0.02, 0, 0.36, -0.17, 0.02, -0.42, 0.26];
const SIGNS: readonly { cloth: string; points: () => readonly number[] }[] = [
  { cloth: CLOTH.plum, points: () => CROWN },
  { cloth: CLOTH.rose, points: () => outline(heartShape(0.72)) },
  { cloth: CLOTH.sky, points: () => outline(starShape(0.4, 0.18)) },
  { cloth: CLOTH.moss, points: () => outline(moonShape(0.42, 0.36, "left")) },
];
const outline = (shape: THREE.Shape): number[] => shape.getPoints(5).flatMap((p) => [p.x, p.y]);

/** A flag with two tips that flies from its pole towards +x, its upper corner by the pole at the origin, the same from both sides. */
function buildPennant(which: number): Geo[] {
  const { long, high } = ORDER_FLAG;
  const { cloth: colour, points } = SIGNS[which % SIGNS.length];
  const tails = (tone: string, inset: number): Layer => ({ colour: tone, points: [0.05, -inset, 0.05, -high + inset, long - inset * 2.2, -high + inset, long * 0.8 - inset, -high / 2, long - inset * 2.2, -inset] });
  const face = () => flat([tails(ROOF.gold, 0), tails(colour, 0.07), { colour: CLOTH.cream, points: middled(points(), long * 0.41, -high / 2) }]);
  // Turned about its own middle, the back has the two tips at the right end again only when it is mirrored: its corners are moved over and go round the other way.
  const back = face();
  const spots = back.attributes.position;
  for (let i = 0; i < spots.count; i++) spots.setZ(i, -spots.getZ(i) - STEP / 2);
  return [face(), insideOut(back)];
}

/** Points moved so that the middle of what they go round is at (x, y). */
function middled(points: readonly number[], x: number, y: number): number[] {
  const [xs, ys] = [points.filter((_, i) => i % 2 === 0), points.filter((_, i) => i % 2 === 1)];
  const middle = (all: readonly number[]) => (Math.min(...all) + Math.max(...all)) / 2;
  return points.map((p, i) => (i % 2 === 0 ? p - middle(xs) + x : p - middle(ys) + y));
}

const COVERS = [CLOTH.plum, CLOTH.rose, CLOTH.moss, CLOTH.sky, CLOTH.coral] as const;
/** The colour of a book tells nothing: it goes by all the letters of its word together. */
const coverOf = (word: string): string => COVERS[[...word].reduce((sum, letter, i) => sum + letter.charCodeAt(0) * (3 * i + 1), 0) % COVERS.length];
const darker = (colour: string): string => `#${new THREE.Color(colour).multiplyScalar(0.62).getHexString()}`;

/** A book that stands on the middle of its foot with its cover to the front, its spine to the left. */
function buildBook(word: string): Geo[] {
  const { wide, high, thick, most } = BOOK;
  const [half, front] = [wide / 2, thick / 2];
  const cover = coverOf(word);
  const size = fitted(word, wide - 0.34, most);
  const middle = high * 0.55;
  return [
    // The pages between two boards; the spine joins them.
    paint(at(box(wide - 0.08, high - 0.07, thick - 0.06), { p: [0, high / 2, 0] }), "#f6e9cb"),
    paint(at(box(wide, high, 0.03), { p: [0, high / 2, -front + 0.015] }), darker(cover)),
    paint(at(box(wide, high, 0.03), { p: [0, high / 2, front - 0.015] }), darker(cover)),
    paint(at(box(0.05, high, thick), { p: [-half + 0.025, high / 2, 0] }), darker(cover)),
    flat(
      [
        oblong(cover, -half + 0.11, 0.02, half - 0.02, high - 0.02),
        ...[0.09, high - 0.13].map((y) => oblong(ROOF.gold, -half + 0.18, y, half - 0.09, y + 0.04)),
        oblong(ROOF.gold, -half + 0.13, middle - 0.36, half - 0.04, middle + 0.36),
        oblong(CLOTH.cream, -half + 0.15, middle - 0.33, half - 0.06, middle + 0.33),
      ],
      front + STEP / 2,
    ),
    inked(word, size, middle, front + STEP * 5, 0.045),
  ];
}

/** Every letter in the middle of a place of its own, all on one line, so that it can be seen at a glance which comes before which. */
function buildAlphabet(): Geo[] {
  const { wide, high, letter } = ALPHABET;
  const letters = [..."abcdefghijklmnopqrstuvwxyz"];
  const each = (wide - 0.12) / letters.length;
  return [
    flat([oblong(ROOF.gold, -wide / 2, -high / 2, wide / 2, high / 2), oblong(CLOTH.cream, -wide / 2 + 0.03, -high / 2 + 0.03, wide / 2 - 0.03, high / 2 - 0.03)]),
    ...letters.map((one, i) => inked(one, letter, 0, STEP * 3, (i - (letters.length - 1) / 2) * each)),
  ];
}

/** Half a word on a leaf that hangs by its hinge at x = 0, written on both sides of it. */
function buildLeaf(word: string, side: "left" | "right"): Geo[] {
  const { wide, low, high, thick } = LEAF;
  const way = side === "left" ? 1 : -1;
  const middle: [number, number] = [(way * wide) / 2, (low + high) / 2];
  const [w, h] = [wide / 2, (high - low) / 2];
  const size = fitted(word, wide - 0.07, 0.25);
  const face = (): Geo[] => [
    flat(
      [
        oblong(CLOTH.moss, -w + 0.018, -h + 0.018, w - 0.018, h - 0.018),
        // Slats over and under the label.
        ...[-1, 1].flatMap((k) => [0.185, 0.235].map((y) => oblong(darker(CLOTH.moss), -w + 0.05, k * y - 0.01, w - 0.05, k * y + 0.01))),
        oblong(CLOTH.cream, -w + 0.02, -0.15, w - 0.02, 0.15),
      ],
      thick / 2 + 0.001,
      0.0015,
    ),
    inked(word, size, 0, thick / 2 + 0.012),
  ];
  return [
    at(paint(box(wide, high - low, thick), darker(CLOTH.moss)), { p: [middle[0], middle[1], 0] }),
    ...face().map((g) => at(g, { p: [middle[0], middle[1], 0] })),
    ...face().map((g) => at(g, { p: [middle[0], middle[1], 0], r: [0, Math.PI, 0] })),
  ];
}

/** What is behind the shutters: the picture in the middle of the window, with its sky and its ground going on to either side. */
function buildView(word: string): Geo[] {
  const { half, low, high } = SHUTTER;
  const tall = high - low;
  const { tone } = pictureOf(word);
  const layers = withinCard(layersOf(WORD_ART[word], WORD_ART), 0);
  const across = (x: number) => (x < 0.01 ? -half : x > 99.99 ? half : (x / 100 - 0.5) * tall);
  return [
    at(paint(new THREE.PlaneGeometry(half * 2, tall), tone), { p: [0, (low + high) / 2, 0] }),
    layered(layers, (x, y) => [across(x), high - (y / 100) * tall], LIFT * tall).translate(0, 0, LIFT),
  ];
}

const ARROW = [0, 0, 0.42, 0.45, 0.17, 0.45, 0.17, 0.95, -0.17, 0.95, -0.17, 0.45, -0.42, 0.45];
const ARROW_EDGE = [0, -0.1, 0.58, 0.52, 0.25, 0.52, 0.25, 1.03, -0.25, 1.03, -0.25, 0.52, -0.58, 0.52];

const HALOS: Readonly<Record<string, () => Layer>> = {
  stone: () => round(GLOW, STONE_LETTERS.radius + 0.13),
  banner: () => ({ ...cloth(GLOW, BANNER.wide + 0.26, BANNER.high + 0.24), colour: GLOW }),
  flag: () => ({ ...cloth(GLOW, FLAG.wide + 0.24, FLAG.high + 0.22), colour: GLOW }),
  tale: () => oblong(GLOW, -TALE.wide / 2 - 0.1, -TALE.wide / 2 - 0.1, TALE.wide / 2 + 0.1, TALE.wide / 2 + 0.1),
  book: () => oblong(GLOW, -BOOK.wide / 2 - 0.1, -0.08, BOOK.wide / 2 + 0.1, BOOK.high + 0.1),
  // A bright line between two books.
  gap: () => oblong(GLOW, -0.09, 0, 0.09, BOOK.high + 0.14),
};

function partsOf(kind: string, name: string, more: string | undefined): Geo[] {
  switch (kind) {
    case "stone":
      return buildStoneLetters(name);
    case "part":
      return [inked(name, PART_SIZE, 0, 0)];
    case "card":
      return framed(pictureOf(name), CARD.wide, ROOF.gold);
    case "banner":
      return buildBanner(name);
    case "flag":
      return buildFlag(name);
    case "pennant":
      return buildPennant(Number(name));
    case "tale":
      return framed(storyPictureOf(name, Number(more)), TALE.wide, CLOTH.cream, 0.07);
    case "book":
      return buildBook(name);
    case "alphabet":
      return buildAlphabet();
    case "leaf":
      return buildLeaf(name, more as "left" | "right");
    case "view":
      return buildView(name);
    case "name":
      return [nameBoard(name, 0.25)];
    case "pointer":
      return [flat([{ colour: "#8a5a10", points: ARROW_EDGE }, { colour: GLOW, points: ARROW }], 0, 0.01)];
    case "halo":
      return [flat([HALOS[name]()])];
    default:
      throw new Error(`Nothing in the castle looks like ${kind}`);
  }
}

/** The model of anything that is read in the castle, ready for the batch. */
export function buildLook(look: Look): Geo {
  const [kind, name = "", more] = look.split(":");
  return batched(partsOf(kind, name, more));
}
