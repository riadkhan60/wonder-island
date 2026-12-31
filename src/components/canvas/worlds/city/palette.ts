/**
 * The colours of Cogwheel City: a clear morning over an inventors' town.
 * Cream walls and warm copper, teal glass and bright enamel, honeycomb
 * streets of pale stone, green parks between them, and right round it all a
 * smooth race road of deep blue.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#2f93b4",
  middle: "#a3d9d6",
  horizon: "#ffd9b3",
  sun: "#fff1cc",
} as const;

export const LIGHT = {
  sun: "#fff0d2",
  skyBounce: "#d3eef0",
  // Light thrown back up by all the pale stone.
  groundBounce: "#ead2a9",
} as const;

export const GROUND = {
  /** The parks: fresh grass, deeper in drifts, and the shade on it. */
  grass: "#93d07b",
  grassDeep: "#6cba70",
  grassShade: "#559a66",
  /** The hill, a shade brighter. */
  hill: "#a9d96e",
  /** The stone banks of the canal, wet at the water's edge, and its bed. */
  bank: "#d9c9aa",
  wetBank: "#a99878",
  canalBed: "#3d9c98",
  /** The shore all round, and the sea bed. */
  shore: "#f0dfb6",
  wetShore: "#d2bc8f",
  seaBed: "#2c8fa8",
} as const;

export const WATER = { shallow: "#7edbd0", deep: "#1f8fa9", foam: "#fffaf0" } as const;

/** The metals everything here is made of. */
export const COPPER = { light: "#e39a5f", mid: "#c97b42", dark: "#a15d30", deep: "#7c4526" } as const;
export const BRASS = { light: "#ffd97a", mid: "#eeb544", dark: "#c78c2a" } as const;
export const STEEL = { light: "#dfe5ea", mid: "#b4bfca", dark: "#7f8d9b" } as const;

/** The walls: cream above all, and for the little houses a few pale colours beside it. */
export const WALL = { cream: "#fdf1da", shade: "#ecd6b0", plinth: "#c9b48d", peach: "#fbd5b5", mint: "#cfe9d3", sky: "#c8e2ee", butter: "#fbe3a0", rose: "#f7c9c1" } as const;
/** Bright enamel, for doors, roofs and signs. */
export const ENAMEL = { red: "#e0523f", yellow: "#f7bb3c", blue: "#3f78c2", teal: "#2f9e99", green: "#58a566", cream: "#fff7e6" } as const;
/** What is seen of the windows: teal glass, deep and pale, and a warm light behind some of it. */
export const PANE = { glass: "#86dcd4", deep: "#3a9ba0", warm: "#ffe59b" } as const;
/** The wood of the reels, the ladders and the plant tubs' stakes. */
export const WOOD = { light: "#e8c48f", mid: "#cf9f66", dark: "#9c6f43" } as const;
/** What grows in pots, tubs and boxes. */
export const LEAF = { light: "#8fd06a", mid: "#57ad62", deep: "#3a8a5e", gum: "#8fb9a0", gumDeep: "#6b9c88" } as const;

/** What grows in the parks, a few greens of each kind, and the pebbles by the sea. */
export const GROWTH = {
  leaves: ["#5cb574", "#76bd50", "#3f9f82"],
  bushes: ["#5fae4e", "#3f9d6c", "#7dbd56"],
  tufts: ["#77c069", "#a3d56f", "#5aad78"],
  flowers: ["#ff8f3a", "#fff6dc", "#f0685a"],
  stone: { light: "#efe3ca", dark: "#c3b293" },
} as const;

/** The clear teal glass of the letter tube and of the Glass Garden: its body, its edges, and the light on it. */
export const GLASSWARE = { body: "#8fe6da", edge: "#1c8f8d", shine: "#ffffff" } as const;

/** The honeycomb of the streets in three shades, and the paler and darker stone laid round it. */
export const PAVING = {
  tiles: ["#eadfca", "#dfd1b7", "#f3ead9"],
  joint: "#bba986",
  copper: COPPER.mid,
  teal: "#3aa79f",
  /** The floor of the light's court: dark, so that the light shows on it. */
  court: ["#2f5c69", "#38697a"],
  courtEdge: "#f3ead9",
  /** The robots' yard, in two shades like a chessboard. */
  yard: ["#f6eedd", "#c9dcd8"],
  yardEdge: COPPER.dark,
} as const;

/** The race road, and everything painted on it. */
export const RACE = {
  road: "#4c6088",
  roadPale: "#53688f",
  edge: "#fbf1da",
  dash: "#93a9cf",
  kerb: ["#ef8d3a", "#fdf3de"],
  start: "#2a3552",
  arrow: "#dbe6f7",
  boostPad: "#2f3e63",
  boost: "#ffcf3d",
  hop: "#4fdcc8",
  pit: "#64779c",
  bay: "#FFE08A",
  /** The strip of pale grit along either side of it. */
  verge: "#d9c8a4",
} as const;

/** The hover racers, each in its driver's own colour, with trim a shade darker. Milo's is the only red one. */
export const RACERS = {
  milo: { color: "#f04a45", dark: "#c4322f" },
  jett: { color: "#3b86ea", dark: "#2863b8" },
  kora: { color: "#ff9a3d", dark: "#d9732a" },
  ada: { color: "#ffd03f", dark: "#dba22a" },
  gordon: { color: "#5bb651", dark: "#3f8d42" },
  greta: { color: "#ff93b8", dark: "#dc6691" },
  iris: { color: "#a271e0", dark: "#7a4fba" },
  pascal: { color: "#35c4bd", dark: "#249490" },
} as const;

/** What every racer is made of besides its colour. */
export const RACER_TRIM = { ring: "#FFF3DC", hull: COPPER.dark, seat: "#5b4a57", grip: "#39455e", lamp: "#fff4c2", floor: "#3a4258" } as const;

/** The light under a racer that keeps it up, and the warmer light while a boost strip pushes it along. */
export const LIFT_LIGHT = { calm: "#6ff0e0", boost: "#ffd23f" } as const;

/** Tock and Tick, the two robots of the yard: each its own coat, and all that they have alike. The coats are also the colours of their mats. */
/** The helper robots: a coat for each kind of work, unlike Tock's orange and Tick's blue, and what they hold. */
export const HELPER_PAINT = {
  coats: { sweep: "#f4c744", water: "#5fb878", post: "#d8506e", flag: "#b472d0" },
  trim: "#FFF3DC",
  face: "#fff6e2",
  hand: "#e8b65a",
  letters: ["#fff8e8", "#cfe4f2", "#ffe2a4", "#f9d3ca", "#fff8e8"],
  square: "#2b3a4c",
} as const;

export const ROBOT_PAINT = {
  tock: { coat: "#f08a3a", dark: "#bf6427" },
  tick: { coat: "#4a85d8", dark: "#2f5ea6" },
  face: "#fff6e2",
  eye: "#2b3a4c",
  shine: "#ffffff",
  lamp: "#fff0a0",
} as const;

/** The way home that is painted over the yard's tiles, in three equal parts, and the dots that number them. */
export const WAY_PAINT = { parts: ["#eeb022", "#e0628c", "#7a62c8"], dot: "#fffdf4" } as const;

/** The gears of Gordon's board: a colour for each size, by its teeth, and the one tooth of each that the eyes can follow. */
export const GEAR_PAINT = {
  8: { face: "#ffc933", side: "#cf9620", mark: "#d8433a" },
  12: { face: "#f2806a", side: "#bb5243", mark: "#FFF3DC" },
  16: { face: "#FFF3DC", side: "#d3bd95", mark: "#d8433a" },
  32: { face: "#8ecbf0", side: "#4f8fb8", mark: "#d8433a" },
} as const;

/** The round plates on the gears that say which way they turn: one that is so, and one that the child says. */
export const BADGE_PAINT = { plain: { plate: "#22404d", ink: "#ffffff" }, said: { plate: "#ffd24a", ink: "#22404d" } } as const;
/** The signs drawn on that board: one that is always there, one that has come true, and one that is still to. */
export const SIGN_PAINT = { plain: "#ffffff", lit: "#ffd24a", unlit: "#7fabb6" } as const;

/**
 * Greta's board: the wires, pale until a spark has been along them; the patch
 * under each place that is the child's, and what they put there or throw over;
 * the battery, with its ink and its yellow end; and the glass of the lamps,
 * dark and lit.
 */
export const SPARK_PAINT = {
  wire: "#ece4cf",
  lit: "#ffc526",
  patch: "#5877ad",
  child: "#ff8a3c",
  childDark: "#cc5f22",
  ink: "#22345a",
  plusEnd: "#ffcf3f",
  plate: "#22345a",
  dark: "#93a8c6",
  shine: "#ffe066",
  spark: "#fff7cf",
} as const;

/**
 * The light's court: the round tables and the mirrors on them, the one of
 * clear glass in its blue frame, the lantern, and the flowers, each with
 * petals of its own colour, their hearts and what is drawn on them.
 */
export const COURT_PAINT = {
  table: COPPER.dark,
  tick: BRASS.light,
  rail: "#FFE08A",
  silver: "#d9ebf3",
  shine: "#ffffff",
  glassRail: "#5db4f2",
  glassDark: "#2f7cba",
  lens: "#FFF3C4",
  petals: ["#FF8FB4", "#ffb340", "#c6b0ff"],
  heart: "#FFE08A",
  cheek: "#ffb27d",
  ink: "#5a3b2e",
  earth: "#7b5238",
} as const;

/**
 * Pascal's machine: the five colours that things come in, which nothing ever
 * goes by; their stripes and spots, their bows, and the ink, the paler ink
 * and the red of the pictures on the sign; and the bench itself, with its
 * dark belt, its two boxes in two colours, and its face.
 */
export const SORT_PAINT = {
  toys: ["#e35a4a", "#4a86de", "#4fa862", "#9a6cd0", "#e8883a"],
  coat: "#fff8e8",
  bow: "#ffd23f",
  bowKnot: "#e0a21c",
  sign: "#FFF3DC",
  ink: "#22404d",
  pale: "#d3c3a0",
  no: "#e0483e",
  belt: "#3b4a5b",
  slat: "#5f7286",
  inside: "#28505c",
  boxes: { yes: "#2ba6a0", no: "#d08450" },
  bench: ENAMEL.cream,
  // The machine's own: lilac over violet, which neither box has.
  body: "#6a58a6",
  head: "#b9a0e6",
  eye: "#FFFAF0",
  pupil: "#2b3a4c",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [WOOD.light, WOOD.mid, WOOD.dark],
  plaster: [WALL.cream, WALL.shade, WALL.plinth, WALL.peach, WALL.mint, WALL.sky, WALL.butter, WALL.rose],
  metal: [COPPER.light, COPPER.mid, COPPER.dark, COPPER.deep, BRASS.light, BRASS.mid, BRASS.dark, STEEL.light, STEEL.mid, STEEL.dark, ENAMEL],
  crown: [LEAF.light, LEAF.mid, LEAF.deep, LEAF.gum, LEAF.gumDeep],
  lamp: [PANE.warm, RACER_TRIM.lamp, ROBOT_PAINT.lamp, LIFT_LIGHT.calm],
});
