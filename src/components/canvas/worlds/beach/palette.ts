/**
 * The colours of Seashell Bay: a sunny afternoon by a turquoise sea. The sand
 * is warm but pale, so shells, friends and stars stand out on it.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#2fb2ea",
  middle: "#96e0f2",
  horizon: "#fff4cf",
  sun: "#fff8d2",
} as const;

export const LIGHT = {
  sun: "#fff3cf",
  skyBounce: "#c9f0ff",
  // Sand throws warm light back up.
  groundBounce: "#ffe2b0",
} as const;

export const GROUND = {
  sand: "#fbe7b6",
  /** Sun-bleached patches. */
  sandLight: "#fff4d6",
  /** Hollows and slopes. */
  sandWarm: "#f5d49a",
  /** Trails of crushed white shells... */
  trail: "#fff6ea",
  /** ...with pink ones laid along them. */
  pathBorder: "#f2b39c",
  shade: "#dcbb84",
  /** Grass on top of the lighthouse hill. */
  grass: "#b9e08a",
  grassDeep: "#9fd67c",
  dampSand: "#ecd49d",
  wetSand: "#dcc48c",
  lagoonBed: "#c9efd9",
  seaBed: "#7fd6cf",
} as const;

export const WATER = {
  shallow: "#86ecdd",
  deep: "#27a3d9",
  foam: "#ffffff",
} as const;

export const PALM = {
  trunk: "#d2a573",
  trunkDark: "#a97c52",
  coconut: "#8a5a3c",
} as const;

/** Palm crowns come in a few fresh greens. */
export const FRONDS = ["#63cf7a", "#4fc58f", "#8ad966", "#43bb9a"] as const;

/** Dune grass is paler and yellower than the palms. */
export const TUFTS = ["#bfdc74", "#a9d27a", "#d3e384"] as const;

export const ROCK = { light: "#d4c8c4", dark: "#aea3a6" } as const;

/** One colour per sailing boat. The hulls are all white. */
export const SAILS = ["#ffffff", "#ff8f8f", "#ffd45a", "#7fd6e8", "#c7a3ff"] as const;

export const BOAT = {
  hull: "#ffffff",
  hullShade: "#dfeaf2",
  deck: "#e2b680",
  mast: "#b98863",
  pennant: "#ff7a66",
} as const;

export const PIER = {
  buoyRed: "#ff7a66",
  buoyWhite: "#ffffff",
  ring: "#ffffff",
  ringBand: "#ff7a66",
} as const;

export const LIGHTHOUSE = {
  white: "#fffaf0",
  whiteShade: "#e9e2d6",
  band: "#ff7a66",
  bandShade: "#ec6452",
  stone: "#d9d2c9",
  gallery: "#56608a",
  lamp: "#ffe98f",
  door: "#45c2c7",
  window: "#bfeaff",
} as const;

export const CASTLE = {
  sand: "#f6d99c",
  sandShade: "#e0b96f",
  top: "#fbe6b4",
  door: "#c99a55",
  bucket: "#45c2c7",
  bucketRim: "#ffffff",
  spade: "#ff7a66",
} as const;

/** The colours of the three beach balls: every other stripe is white. */
export const BALLS = [
  ["#ff7a8a", "#ffd45a", "#5fc9d8"],
  ["#8fb2ff", "#ff9d57", "#9fe58c"],
  ["#c7a3ff", "#ff8fb3", "#ffd45a"],
] as const;

export const HUT = {
  wall: "#fffaf0",
  wallShade: "#efe6d6",
  stripe: "#6fd3df",
  roof: "#ff8f7a",
  roofDark: "#ef7763",
  trim: "#ffffff",
  door: "#ffd45a",
  doorDark: "#f2bd32",
  window: "#bfeaff",
  board: "#45c2c7",
  boardStripe: "#fff6ea",
} as const;

/** Stripes of the four parasols, and the towel that lies under each. */
export const PARASOLS = [
  { stripe: "#ff7a8a", towel: "#5fc9d8", towelStripe: "#ffffff" },
  { stripe: "#5fc9d8", towel: "#ffd45a", towelStripe: "#ff9d57" },
  { stripe: "#ffc94a", towel: "#ff8fb3", towelStripe: "#ffffff" },
  { stripe: "#b197fc", towel: "#9fe58c", towelStripe: "#ffffff" },
] as const;

export const ROWBOAT = {
  hull: "#5fc9d8",
  hullShade: "#3fb2c4",
  keel: "#ff7a66",
  rim: "#ffffff",
  inside: "#d9a066",
  floor: "#e9bd84",
  seat: "#f1c896",
  oar: "#c99a66",
  blade: "#ff7a66",
} as const;

export const POOL = {
  rock: "#a8a0ad",
  rockDark: "#8a8395",
  water: "#8fe9de",
  waterDeep: "#5fd3cf",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [ROWBOAT.inside, ROWBOAT.floor, ROWBOAT.seat, CASTLE.door, PALM.coconut],
  painted: [BOAT.hullShade, HUT.wallShade, HUT.stripe, ROWBOAT.hull, ROWBOAT.hullShade],
  bark: [PALM.trunk, PALM.trunkDark],
  rock: [POOL.rock, POOL.rockDark],
  stone: LIGHTHOUSE.stone,
  tiles: [HUT.roof, HUT.roofDark],
  plaster: [LIGHTHOUSE.white, LIGHTHOUSE.whiteShade],
  sand: [CASTLE.sand, CASTLE.sandShade, CASTLE.top],
  lamp: LIGHTHOUSE.lamp,
});
