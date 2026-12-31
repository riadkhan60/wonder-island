/**
 * The colours of the Stardust Moon: pale lilac dust under a deep blue night,
 * with a glow of violet low in the sky. It is night, yet nothing is dark:
 * the ground is bright, the trails are sprinkled with gold, and the
 * crystals, the sprouts and the sea of stars all shine, so that the five
 * moon friends and their games stand out against the sky.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#10143f",
  middle: "#2a2d7c",
  horizon: "#6a5cc0",
  sun: "#fff2c4",
} as const;

export const LIGHT = {
  sun: "#fff7e4",
  // The night sky lights the shadows blue, and the pale dust throws light back up.
  skyBounce: "#b9c0ff",
  groundBounce: "#c9c2ec",
} as const;

export const GROUND = {
  /** Moon dust, with paler and deeper patches. */
  dust: "#cfd2ea",
  dustPale: "#e2e4f4",
  dustDeep: "#b3b7d9",
  /** Steep ground, and the inside of every crater's rim. */
  slope: "#9fa3cc",
  /** The floors of the craters, where the dust lies deep and soft. */
  floor: "#bdb5e3",
  /** The top of the Big Crater's wall, and the rims of the little ones, catch the light. */
  crest: "#ecedf9",
  /** Trails of trodden dust, sprinkled with stardust. */
  trail: "#f2e3ae",
  /** The border along them. */
  pathBorder: "#d6ae62",
  /** The shore, where the dust runs down into the sea of stars... */
  shore: "#a79fdc",
  wetShore: "#8177c9",
  /** ...and the bed under it. */
  shallows: "#5a52b0",
  seaBed: "#2b2773",
} as const;

/** The sea of stars: deep indigo, with golden stardust washing along every shore. */
export const WATER = {
  shallow: "#5f63d6",
  deep: "#211d68",
  foam: "#ffeeb0",
} as const;

/** The little lights that twinkle on the sea of stars. */
export const SEA_STARS = ["#fff6c2", "#ffffff", "#bfe6ff", "#ffd0ef"] as const;

/** The stars of the night sky: most are white, some are gold, blue or pink. */
export const NIGHT_STARS = ["#ffffff", "#ffffff", "#fff2b0", "#bcd9ff", "#ffc9ec"] as const;

/** The Earth, hanging low in the sky. */
export const EARTH = {
  sea: "#3f8fe6",
  seaDeep: "#2a6fd0",
  land: "#63c26a",
  landDry: "#d9c77a",
  ice: "#f6fbff",
  cloud: "#ffffff",
  /** The soft blue glow of its air. */
  glow: "#6fb6ff",
} as const;

/** A little ringed planet, low in the east. */
export const PLANET = { body: "#ffb86b", band: "#f08a4b", ring: "#ffe2a8" } as const;

/** Moon rock: the spires, the boulders and pebbles, the towers and the standing stones. */
export const ROCK = {
  light: "#c9cde8",
  dark: "#8f94c0",
  deep: "#6f73a6",
  /** A dusting of pale dust on top of everything that stands still. */
  dust: "#eceefa",
} as const;

/** The colours the crystals glow in. */
export const CRYSTALS = ["#7fe3ff", "#b79cff", "#ff9fd6", "#8ff0b8"] as const;

/** The colours the star sprouts glow in. */
export const SPROUTS = ["#ffe066", "#8ff0d0", "#ffa3d7", "#9ec5ff"] as const;

export const SPROUT = { stem: "#9aa3d8", leaf: "#b9c2ee" } as const;

/** The little craters pressed into the dust. */
export const CRATERLET = { rim: "#e6e8f6", floor: "#8b8fc2" } as const;

/** The little stars that float on the Star Pool. */
export const POOL_STAR = { star: "#ffe27a", heart: "#fff6c9" } as const;

/** The moon towers Milo hops up: bands of moon rock, with pale ledges to land on and a golden ring on each to aim for. */
export const TOWER = { rock: "#b7bcde", rockDark: "#8a8fbd", band: "#9da2cf", top: "#f1f2fb", ring: "#ffd43b" } as const;

/** The stepping stones in the Star Pool. */
export const POOL_STONE = { top: "#e9ebf8", side: "#8f94c4", glow: "#ffe27a" } as const;

/** The trampolines: a bright frame on short legs, and a springy sheet with a star on it. */
export const TRAMPOLINE = {
  frame: "#ff6b9d",
  frameShade: "#e0527f",
  pad: "#ffd43b",
  sheet: "#4a56c8",
  sheetShade: "#3b46ad",
  star: "#fff3b0",
  leg: "#c9cfe6",
  foot: "#8d99ae",
  spring: "#eef0fb",
} as const;

/** Milo's rocket house. */
export const ROCKET = {
  body: "#FFFAF0",
  bodyShade: "#e4e2ee",
  nose: "#ff6b6b",
  noseShade: "#e5534f",
  // A deeper red than the nose, so the two can be told apart.
  fin: "#fa5252",
  finShade: "#d94c4c",
  band: "#4dabf7",
  door: "#ffa94d",
  doorDark: "#e8853a",
  frame: "#FFE9A8",
  knob: "#ffd43b",
  window: "#a5d8ff",
  windowShine: "#e7f5ff",
  windowRim: "#ffd43b",
  bell: "#454a7a",
  bellInside: "#2c3059",
  ramp: "#c9cfe6",
  rampDark: "#9aa1c4",
  foot: "#8d99ae",
  antenna: "#c9cfe6",
  light: "#ffd43b",
} as const;

/** Mimi's picnic: a checked blanket, with a big round cheese in the middle. */
export const PICNIC = {
  cloth: "#ff8787",
  check: "#fff5f5",
  edge: "#e85d75",
  cheese: "#ffd43b",
  cheeseRind: "#f2b632",
  cheeseHole: "#e9a826",
  plate: "#f8f9ff",
  cup: "#74c0fc",
  berry: "#ff6b9d",
} as const;

/** The flag on Flag Hill: the same pink pennant and grey pole as on Cosmo's cards. */
export const FLAG = { pole: "#8d99ae", poleLight: "#c9cfe6", cloth: "#f03e7a", clothShade: "#d6336c", star: "#ffe27a", knob: "#ffd43b", base: "#8f94c0" } as const;

/** Luna's telescope. */
export const TELESCOPE = { tube: "#4a56c8", tubeShade: "#3b46ad", band: "#ffd43b", lens: "#bfe6ff", leg: "#c9cfe6", foot: "#8d99ae", knob: "#ff6b9d" } as const;

/** The little moon buggy: the same red buggy with ball wheels, a dome and a lamp as on Cosmo's cards. */
export const BUGGY = {
  body: "#ff6b6b",
  bodyShade: "#e5534f",
  wheel: "#454a7a",
  hub: "#c9cfe6",
  dome: "#a5d8ff",
  domeShine: "#e7f5ff",
  lamp: "#ffd43b",
  seat: "#FFFAF0",
  aerial: "#c9cfe6",
  aerialTip: "#f03e7a",
} as const;

/** The dish that listens to the stars, and the giant spoon beside it. */
export const DISH = { bowl: "#f1f2fb", bowlInside: "#c9cfe6", rim: "#4dabf7", stand: "#8d99ae", base: "#6f73a6", feed: "#ff6b9d", feedArm: "#c9cfe6" } as const;
export const SPOON = { silver: "#e4e7f5", shade: "#b4b9d6", shine: "#ffffff" } as const;

/** The giant crystals of the garden, one in each crystal colour and one in gold. */
export const GIANT_CRYSTALS = ["#7fe3ff", "#b79cff", "#ff9fd6", "#8ff0b8", "#ffe066"] as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  rock: [ROCK.light, ROCK.dark, ROCK.deep, TOWER.rock, TOWER.rockDark, TOWER.band, TOWER.top, POOL_STONE.top, POOL_STONE.side],
  cloth: [PICNIC.cloth, PICNIC.check, PICNIC.edge, FLAG.cloth, FLAG.clothShade],
  metal: [ROCKET.noseShade, ROCKET.fin, ROCKET.finShade, ROCKET.band, ROCKET.bodyShade, ROCKET.bell, ROCKET.rampDark, ROCKET.foot, DISH.stand, SPOON.silver, SPOON.shade],
  lamp: POOL_STAR.heart,
  crystal: CRYSTALS,
});
