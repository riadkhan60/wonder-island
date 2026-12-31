/**
 * The colours of Rainbow Forest: soft pastels with a few bright accents, so
 * the world stays gentle on the eyes and easy to read.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#62b8ff",
  middle: "#a9dcff",
  horizon: "#fff0de",
  sun: "#fff4c2",
} as const;

export const LIGHT = {
  sun: "#fff1d0",
  skyBounce: "#cfe9ff",
  groundBounce: "#b9e6a0",
} as const;

export const GROUND = {
  grass: "#9fe082",
  grassDeep: "#82d374",
  grassSunny: "#c6ec8e",
  path: "#f4dcab",
  /** The border along them. */
  pathBorder: "#d8ac6e",
  sand: "#f9e9bd",
  wetSand: "#e9d9a4",
  riverBed: "#bfdcb0",
  seaBed: "#8fd0c8",
  shade: "#5fae6e",
} as const;

export const WATER = {
  shallow: "#8fe9e4",
  deep: "#3aa9ea",
  foam: "#ffffff",
} as const;

/** Canopy colours: mostly fresh greens, with blossom trees mixed in. */
export const CANOPY = ["#86d98a", "#9fe3a8", "#bfe772", "#74d6c4", "#ffb5d2", "#ffcc8f", "#cdb8ff"] as const;

export const FLOWER = ["#ffffff", "#ffe36e", "#ff9fcc", "#ff8585", "#b9a0ff", "#8fd3ff"] as const;

export const BUSH = ["#7ed08c", "#62c57c", "#a8de7e"] as const;

export const TOADSTOOL = ["#ff8080", "#bba0ff", "#ffb872"] as const;

export const ROCK = { light: "#d6d3e3", dark: "#b9b5cc" } as const;

export const HOUSE = {
  wall: "#fff3dc",
  roof: "#ff8f7a",
  roofDark: "#ef7763",
  door: "#62c3d8",
  frame: "#ffffff",
  window: "#bfeaff",
  chimney: "#e9c9a6",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  painted: HOUSE.door,
  brick: HOUSE.chimney,
  tiles: [HOUSE.roof, HOUSE.roofDark],
  plaster: HOUSE.wall,
});
