/**
 * The colours of Snowflake Hills: a pink winter morning over blue-white snow.
 * The snow is never pure white, so hills and drifts keep their shape in the sun.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#6f9df2",
  middle: "#b9d2ff",
  horizon: "#ffe8f1",
  sun: "#fff4d6",
} as const;

export const LIGHT = {
  sun: "#fff2dc",
  skyBounce: "#d3e4ff",
  // Snow throws the light of the sky back up.
  groundBounce: "#c5d9f4",
} as const;

export const GROUND = {
  snow: "#eaf2fd",
  snowCool: "#cfdff5",
  snowWarm: "#fff7ee",
  /** Trodden snow on the trails, warmer than the blue of the shade so that nobody takes it for that. */
  trail: "#e2cfc6",
  /** The snow that feet have pushed aside, along them. */
  pathBorder: "#ffffff",
  shade: "#b3c8e8",
  ice: "#8fd0f0",
  iceLight: "#c9eefb",
  iceRim: "#62b3e0",
  shore: "#cfe6f4",
  wetShore: "#a3d3e8",
  seaBed: "#5f9fcf",
} as const;

export const WATER = {
  shallow: "#a6e3f2",
  deep: "#3d86cc",
  foam: "#ffffff",
} as const;

export const PINE = {
  needle: "#5dbb9a",
  needleDark: "#3f9d83",
  tall: "#4aa6a0",
  tallDark: "#337f86",
  snow: "#ffffff",
  snowShade: "#dbe8f8",
} as const;

/** Round trees wear a coat of frost in one of these colours. */
export const FROST = ["#bfe3ff", "#d9c8ff", "#ffc8e0", "#bff0e0", "#ffffff"] as const;

/** Ice crystals grow in clusters of one colour. */
export const CRYSTAL = ["#7fdcff", "#b3a4ff", "#ff9fd0", "#8fecc4", "#e8f7ff"] as const;

export const ROCK = { light: "#b9c3da", dark: "#96a2bf" } as const;

export const ICE = {
  deep: "#7cc4ea",
  light: "#d4f1ff",
  floe: "#f4fbff",
  floeEdge: "#a9d8ee",
} as const;

export const IGLOO = {
  block: "#f5f9ff",
  blockShade: "#d5e4f6",
  seam: "#bcd2ec",
  door: "#ff7a66",
  doorDark: "#ec6452",
  window: "#ffe59a",
  frame: "#ffffff",
  sled: "#ff8f8f",
} as const;

/** Stripes and seat of the three snow tubes. */
export const TUBES = [
  { stripe: "#ff7a8a", seat: "#5FC9D8" },
  { stripe: "#8fb2ff", seat: "#ffd45a" },
  { stripe: "#9fe58c", seat: "#ff9fcc" },
] as const;

export const SNOWMAN = {
  snow: "#ffffff",
  snowShade: "#d8e6f7",
  coal: "#3b3f55",
  carrot: "#ff9a4d",
  twig: "#9c6f4d",
} as const;

/** Curtains of light in the northern sky. */
export const AURORA = ["#8ff5c8", "#7fdcff", "#d9a8ff", "#ff9fd0"] as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  needle: [PINE.needle, PINE.needleDark, PINE.tall, PINE.tallDark],
  snow: [PINE.snowShade, SNOWMAN.snowShade, IGLOO.block, IGLOO.blockShade, ICE.floe, ICE.floeEdge],
  lamp: IGLOO.window,
  crystal: CRYSTAL,
});
