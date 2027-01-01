/**
 * The colours of Maple Meadow: a golden afternoon in autumn. The grass is
 * still green, which lets the red, orange and gold of the maples sing.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#62a9e8",
  middle: "#bfe0f2",
  horizon: "#ffe9c2",
  sun: "#fff0bd",
} as const;

export const LIGHT = {
  sun: "#ffe6b3",
  skyBounce: "#dbe9ff",
  // Golden grass and fallen leaves throw warm light back up.
  groundBounce: "#f0c988",
} as const;

export const GROUND = {
  grass: "#b7d873",
  grassDeep: "#9cc964",
  /** Patches the sun has turned to gold. */
  grassGold: "#e2d778",
  /** Under the trees the ground is covered in leaves. */
  litter: "#d98f48",
  /** Trails of trodden earth. */
  trail: "#e8c794",
  /** The border along them. */
  pathBorder: "#bf8e57",
  /** The pebbly banks of the brook and the pond. */
  bank: "#dcc692",
  sand: "#f6e3b4",
  wetSand: "#e3cf9c",
  brookBed: "#bcd0a6",
  seaBed: "#8fcfc4",
} as const;

export const WATER = {
  shallow: "#9be4dc",
  deep: "#3d9fd8",
  foam: "#ffffff",
} as const;

/** The crowns of the maples: scarlet, orange, amber, gold and crimson. */
export const MAPLES = ["#f2604a", "#ff8b3d", "#ffb341", "#ffd55e", "#de4f6c"] as const;

/** Fallen leaves, on the ground and on the pond. */
export const LEAVES = ["#ee5d48", "#ff9440", "#ffbd48", "#ffe07c", "#c7583c"] as const;

export const APPLE_TREE = {
  crown: "#a9cf5c",
  crownShade: "#82b24a",
  apple: "#ee4b46",
} as const;

/** Dry grass at the end of summer. */
export const TUFTS = ["#ecd272", "#dfc468", "#f4df90"] as const;

export const ROCK = { light: "#dcd4c8", dark: "#b9ae9f" } as const;

/** Orange, deep orange, and the pale kind. */
export const PUMPKINS = ["#ff9a3a", "#f57f2e", "#ffd28c"] as const;
/** The same three in the shade, for the underside of a pumpkin that has a colour of its own. */
export const PUMPKIN_SHADES = ["#e97a2c", "#dd6620", "#efb86a"] as const;

export const PUMPKIN = {
  stalk: "#7c9a48",
  leaf: "#69b85c",
  leafShade: "#4f9e4b",
} as const;

export const HAY = {
  straw: "#f4d97c",
  shade: "#dab85a",
  /** The darker rings on the end of a bale, where the straw is rolled up. */
  swirl: "#c9a44a",
  twine: "#c98a4c",
} as const;

export const WINDMILL = {
  wall: "#fff4de",
  wallShade: "#ebdabf",
  stone: "#d9cdbd",
  stoneShade: "#bdb1a2",
  roof: "#dd6a4e",
  roofDark: "#c15542",
  door: "#4fb3ad",
  doorDark: "#3a9892",
  window: "#bfeaff",
  frame: "#ffffff",
  sail: "#FFFAF0",
  sailShade: "#efe3cf",
  flag: "#ffd55e",
  sack: "#f3e3c3",
} as const;

export const SCARECROW = {
  straw: "#f4d97c",
  strawShade: "#dab85a",
  sack: "#f6e0b4",
  sackShade: "#e6c78f",
  hat: "#c98f4a",
  hatDark: "#a87238",
  band: "#de4f6c",
  shirt: "#62aee0",
  shirtShade: "#4a93c6",
  patch: "#ffd55e",
  patchRed: "#f2604a",
  scarf: "#ff8b3d",
  nose: "#ff8b3d",
  cheek: "#ffb3a6",
  bird: "#8a6a55",
  birdBreast: "#f2604a",
  beak: "#ffb341",
} as const;

/** The pumpkin Milo lives in. */
export const HOUSE = {
  body: "#ff9a3a",
  bodyShade: "#ea7a2a",
  door: "#4fb3ad",
  doorDark: "#3a9892",
  frame: "#FFF6E6",
  /** A lamp is lit inside. */
  window: "#fff0a6",
  step: "#E9C9A6",
  stalk: "#7c9a48",
  stalkDark: "#63803a",
  leaf: "#69b85c",
  leafShade: "#4f9e4b",
  lantern: "#ffd55e",
} as const;

export const CART = {
  wheel: "#8a5a3c",
  wheelLight: "#a9764f",
  iron: "#6f6a78",
} as const;

export const GOOSE = {
  body: "#b3a391",
  wing: "#9c8b7a",
  tip: "#5f5148",
  neck: "#4a4040",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [CART.wheelLight, CART.wheel],
  painted: [WINDMILL.door, WINDMILL.doorDark],
  stone: [WINDMILL.stone, WINDMILL.stoneShade],
  tiles: [WINDMILL.roof, WINDMILL.roofDark],
  straw: [HAY.straw, HAY.shade, HAY.swirl, SCARECROW.hat, SCARECROW.hatDark],
  plaster: [WINDMILL.wall, WINDMILL.wallShade],
  cloth: WINDMILL.sailShade,
  cover: [WINDMILL.sack, SCARECROW.sack, SCARECROW.sackShade, SCARECROW.shirt, SCARECROW.shirtShade],
  leaf: [PUMPKIN.leaf, PUMPKIN.leafShade],
  crown: [APPLE_TREE.crown, APPLE_TREE.crownShade],
  lamp: HOUSE.window,
});
