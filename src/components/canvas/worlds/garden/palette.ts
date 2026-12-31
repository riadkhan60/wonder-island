/**
 * The colours of Dewdrop Garden: a garden just after sunrise, with dew on
 * everything. A peach sky low down and a clear blue one above, deep fresh
 * greens, petals in four bright colours, terracotta pots, and a pale, cool
 * shine wherever there is a drop of water.
 */
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#6fb4ea",
  middle: "#c4e3f2",
  horizon: "#ffeed9",
  sun: "#fff1c9",
} as const;

export const LIGHT = {
  sun: "#ffeccb",
  skyBounce: "#d8ecff",
  groundBounce: "#b9dc92",
} as const;

export const WATER = { shallow: "#8fdcd2", deep: "#3a9cc0", foam: "#f4fffb" } as const;

export const GROUND = {
  grass: "#7cc25c",
  grassDeep: "#5fae52",
  grassShade: "#4f9560",
  /** The moss on the hill and the islet. */
  moss: "#9ccb4f",
  /** The sandy bed the paving stones lie in. */
  path: "#dcc294",
  /** The border along them. */
  pathBorder: "#b4925e",
  /** Dug earth: the vegetable patch, and a ring of it under every game's ground. */
  soil: "#8a6243",
  soilLight: "#a57a55",
  bank: "#9c9468",
  pondBed: "#5a9f94",
  shore: "#f1dfb4",
  wetShore: "#d9c696",
  seaBed: "#3b98c4",
} as const;

/** Four colours of petals, each a child can name: pink, yellow, purple and orange. */
export const PETALS = ["#ff86b3", "#ffd84d", "#a883ec", "#ff9550"] as const;
export const FLOWER = {
  stem: "#4e9e4a",
  stemFoot: "#3f8444",
  leaf: "#62b354",
  leafShade: "#4a9a48",
  heart: "#ffc637",
  heartShade: "#e59a2b",
  /** The inside of a bell and a cup, a shade deeper than the outside. */
  inside: "#dcdcdc",
} as const;

export const BLADES = ["#6fbd55", "#57a94f", "#8bcb5c"] as const;
export const TUFTS = ["#5da84e", "#6fb853", "#4c9a50"] as const;
export const CLOVER = { leaf: "#4f9f52", mark: "#a9d98c", flower: "#f58fc0", flowerTop: "#ffd0e6" } as const;
export const REED = { stem: "#7faf55", head: "#8a5a3a", leaf: "#6ca24e" } as const;
export const ROCKS = { light: "#b9b4a8", dark: "#8f8c88", foot: "#c9c9c9" } as const;

/** A drop of dew: deeper at its foot, nearly white at its top, with a bright spot. */
export const DEW = { low: "#6fc3e6", high: "#d6f4ff", shine: "#ffffff" } as const;

export const PAVING = ["#e9ddc8", "#ddcdb4", "#d3c6b8"] as const;

export const POT = { clay: "#d9774d", clayShade: "#b95c39", rim: "#e58a5f", top: "#c8683f", hole: "#7a3d28" } as const;
/** Each pot house's own paint, round its door and windows. */
export const POT_TRIMS = ["#3fa7c4", "#ffd257", "#f27aa8"] as const;
export const DOOR = { wood: "#8a5a36", woodLight: "#a87146", knob: "#ffd257", glass: "#fff0b0" } as const;

export const CHINA = { body: "#fdf6e9", shade: "#e6d8c2", blue: "#4a7fd0", blueLight: "#8fb4ea" } as const;
export const LEAFY = { roof: "#8fce55", roofShade: "#5fa845", vein: "#d5ef9f", wall: "#f5e6c4", stalk: "#6e9c3c" } as const;
export const CAN = { body: "#4f9fd8", shade: "#377cb3", band: "#f7fbff", inside: "#2a5f8a", rose: "#ffd257", roseHole: "#8a6a24" } as const;
export const APPLE_PAINT = { red: "#e8483f", glow: "#ffb84d", stalk: "#6e4a2f", leaf: "#6bb84a", shine: "#ffd6cc" } as const;
export const SILK = { deck: "#dfe9f3", strand: "#ffffff", knot: "#b9cbe0", post: "#a9825a", postTop: "#c39c70" } as const;
export const PAD = { top: "#58b26a", edge: "#3f9058", vein: "#8fd48f", flower: "#ffb3cf", heart: "#ffd84d" } as const;
/** The leaves Shimmer lands on: paler than any other leaf, with a yellow ring to be seen from the air. */
export const LANDING = { leaf: "#a6dc6a", edge: "#79b84c", ring: "#ffd23f", mark: "#ffffff" } as const;
export const FLUFF = { white: "#ffffff", shade: "#e9e4f2", seed: "#a88860" } as const;
export const TWIG = { wood: "#9a7048", light: "#b98c5e" } as const;

/** Shimmer, bright pink-violet as no leaf or water is, and the three who fly round the pond with her. */
export const DRAGONFLY = { shade: "#c9c9c9", belly: "#fff1f8", ring: "#ffe27a", eye: "#2b2433", wing: "#e6f6ff", vein: "#9fd3ee", saddle: "#ff8a4c", saddleEdge: "#ffd257" } as const;
export const FLYERS = { shimmer: "#c768e8", glint: "#ffbd2e", twizzle: "#ff7352", sunbeam: "#4a7be0" } as const;

/** The rings of bent reed over the pond: resting, next, and lit up to help. */
export const RINGS = { rest: "#d8efc4", next: "#ffd23f", lit: "#FF9A3C", bow: "#ff86b3" } as const;

/** Anton's cabbages, green and red, and his carrots, on ridges a little darker than the ground of his patch. */
export const VEGETABLES = {
  cabbage: { heart: "#d9efa6", leaf: "#a3d077", outer: "#6cab5b" },
  redCabbage: { heart: "#dba3d6", leaf: "#b26fb5", outer: "#7f4f96" },
  carrot: "#ff8b33",
  carrotLeaf: "#3f9a48",
  carrotLeafLight: "#6cc257",
  ridge: "#5f402b",
  ridgeTop: "#7b563a",
} as const;

/** What the games are played with. */
export const PLAY = {
  furrow: "#6f4c33",
  mound: "#7b563a",
  hole: "#33200f",
  holeRim: "#94694a",
  seed: "#f4dfa8",
  sprout: "#7fd04f",
  sproutTop: "#b9ec7c",
  dewLeaf: "#5fbf62",
  dewLeafRim: "#3f9a52",
  dewLeafVein: "#a6e08e",
  dewStalk: "#b7dd80",
  board: "#fff6e3",
  boardRim: "#a9764a",
  butterfly: "#5b4a78",
  plain: "#ffffff",
  grid: "#b9add0",
  brush: "#ff8a3c",
  help: "#ffd23f",
  cloth: "#fff8ee",
  clothEdge: "#ff9fbd",
  mushroom: "#e9d9bd",
  mushroomTop: "#d9574a",
  sponge: "#f3c778",
  cream: "#FFFAF0",
  icing: "#FF9EC4",
  icingEdge: "#ec7fac",
  plate: "#8fb4ea",
  plateRim: "#4a7fd0",
  cutter: "#f7fbff",
  cutterEdge: "#5d7ea3",
  cutterGrip: "#4FAE5A",
  drumSkin: "#b9e27a",
  drumSkinRing: "#8cc450",
  drumShell: "#a9693c",
  drumShellShade: "#7d4a28",
  beat: "#ff8a3c",
  beatHeart: "#ffe27a",
  rest: "#ffffff",
  unknown: "#9fc7a0",
  light: "#ffe14d",
  tapped: "#4fc463",
} as const;
/** The three paints of the butterfly, as light, middling and dark as they are different. */
export const PAINTS = ["#ffd23f", "#ee5a7c", "#2f62c9"] as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [DOOR.wood, DOOR.woodLight, SILK.post, SILK.postTop, TWIG.wood, TWIG.light, PLAY.boardRim],
  rock: [ROCKS.light, ROCKS.dark, ROCKS.foot],
  stone: PAVING,
  plaster: [LEAFY.wall, POT.clay, POT.clayShade, POT.rim, POT.top],
  cloth: SILK.deck,
  metal: [CAN.body, CAN.shade],
  leaf: [
    FLOWER.stem, FLOWER.stemFoot, FLOWER.leaf, FLOWER.leafShade, CLOVER.leaf, REED.stem, REED.leaf, LEAFY.roof, LEAFY.roofShade,
    LEAFY.stalk, APPLE_PAINT.leaf, PAD.top, PAD.edge, LANDING.leaf, LANDING.edge, VEGETABLES.cabbage.leaf, VEGETABLES.cabbage.outer,
    VEGETABLES.redCabbage.leaf, VEGETABLES.redCabbage.outer, VEGETABLES.carrotLeaf, VEGETABLES.carrotLeafLight, PLAY.dewLeaf,
    PLAY.dewLeafRim,
  ],
  petal: [CLOVER.flower, CLOVER.flowerTop, PAD.flower],
  earth: [VEGETABLES.ridge, VEGETABLES.ridgeTop, PLAY.furrow, PLAY.holeRim],
  lamp: DOOR.glass,
});
