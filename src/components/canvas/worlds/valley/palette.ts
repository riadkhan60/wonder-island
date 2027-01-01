/**
 * The colours of Dino Valley: a fresh morning in a green valley long ago.
 * Mint sky, jade water, lush grass and warm sandstone, so that five dinosaurs
 * in five bright colours stand out wherever they are.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#4db3d8",
  middle: "#b5ebdc",
  horizon: "#f3f6c6",
  sun: "#fff6c9",
} as const;

export const LIGHT = {
  sun: "#fff1c4",
  skyBounce: "#d4f4ec",
  // So much green throws green light back up.
  groundBounce: "#b6dc88",
} as const;

export const GROUND = {
  grass: "#8fd96a",
  grassDeep: "#6cc463",
  /** Patches where the morning sun lies on the grass. */
  grassSun: "#bfe46e",
  /** Under the trees the ground is mossy. */
  moss: "#55b26c",
  /** Trails of trodden sand. */
  trail: "#f0d9a0",
  /** The border along them. */
  pathBorder: "#cb9d60",
  /** The banks of the river and the lake. */
  bank: "#e3d6a4",
  sand: "#f8e9bb",
  wetSand: "#e2d4a2",
  riverBed: "#9fd9c0",
  seaBed: "#7fd2c0",
  /** The bare upper slopes of Bubble Mountain. */
  rock: "#dcb78f",
  rockDeep: "#c69c79",
  /** The pale rim of the bowl on top. */
  rim: "#f3dfc4",
  /** The floor of the bowl, where the warm spring has left its colours. */
  spring: "#bdeede",
} as const;

export const WATER = {
  shallow: "#8fe8d0",
  deep: "#2fa5b8",
  foam: "#ffffff",
} as const;

/** The greens of the trees: jungle green, fresh green and a green that is nearly teal. */
export const TREES = ["#43b262", "#62c558", "#2fa277"] as const;

export const TRUNKS = {
  palm: "#c99c6c",
  palmDark: "#a67c52",
  cycad: "#a07753",
  cycadDark: "#7f5c40",
  pine: "#b5855d",
  pineDark: "#8f6344",
  coconut: "#8a5a3c",
} as const;

/** Little ferns, lighter at their tips. */
export const FERN = { frond: "#3fae5f", tip: "#96e281" } as const;

export const FLOWERS = ["#ff7fb0", "#ffd24a", "#ff8a4d", "#c08cff"] as const;

export const FLOWER = { stem: "#5cbf5e", heart: "#fff3b0" } as const;

export const TUFTS = ["#7fd266", "#9fe07a", "#6bc46a"] as const;

export const REEDS = { stalk: "#7cc46a", stalkDark: "#5aa85a", head: "#8a5a3c" } as const;

export const LILY = {
  pad: "#55c47f",
  padDark: "#3aa568",
  petal: "#ff9ec4",
  petalPale: "#ffd3e4",
  heart: "#ffe066",
} as const;

export const ROCK = { light: "#e1d6c6", dark: "#bdae9c" } as const;

/** The six-sided stone pillars Milo hops up. */
export const PILLAR = {
  stone: "#d2c3b0",
  stoneDark: "#a8998a",
  top: "#e6dccd",
  crack: "#8e8072",
  moss: "#7ccf6a",
} as const;

export const LAKE_STONE = { top: "#e2dacb", side: "#b3a999", moss: "#6fc47a" } as const;

/** A warm spring in a ring of stones, with a heap of big bubbles on it. */
export const FOUNTAIN = {
  stone: "#dccbb6",
  stoneDark: "#b9a68f",
  water: "#aeeee0",
  bubbles: ["#ffbddd", "#b5e2ff", "#bdf5d3", "#d6c4ff", "#FFE59A"],
  shine: "#ffffff",
} as const;

/** The big spotted eggshell Milo lives in. */
export const EGG_HOUSE = {
  shell: "#fff6e0",
  shellShade: "#eedbb8",
  inside: "#7a5f48",
  spots: ["#FF9EC4", "#7cc4f5", "#ffd95a", "#9fe58c"],
  door: "#4fb3ad",
  doorDark: "#3a9892",
  frame: "#ffffff",
  knob: "#ffd95a",
  /** A lamp is lit inside. */
  window: "#fff0a6",
  step: "#e6d2b4",
  stepDark: "#c9b292",
} as const;

export const NEST = {
  twig: "#b98863",
  twigDark: "#8f6344",
  straw: "#f4d97c",
  strawShade: "#dab85a",
  shell: "#fff6e0",
  shellShade: "#eedbb8",
  shellSpot: "#ff9a8b",
} as const;

export const ARCH = {
  stone: "#e3c6a2",
  stoneDark: "#bf9a78",
  moss: "#6fc466",
  mossDark: "#4fae5a",
} as const;

export const GIANT_EGG = {
  shell: "#fff8e8",
  shellShade: "#ECDCC0",
  /** One colour of spots for each egg. */
  spots: ["#ff9ec4", "#7cc4f5", "#ffc94d"],
} as const;

export const BOULDER = {
  tints: ["#ddd1c1", "#c6b7a5"],
  moss: "#7ccf6a",
} as const;

export const GIANT_FERN = { frond: "#3fae5f", tip: "#9be585", stalk: "#7a9a4a", curl: "#b9e06c" } as const;

/** The friendly flyers that circle the mountain. */
export const PTEROSAUR = {
  body: "#ff9d6b",
  wing: "#ffc48a",
  tip: "#e87a4a",
  crest: "#ff6f8a",
  beak: "#FFE08A",
} as const;

/** The knobs on the bridge posts wear the colours of the five dinosaur friends. */
export const BRIDGE_KNOBS = ["#ff9a8b", "#b79cf5", "#7fd67a", "#7cc4f5", "#ffb565"] as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [TRUNKS.coconut, REEDS.head],
  painted: [EGG_HOUSE.door, EGG_HOUSE.doorDark],
  bark: [TRUNKS.palm, TRUNKS.palmDark, TRUNKS.cycad, TRUNKS.cycadDark, TRUNKS.pine, TRUNKS.pineDark],
  rock: [
    PILLAR.stone, PILLAR.stoneDark, PILLAR.top, LAKE_STONE.top, LAKE_STONE.side, FOUNTAIN.stone, FOUNTAIN.stoneDark, ARCH.stone,
    ARCH.stoneDark, BOULDER.tints,
  ],
  straw: [NEST.straw, NEST.strawShade],
  plaster: [EGG_HOUSE.shell, EGG_HOUSE.shellShade],
  leaf: [FERN, GIANT_FERN.frond, GIANT_FERN.tip, LILY.pad, LILY.padDark],
  petal: [LILY.petal, LILY.petalPale],
  moss: [PILLAR.moss, LAKE_STONE.moss, ARCH.moss, ARCH.mossDark],
  lamp: EGG_HOUSE.window,
});
