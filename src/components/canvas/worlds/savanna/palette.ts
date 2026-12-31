/**
 * The colours of Sunny Savanna: a warm, bright afternoon on the grassland.
 * Golden grass, red-earth trails, a deep blue sky and a rock the colour of
 * terracotta, so that the five savanna friends stand out wherever they are.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#3f9fe0",
  middle: "#a6d8f0",
  horizon: "#fde9bb",
  sun: "#fff3c4",
} as const;

export const LIGHT = {
  sun: "#ffe4ad",
  skyBounce: "#d3ebf6",
  // So much golden grass throws a warm light back up.
  groundBounce: "#e8cd8c",
} as const;

export const GROUND = {
  /** Golden grass, and patches of it a little deeper and a little paler. */
  grass: "#e3c45e",
  grassDeep: "#cdab4a",
  grassSun: "#f1db84",
  /** Near the water the grass is still green. */
  grassGreen: "#a9cc5c",
  /** In the shade of a tree the grass stays greener and darker. */
  shade: "#b5b052",
  /** Trails of trodden red earth. */
  trail: "#dc8f5f",
  /** The border along them. */
  pathBorder: "#bd7048",
  /** The banks of the river and the watering hole. */
  bank: "#d6c08c",
  sand: "#f7e4b0",
  wetSand: "#dfc894",
  riverBed: "#b6cf9d",
  seaBed: "#86cfbf",
  /** Table Rock, in bands like a layer cake, with a pale flat top. */
  rock: "#df9a6a",
  rockDeep: "#c27851",
  rockTop: "#f0c294",
  /** The ledge half-way up, worn smooth by feet. */
  ledge: "#e9b382",
} as const;

/** The steps of stone on the slopes of Table Rock: a shade for each in turn, a paler stone here and there, and the edge of a step in shadow. */
export const TABLE_STONE = { bands: ["#d98d5c", "#e8a878", "#c97b50"], pale: "#f0c294", riser: "#a9603c" } as const;

export const WATER = {
  shallow: "#9fe2cc",
  deep: "#3aa1b4",
  foam: "#ffffff",
} as const;

/** The greens of the trees: olive, fresh and a deeper sage. */
export const TREES = ["#86b347", "#9cc152", "#6f9e4c"] as const;

/** The thorn bushes are a little more silvery. */
export const BUSHES = ["#8fae55", "#a6bd5f", "#7a9a4f"] as const;

export const TRUNKS = {
  acacia: "#8f6b4f",
  acaciaDark: "#6c4f3b",
  /** A baobab's bark is smooth and pinkish grey. */
  baobab: "#c9a58e",
  baobabDark: "#a58471",
  palm: "#b99569",
  palmDark: "#94714f",
  /** The round orange fruit of a fan palm. */
  fruit: "#d8833a",
} as const;

/** The yellow puffball flowers of a thorn bush. */
export const BUSH_FLOWER = "#ffd94d";

/** Golden grass tufts: three golds, never green. */
export const TUFTS = ["#f0d27c", "#e5bf63", "#f6df96"] as const;

export const FLOWERS = ["#ff8fb8", "#ffd34d", "#ff9a5a", "#c79bff"] as const;

export const FLOWER = { stem: "#8db650", heart: "#ffefa1", leaf: "#7aa84a" } as const;

/** Papyrus by the water: green stalks with a burst of threads on top. */
export const REEDS = { stalk: "#9cc464", stalkDark: "#6f9f4d", head: "#bcd977" } as const;

export const LILY = {
  pad: "#5fbf7a",
  petal: "#ffffff",
  petalPale: "#fff4d8",
  heart: "#ffd84a",
} as const;

/** Pebbles and boulders, in the red sandstone of Table Rock. */
export const ROCK = { light: "#e6b993", dark: "#c48f69" } as const;

/** The piles of flat rocks Milo hops up. */
export const ROCK_PILE = {
  stone: "#e2a878",
  stoneDark: "#bd8259",
  /** Every other slab is a little paler. */
  pale: "#ecbd92",
  paleDark: "#cc966b",
  top: "#f3caa1",
  grass: "#e0c35f",
} as const;

export const HOLE_STONE = { top: "#eadac2", side: "#b8a58b", moss: "#8fc15d" } as const;

/** The big drums Milo bounces on. */
export const DRUM = {
  wood: "#a9653d",
  woodDark: "#7c4629",
  skin: "#f7e8c8",
  skinShade: "#e8d0a6",
  cord: "#fff1d2",
  peg: "#6a422b",
  /** Each drum has a band, and a circle on its skin, in two of these colours. */
  bands: ["#ff7a59", "#ffc94a", "#3fbfae", "#9b7bea", "#ff8fb8"],
} as const;

/** Milo's round grass hut. */
export const HUT = {
  wall: "#ecc797",
  wallShade: "#d2a473",
  /** The pattern painted round the wall. */
  paint: ["#c8623f", "#fff4dc", "#3fa9a0"],
  thatch: "#ecc66c",
  thatchDark: "#c99d48",
  thatchBand: "#b98c3e",
  under: "#9c7a45",
  door: "#4fb3ad",
  doorDark: "#3a9892",
  frame: "#fff3dc",
  knob: "#ffd95a",
  window: "#fff0a6",
  step: "#e0bb8d",
  stepDark: "#bf956a",
  pole: "#8f6b4f",
} as const;

/** Ellie's mud pool. */
export const MUD = {
  mud: "#8c6649",
  mudDark: "#6f4e37",
  shine: "#a98466",
  rim: "#a57f5d",
  rimDark: "#8a6648",
  bubble: "#9d7657",
} as const;

/** The termite towers: red clay, in two shades. */
export const TOWER = {
  tints: ["#d27b50", "#dc9a62"],
  dark: "#a95e3b",
  hole: "#5a3626",
} as const;

export const TALL_GRASS = { base: "#c49b42", blade: "#ddb957", tip: "#f6e09a", seed: "#e8c46e" } as const;

/** The friendly birds that glide over the savanna. */
export const BIRD = {
  body: "#6fc3ee",
  wing: "#4d97e2",
  tip: "#2f62b8",
  breast: "#c9a2ff",
  tail: "#3f7fd0",
  beak: "#ffcf5a",
} as const;

/** The knobs on the bridge posts wear the colours of the five savanna friends. */
export const BRIDGE_KNOBS = ["#a9bde0", "#ffc457", "#c9a0e8", "#f4f4f4", "#e3a76b"] as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [DRUM.wood, DRUM.woodDark, HUT.step, HUT.stepDark],
  painted: [HUT.door, HUT.doorDark],
  bark: [TRUNKS.acacia, TRUNKS.acaciaDark, TRUNKS.baobab, TRUNKS.baobabDark, TRUNKS.palm, TRUNKS.palmDark],
  rock: [
    TABLE_STONE.bands, TABLE_STONE.pale, TABLE_STONE.riser, ROCK_PILE.stone, ROCK_PILE.stoneDark, ROCK_PILE.pale, ROCK_PILE.paleDark,
    ROCK_PILE.top, HOLE_STONE.top, HOLE_STONE.side,
  ],
  straw: [HUT.thatch, HUT.thatchDark, HUT.thatchBand, HUT.under],
  plaster: [HUT.wall, HUT.wallShade, HUT.frame],
  leaf: [FLOWER.leaf, LILY.pad],
  petal: LILY.petalPale,
  blade: [TALL_GRASS.base, TALL_GRASS.blade, TALL_GRASS.tip],
  moss: HOLE_STONE.moss,
  earth: [MUD.rim, MUD.rimDark, TOWER.tints, TOWER.dark],
  lamp: HUT.window,
});
