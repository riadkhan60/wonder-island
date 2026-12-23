/**
 * The colours of Storybook Castle: a long golden afternoon. Honey-coloured
 * stone under plum and moss-green roofs, gold on every tip, a mown course in
 * two greens, and a sky that warms towards the edge of the sea. It is painted
 * as a picture book is: few colours, each one clear.
 */

export const SKY = {
  top: "#5e96d2",
  middle: "#b4d4ea",
  horizon: "#fdebc8",
  sun: "#ffe19a",
  // The same as the horizon, so the far trees melt into the light.
  fog: "#fdebc8",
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
  bank: "#85a258",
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
