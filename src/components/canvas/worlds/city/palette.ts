/**
 * The colours of Cogwheel City: a clear morning over an inventors' town.
 * Cream walls and warm copper, teal glass and bright enamel, honeycomb
 * streets of pale stone, green parks between them, and right round it all a
 * smooth race road of deep blue.
 */

export const SKY = {
  top: "#2f93b4",
  middle: "#a3d9d6",
  horizon: "#ffd9b3",
  sun: "#fff1cc",
  // The same as the horizon, so the far sea melts into the sky.
  fog: "#ffd9b3",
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
  bay: "#ffe08a",
  /** The strip of pale grit along either side of it. */
  verge: "#d9c8a4",
} as const;
