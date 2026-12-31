/**
 * The colours of Puffin Harbour: a bright breezy morning by the sea. A clear
 * sky over blue-green water, salt-bitten grass with pink thrift in it, pale
 * stone quays, silvery old planks, and painted houses in ice-cream colours
 * that a sailor could tell apart from the far side of the bay.
 */
import type { Coin } from "@/game/logic/harbourShop";
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#4b9fdc",
  middle: "#a6d8f0",
  horizon: "#e6f5f4",
  sun: "#fff6dc",
} as const;

export const LIGHT = {
  sun: "#fff4da",
  skyBounce: "#d3ecff",
  // Light thrown back up by the water all round.
  groundBounce: "#b7dcc8",
} as const;

export const GROUND = {
  /** Short sea-side grass, deeper inland, and the shade on it. */
  grass: "#8fc76a",
  grassDeep: "#6cb16a",
  grassShade: "#5b9569",
  /** Drifts of paler, sun-dried grass near the sea. */
  dry: "#bcd98c",
  /** The quays along the south shore: pale stone, darker in patches. */
  quay: "#d2cbbd",
  quayDark: "#c0b8a9",
  /** The shingle of the bank, wet at the water's edge. */
  shingle: "#e3d5b4",
  wetShingle: "#bfae8a",
  /** The bed of the bay, and the sea bed outside. */
  bayBed: "#4b9f9c",
  seaBed: "#2f83b8",
} as const;

export const WATER = { shallow: "#7fd8d0", deep: "#2386b4", foam: "#ffffff" } as const;

/** The road round the bay: worn setts of grey stone in three shades, and the darker joints between them. */
export const ROAD = { setts: ["#b9b2ab", "#aca49e", "#c4beb5"], joint: "#8f8780" } as const;

/** Old wood: silvery planks, the darker posts under them, and new honey-coloured timber. */
export const PLANKS = { light: "#cdb591", mid: "#bea27c", dark: "#a98c67", post: "#7f6448", new: "#dcae6c" } as const;

/** The harbour's own paints. */
export const PAINT = {
  coral: "#ee7a63",
  mustard: "#f0b845",
  mint: "#7fcab0",
  sky: "#74b3de",
  cream: "#fbf2df",
  navy: "#2d4a6e",
  red: "#d9483b",
  white: "#fdfbf5",
  teal: "#1f8f92",
  plum: "#9a7fc0",
} as const;

export const ROOFS = { slate: "#5f7285", slateDark: "#4e5f71", tile: "#c9674d", teal: "#2b7f86" } as const;
export const STONE = { light: "#ddd5c7", mid: "#c2b9aa", dark: "#a49b8d" } as const;
export const ROPE = { light: "#e2cfa4", dark: "#b99b66" } as const;
export const METAL = { iron: "#4a5560", brass: "#e0ac3c", steel: "#b9c3cc" } as const;
export const WINDOW = { glass: "#bfe6f2", lit: "#ffe9a8", frame: PAINT.white } as const;

/** The five cottages, each a colour of its own. */
export const COTTAGE_PAINTS = [PAINT.coral, PAINT.sky, PAINT.mustard, PAINT.mint, PAINT.plum] as const;

/** Needles and leaves: each tree's own green. */
export const LEAVES = ["#3c8a5c", "#2f7a5e", "#569a52"] as const;
/** Low salty bushes, and the pink thrift on those in flower. */
export const BUSHES = { greens: ["#67a765", "#5a9a78", "#86ab5c"], flowers: ["#f08db4", "#f7b7cf", "#fff0f3"] } as const;
export const ROCKS = { light: "#c4c0b8", dark: "#9b978f" } as const;
export const TUFTS = ["#9fcb70", "#b5cf7c", "#82bb6b"] as const;
/** What a working harbour leaves about. */
export const CARGO = { stave: "#b27a48", staveDark: "#93613a", hoop: METAL.iron, crate: PLANKS.new, crateDark: "#b98a4c" } as const;

/** The big life-ring to bounce on, and every small one hung on a wall. */
export const RING = { band: PAINT.red, body: PAINT.white, rope: ROPE.light } as const;
/** Cork floats across the harbour mouth. */
export const CORK = { orange: "#f2863c", white: PAINT.white } as const;

/** Each play coin: how big it is, and its two colours. They are the harbour's own, like no real money. */
export const COIN_LOOK: Readonly<Record<Coin, { radius: number; face: string; rim: string }>> = {
  1: { radius: 0.15, face: "#e39a62", rim: "#b86f3c" },
  2: { radius: 0.17, face: "#8fd0b4", rim: "#4f9c80" },
  5: { radius: 0.19, face: "#9cc6ee", rim: "#5587bd" },
  10: { radius: 0.21, face: "#ffd45c", rim: "#d79a1d" },
  20: { radius: 0.23, face: "#e6a4d2", rim: "#ae5f97" },
};

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [PLANKS.light, PLANKS.mid, PLANKS.dark, PLANKS.post, PLANKS.new, CARGO.stave, CARGO.staveDark, CARGO.crateDark],
  painted: [PAINT.coral, PAINT.mustard, PAINT.mint, PAINT.sky, PAINT.navy, PAINT.red, PAINT.teal, PAINT.plum],
  stone: [STONE.light, STONE.mid, STONE.dark],
  tiles: [ROOFS.slate, ROOFS.slateDark, ROOFS.tile, ROOFS.teal],
  straw: [ROPE.light, ROPE.dark],
  plaster: [PAINT.cream, PAINT.white],
  metal: [METAL.iron, METAL.brass, METAL.steel],
  lamp: WINDOW.lit,
});
