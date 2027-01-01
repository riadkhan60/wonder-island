/**
 * The colours of Storybook Castle: a long golden afternoon. Honey-coloured
 * stone under plum and moss-green roofs, gold on every tip, a mown course in
 * two greens, and a sky that warms towards the edge of the sea. It is painted
 * as a picture book is: few colours, each one clear.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#5e96d2",
  middle: "#b4d4ea",
  horizon: "#fdebc8",
  sun: "#ffe19a",
} as const;

export const LIGHT = {
  sun: "#ffe9bd",
  skyBounce: "#dbe5ff",
  // Light thrown back up by honey stone and long grass.
  groundBounce: "#dccf98",
} as const;

export const GROUND = {
  /** The grass of the park, deeper in drifts, sun-dried in others, and the shade on it. */
  grass: "#9ac262",
  grassDeep: "#78a853",
  grassShade: "#5d8a4e",
  dry: "#d2cd7c",
  /** The lawn inside the walls. */
  lawn: "#a8d06c",
  lawnDeep: "#8fbd5e",
  /** Mown grass: under the course of the Gallop, and the riding meadow. */
  mown: "#b6d876",
  mownDark: "#9cc665",
  /** Dug soil in the kitchen garden. */
  soil: "#94694a",
  /** The banks of the moat and the brooks: rushes, then mud, then the green bed. */
  bank: "#7aa552",
  mud: "#a18b61",
  moatBed: "#4b8a78",
  /** The shore. */
  sand: "#f1dfb2",
  wetSand: "#ceb587",
  seaBed: "#3d87ae",
} as const;

export const WATER = { shallow: "#93d2bb", deep: "#2c7f9f", foam: "#fffdf3" } as const;
/** The brooks: clear water over pebbles, and the light on it. */
export const BROOK_WATER = { deep: "#4fa6b4", edge: "#a9ddd3", shine: "#f7fffb" } as const;

/** The mown course: stripes of two greens between two lines of chalk. */
export const COURSE_PAINT = { light: "#badb7b", dark: "#9ac765", line: "#fcf7e6" } as const;

/** Paths of honey flagstones, the sand between them, and the floors of the hall and the library. */
export const PAVING = {
  stones: ["#ead3a0", "#dfc48c", "#f1deb3"],
  bed: "#bd9b66",
  tiles: ["#f3e4c0", "#d9b98a"],
  boards: ["#b98552", "#c79461", "#ab7848"],
  rug: "#7a4681",
  rugEdge: "#e7b84a",
} as const;

/** The castle's own stone, from the sunny side to the deepest joint. */
export const STONE = { pale: "#f6e4bb", light: "#edd3a0", mid: "#dfbf88", dark: "#c6a06a", deep: "#a27f50" } as const;
/** Grey stone of the park: the wells, the stepping stones, the spring. */
export const GREY = { light: "#cdc7b8", mid: "#b1aa9a", dark: "#928b7c", moss: "#8fae62" } as const;

/** Slates in plum and in moss green, each in two shades laid in rows, and gold for every tip. */
export const ROOF = { plum: ["#7b4a80", "#8b588f"], moss: ["#5f8a55", "#6f9b60"], under: "#5b3a63", gold: "#edbd45", goldDark: "#c48f28" } as const;
/** Thatch, for the stables and the shed. */
export const THATCH = { light: "#e3c574", dark: "#c9a551" } as const;

export const TIMBER = { light: "#c08a56", mid: "#a5713f", dark: "#7d5330", pale: "#e2bd85" } as const;
export const WINDOW = { lit: "#ffe9a6", glass: "#bfe3ea", frame: "#fbf2dd" } as const;
export const METAL = { silver: "#ccd3da", silverDark: "#9aa5b0", iron: "#565c66", gold: ROOF.gold } as const;

/** Banners, cushions, book covers and saddle cloths. */
export const CLOTH = {
  plum: "#7d4687",
  rose: "#e0708f",
  gold: "#f0bf4c",
  moss: "#6a9a55",
  sky: "#5fa6cf",
  coral: "#ec7f62",
  cream: "#fdf4e0",
  ink: "#3d2f4d",
} as const;

const COVERS = [CLOTH.plum, CLOTH.rose, CLOTH.moss, CLOTH.sky, CLOTH.coral] as const;
/** The cover of a book in Pandora's library, on the shelf and on the button that stands for it. It tells nothing about the book: it goes by all the letters of its word together. */
export const coverOf = (word: string): string => COVERS[[...word].reduce((sum, letter, i) => sum + letter.charCodeAt(0) * (3 * i + 1), 0) % COVERS.length];

/** What grows: clipped hedges, ivy, trees in three greens each, and what flowers. */
export const LEAF = {
  hedge: "#4e8a4a",
  hedgeTop: "#7bb35d",
  hedgeDark: "#3c733f",
  ivy: "#5c914c",
  ivyDark: "#47793f",
} as const;
export const TREES = {
  oak: ["#6fa44d", "#5f9549", "#86b356"],
  poplar: ["#5c9a58", "#74aa58", "#4d8b55"],
  apple: ["#86b85a", "#79ac54", "#95c063"],
} as const;
export const BUSHES = { greens: ["#6fa553", "#5f9854", "#82b25a"], roses: ["#ea6f8d", "#f7a8b8", "#fff1e2"] } as const;
export const FRUIT = { apple: "#dd4b3e", appleDark: "#b93a34", pumpkin: "#f0913a" } as const;
export const TUFTS = ["#a6cc68", "#c0cf74", "#88b95c"] as const;
export const FLOWERS = ["#fff6df", "#f6c04f", "#c78fd6", "#ef7f93"] as const;
export const ROCKS = { light: "#cfc6b0", dark: "#a59b86" } as const;
export const HAY = { light: "#f0d277", mid: "#e0ba58", dark: "#c89c40" } as const;

/**
 * The ponies: Domino, black and white under Milo's red cloth, and one for each
 * friend, every one of a coat a pony may really have. `sock` is what her legs
 * are below the knee, and `patch` the colour of the great patches on her, if
 * she has any.
 */
export interface Coat {
  coat: string;
  shade: string;
  patch?: string;
  mane: string;
  /** The end of her tail. */
  tip: string;
  nose: string;
  sock: string;
  hoof: string;
  cloth: string;
  trim: string;
}
export const COATS = {
  domino: { coat: "#fff9f0", shade: "#e3d8cc", patch: "#3a3442", mane: "#3a3442", tip: "#fff9f0", nose: "#eeb7ae", sock: "#fff9f0", hoof: "#5c5158", cloth: "#d9503f", trim: ROOF.gold },
  esme: { coat: "#c9cedb", shade: "#a3aabd", mane: "#f5f6fa", tip: "#ffffff", nose: "#8d92a6", sock: "#8a90a5", hoof: "#565a6b", cloth: CLOTH.plum, trim: ROOF.gold },
  leo: { coat: "#a9653b", shade: "#86492b", mane: "#3d2d2d", tip: "#3d2d2d", nose: "#5f3c32", sock: "#4a3431", hoof: "#3a2b2b", cloth: CLOTH.moss, trim: "#ffd766" },
  tabitha: { coat: "#6f4b40", shade: "#553731", mane: "#f4e2be", tip: "#fff3d8", nose: "#4b3231", sock: "#f4e2be", hoof: "#4b3231", cloth: ROOF.gold, trim: CLOTH.plum },
  cordelia: { coat: "#565c74", shade: "#40455b", mane: "#32364a", tip: "#32364a", nose: "#393d50", sock: "#eef1f8", hoof: "#43475a", cloth: CLOTH.sky, trim: "#ffffff" },
  percy: { coat: "#efc97f", shade: "#d5a85e", mane: "#fff7e4", tip: "#ffffff", nose: "#c99d6e", sock: "#fff7e4", hoof: "#8b6a4c", cloth: CLOTH.rose, trim: CLOTH.cream },
  walter: { coat: "#c8733f", shade: "#a6562c", mane: "#e5a663", tip: "#f4c88e", nose: "#9c5b45", sock: "#fff3e2", hoof: "#6b4437", cloth: CLOTH.ink, trim: ROOF.gold },
  pandora: { coat: "#e6c1ae", shade: "#cb9c88", mane: "#94625b", tip: "#7c4f4b", nose: "#b77f76", sock: "#94625b", hoof: "#6d4a48", cloth: CLOTH.cream, trim: CLOTH.coral },
} as const satisfies Record<string, Coat>;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [TIMBER.light, TIMBER.mid, TIMBER.dark, TIMBER.pale, PAVING.boards],
  stone: [STONE.pale, STONE.light, STONE.mid, STONE.dark, STONE.deep, GREY.light, GREY.mid, GREY.dark, PAVING.stones],
  tiles: [ROOF.plum, ROOF.moss],
  straw: [THATCH.light, THATCH.dark, HAY.light, HAY.mid, HAY.dark],
  // Most of what has these colours is solid. What hangs says so where it is made.
  cover: [CLOTH.plum, CLOTH.rose, CLOTH.gold, CLOTH.moss, CLOTH.sky, CLOTH.coral, CLOTH.cream, PAVING.rug],
  metal: [METAL.silver, METAL.silverDark, METAL.iron, METAL.gold, ROOF.goldDark],
  leaf: [LEAF.ivy, LEAF.ivyDark],
  crown: [LEAF.hedge, LEAF.hedgeTop, LEAF.hedgeDark],
  moss: GREY.moss,
  lamp: WINDOW.lit,
});
