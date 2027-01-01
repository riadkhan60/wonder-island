/**
 * The colours of Skylark Airfield: a bright morning with a light breeze, the
 * best weather there is for flying. A deep blue sky over a pale horizon, lawns
 * mown in stripes, a slate runway with white marks and a pale apron. All that
 * is built or flies is cream, signal red or sky blue, and only Buttercup is
 * the yellow of a buttercup.
 */
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#1c76da",
  middle: "#74bcf8",
  horizon: "#d8f0ff",
  sun: "#fff8dd",
  /** The horizon as the picture shows it: from up in the plane there is no line where the sea ends. */
} as const;

export const LIGHT = {
  sun: "#fff4dd",
  skyBounce: "#dfecff",
  // The lawns throw a little of their green back up.
  groundBounce: "#e0ecc4",
} as const;

export const WATER = { shallow: "#77d2f2", deep: "#2a86d6", foam: "#ffffff" } as const;

export const GROUND = {
  /** Meadow grass in two greens. */
  grass: "#8fcf62",
  grassDeep: "#70b956",
  /** Under the trees and round everything that stands. */
  grassShade: "#4a9156",
  /** Up on the hills, where it is drier. */
  hill: "#b5d96a",
  /** The lawns of the airfield, cut short: the two tones of their stripes. */
  mown: ["#a9e06f", "#93d05e"],
  /** The paths: packed pale sand, with a darker band along either edge. */
  path: "#f8e6c0",
  pathEdge: "#dcbd88",
  /** Pale gravel under the spiral hedge. */
  gravel: "#f1e4cb",
  /** The lagoon of the World Garden: a blue bed, for a sea on a map is blue, and a rim of pale stone. */
  lagoonBed: "#5cbbe8",
  lagoonRim: "#f1e6c4",
  /** The beach round the island. */
  shore: "#f9e7bf",
  wetShore: "#dfc698",
  seaBed: "#2a86d6",
  /** The rock the lighthouse stands on. */
  rock: "#c3bcb4",
  rockDeep: "#9f9891",
} as const;

/**
 * The World Garden: land is green and lies in a blue sea, as on a map. Each
 * continent has a green of its own and, along its coast, flowers in a colour
 * of its own; where there is ice in the real world the lawn is under snow.
 */
export const GARDEN = {
  /** The kerb of pale stone round every land. */
  kerb: "#f7eedb",
  snow: "#f4f9ff",
  lawns: {
    "north-america": "#8ccf5e",
    "south-america": "#74c25a",
    europe: "#9bd86a",
    africa: "#a9d660",
    asia: "#80ca64",
    australia: "#b3d568",
  },
  /** Orange marigolds, pink clover, red tulips, purple sage, cream primroses and brown heather. */
  flowers: {
    "north-america": "#ff8c1a",
    "south-america": "#ff7dbd",
    europe: "#e6323c",
    africa: "#8a55d8",
    asia: "#fff3b4",
    australia: "#9c4a2c",
    antarctica: null,
  },
  /** The sands of the Sahara, the forest of the Amazon and the red earth in the middle of Australia. */
  sand: "#f3d68c",
  forest: "#3d9455",
  redEarth: "#dd8a50",
  river: "#48b2ea",
} as const;

/**
 * What the hedge animals of the World Garden are planted with: three greens,
 * from old leaves to young shoots, and blossoms where an animal is white or
 * has a bright beak.
 */
export const HEDGE = {
  deep: "#2f7d42",
  leaf: "#57ac4a",
  young: "#b2dc5e",
  white: "#fbfaf1",
  orange: "#ff9d35",
  red: "#ea4b40",
  pink: "#ff9dbb",
  /** Ripe berries, for noses and hooves. */
  berry: "#43303f",
} as const;

/** What is paved, and what is painted on it. */
export const PAVING = {
  tarmac: "#6f7c98",
  /** Where wheels touch down: a little darker, in short streaks. */
  rubber: "#5f6b87",
  /** The slabs of the apron and of the hangars' floors, in two tones that take turns. */
  concrete: ["#dde2ea", "#d2d9e3"],
  /** The marks on the runway. */
  line: "#fffdf4",
  /** The lines a plane rolls along to get to the runway. */
  taxi: "#ffb400",
  /** The compass rose: north is red, the other three are navy, and so is the ring. */
  rose: "#2c4a80",
  north: "#ef4a3c",
  /** The flower that marks each place where Buttercup waits: its petals and its eye. */
  petal: "#ffcf1f",
  eye: "#f59a0c",
  /** The warm tiles of the terminal's terrace, in two tones that take turns, and the row along its edge. */
  tiles: ["#f4cfb2", "#eabb9a"],
  tileEdge: "#d99c78",
  /** The flat stones to Milo's door. */
  stone: "#ddd6ca",
} as const;

/**
 * What is built: cream walls with signal red and sky blue, frames in navy, and
 * wood where one walks and sits. Nothing of it is the yellow of a buttercup.
 */
export const PAINT = {
  cream: "#fff6e6",
  creamDeep: "#ecdcc0",
  /** The inside of the hangars, where the sun does not come in: nearly white, or it would look dingy. */
  lining: "#fdfdff",
  white: "#fbfcfd",
  red: "#e8483f",
  redDeep: "#b8362f",
  sky: "#3f9fe8",
  skyDeep: "#2b74b8",
  navy: "#2f4a7d",
  /** The letters on the signs, and nothing else. */
  ink: "#233a69",
  /** Window glass: darker below, and paler where the sky is in it. */
  glass: "#86cbf2",
  glassHigh: "#c6eafb",
  lamp: "#fff0b3",
  /** The dark inside an open door. */
  dark: "#3a3230",
  metal: "#b9c5d3",
} as const;

export const WOOD = { light: "#d9a869", mid: "#bd8a4f", dark: "#7f5632" } as const;
export const STONE = { light: "#d8d1c5", mid: "#bdb5a8", dark: "#a0988c" } as const;

/**
 * What grows. The leaves of each kind of tree come in three greens: dark
 * pines, oaks a little lighter, and birches lightest of all.
 */
export const LEAVES = {
  pine: ["#2f8f5a", "#3b9c60", "#288056"],
  oak: ["#54a043", "#5ba53f", "#489340"],
  birch: ["#b6e6a0", "#cdf0a8", "#9fd8a8"],
} as const;
/** What does not take the green of the leaves: the trunks, the marks on a birch's white bark, and the roses in the bushes. */
export const BARK = { pine: "#8c6140", oak: "#7b5a3e", birch: "#f4f0e8", mark: "#4d4742", rose: "#ff8fb4", roseLight: "#ffd3e0" } as const;
export const BUSHES = ["#3f9650", "#4ba357", "#378b56"] as const;
export const TUFTS = ["#79c457", "#a6da6c", "#5fb053"] as const;
/** Poppies, cornflowers, daisies and mallows. */
export const FLOWERS = ["#f2503f", "#5b87f5", "#ffffff", "#f58ac6"] as const;
export const ROCKS = { light: "#e6e1d8", dark: "#bbb4ab" } as const;

/** Milo's plane is the only thing that is built here in this yellow: a child finds her with one look. */
export const BUTTERCUP = "#ffc928";

/**
 * The planes, each in a colour that nobody takes for another's, with its nose
 * and the tips of its wings in a second one, and the colours of the sign that
 * is painted on it. Marco paints: his is white, with a blot of every colour.
 */
export const PLANES = {
  milo: { color: BUTTERCUP, tip: PAINT.red, sign: { sky: PAINT.skyDeep, petals: "#ffe04a", heart: "#f58a1c" } },
  suki: { color: "#8a62dc", tip: "#ffb38a", sign: { moon: "#fff0dc" } },
  amelia: { color: "#2f62c9", tip: "#ff9a4a", sign: { cloud: "#ffffff" } },
  marco: { color: "#fdfaf2", tip: "#2fae6b", sign: { red: "#e63b3f", blue: "#2f7fe0", purple: "#8a62dc" } },
  stefan: { color: "#e2433c", tip: "#2f4a7d", sign: { paper: "#FFFAF0", flap: "#c9d8ee" } },
  quinn: { color: "#14a79c", tip: "#ff8f5a", sign: { sun: "#FFF3C4" } },
  yasmin: { color: "#ff86b8", tip: "#6f483d", sign: { heart: "#fff6f8" } },
  rufus: { color: "#ff8a1e", tip: "#5b667e", sign: { crate: "#ffe3b8", band: "#a8622a" } },
} as const;

/** What the crates of Level Load are painted: Rufus's as his plane is, and Milo's blue. */
export const CRATE_PAINTS = {
  milo: { wood: PAINT.sky, edge: PAINT.skyDeep },
  rufus: { wood: PLANES.rufus.color, edge: "#c8640c" },
} as const;

/** What all the planes are made of besides: cream bellies, white bands and floats, brown leather, dark insides. */
export const PLANE_TRIM = {
  belly: "#FFF3DC",
  band: "#fdfdff",
  float: "#f7f8fb",
  leather: "#8f5f3f",
  leatherLight: "#b98458",
  inside: "#54465c",
  grip: "#2f3647",
  tyre: "#3a3f4e",
  hub: "#f3f5f8",
  metal: PAINT.metal,
  glass: "#cdeeff",
  blade: "#c08a52",
  bladeTip: "#fff6e6",
} as const;

/** The three clouds that hold him: white on top, and as blue as the sky underneath. */
export const PUFF = { top: "#ffffff", below: "#a9cdf2" } as const;

/** The two flower beds: the pale line round each, the colour painted under its flowers, the row along its edge and all the others. */
export const BEDS_OF_FLOWERS = {
  line: "#fff4e0",
  heart: { soil: "#cf2f48", edge: "#ffd9e2", middle: "#f0405a" },
  star: { soil: "#ec7a1c", edge: "#fff0cf", middle: "#ff8f2e" },
} as const;

/** What is sown in the fields: the soil, and for each kind of row its plants and the strip of colour under them. */
export const CROPS = {
  lavender: { soil: "#d3c096", rows: [{ plant: "#a487f5", under: "#8767da" }] },
  wheat: { soil: "#c4923f", rows: [{ plant: "#ffdc93", under: "#e3ae49" }] },
  tulips: { soil: "#7b5b40", rows: [{ plant: "#f4493d", under: "#d43a42" }, { plant: "#ff93b8", under: "#ea6a93" }] },
  cabbages: { soil: "#6f5139", rows: [{ plant: "#8fdcc0", under: "#3f8f7c" }] },
} as const;

/** The tallest pine and the round house in it, woven of straw. */
export const NEST = {
  bark: "#8c6140",
  needles: "#2f8b59",
  needlesHigh: "#4bae6c",
  straw: "#e0bb80",
  strawDeep: "#c39a62",
  /** A cushion in a colour of its own for each of the five gliders. */
  cushions: ["#ff9fb8", "#8ed6c0", "#b39cf0", "#ffb482", "#9ccdf7"],
} as const;

/** The three hat boxes: each in a colour of its own, with a stripe and a ribbon. */
export const HAT_BOX_PAINTS = [
  { box: "#ff8fae", stripe: "#ffc4d3", ribbon: "#c93a63" },
  { box: "#5cc6ac", stripe: "#a5e4d3", ribbon: "#1f7f6b" },
  { box: "#9478e2", stripe: "#c5b4f5", ribbon: "#5a3db0" },
] as const;

/** What is left to see of a propeller that goes round quickly. */
export const DISC = "#FFF6E0";

/** The stripes of colored smoke behind a loop. */
export const SMOKE = ["#f2574c", "#ff9f3f", "#ffd84a", "#4cc27a", "#4a9df0", "#a874e6"] as const;

/** What she leaves on the water: foam along both edges and a paler blue between them; what splashes up as she comes down on it, and the dust her wheels throw up on land. */
export const FOAM = ["#ffffff", "#9fdcf6", "#ffffff"] as const;
export const SPRAY = ["#ffffff", "#d3f0fd", "#9fdcf6"] as const;
export const DUST = ["#ffffff", "#f3ead9", "#dfe6ee"] as const;

/** Milo's parachute: its panels outside, the same inside where the sun only shines through, and its strings. */
export const PARACHUTE_CLOTH = { panels: [PAINT.red, PAINT.cream], inside: ["#c93f38", "#e3dac9"], string: "#f3ead9" } as const;

/** The frames of the two games that are played standing still, round a hold of the cargo plane or a card in the sky: the one that is picked out with the keys, and the one that is lit up to help. */
export const MARK_FRAME = { pick: "#2468d8", lit: "#ffb70f" } as const;

/** The parcels of World Post: brown paper, its sides in the shade a little darker, on a pale rope, and tied with a ribbon that is red on the first of them and blue on the second. */
export const POSTAGE = { paper: "#D99A5B", paperDark: "#bf8246", rope: "#fff3d8", ribbons: ["#d6242a", "#2468d8"] } as const;

/** The plates that the animals of the garden lie on while World Post is played: violet, which none of them has on and no lawn is, with a white edge. */
export const PLATE_COAT = { face: "#8f7fd8", rim: "#fbfcfd" } as const;

/** What Sky Drawing draws over the sea: every picture has a pen of its own, for its lines and its badges, and bright colours that fill it in at the end. */
export const DRAWN = {
  kite: { pen: "#e0342f", cloth: ["#ff9f3f", "#ffd84a", "#4cc27a", "#ff8fc4"], bows: ["#4cc27a", "#ffd84a", "#ff9f3f"] },
  fish: { pen: "#c62a72", body: "#ff8fb0", fins: "#ffd84a", cheek: "#ff4f84", eye: "#fbfcfd", pupil: "#2f4a7d" },
  rocket: { pen: "#4a2496", body: "#fff6e6", tips: "#f2574c", flame: "#ff9f3f", heart: "#ffe27a", window: "#7cc9ff" },
} as const;

/**
 * The rings of the Ring Race, of soft red and white cloth, with a chequered
 * one over the line, and the balloons they hang from. The white of the ring
 * that is flown through next turns to gold, and gold is the light round it.
 */
export const RING = {
  stripes: ["#ee3f3b", "#FFFDF6"],
  checks: ["#2a3f72", "#fffdf5"],
  balloons: ["#ff9a2e", "#3fbf7f", "#a06fe0"],
  string: "#f6efe0",
  gold: "#ffc31f",
  light: "#ffd84d",
} as const;

/** The arrow to the next ring: gold as the ring is, with a rim that shows on sky and sea, on grass and on sand. */
export const ARROW = { face: "#ffcf2b", rim: "#27407a" } as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [WOOD.light, WOOD.mid, WOOD.dark, PLANE_TRIM.blade],
  painted: [PAINT.sky, PAINT.skyDeep, PAINT.redDeep],
  bark: [BARK.pine, BARK.oak, BARK.birch, NEST.bark],
  stone: [STONE.light, STONE.mid, STONE.dark, PAVING.stone, GARDEN.kerb],
  straw: [NEST.straw, NEST.strawDeep],
  plaster: [PAINT.cream, PAINT.creamDeep, PAINT.white, PAINT.lining],
  cloth: PARACHUTE_CLOTH.inside,
  cover: NEST.cushions,
  metal: PAINT.metal,
  crown: [HEDGE.deep, HEDGE.leaf, HEDGE.young, GARDEN.forest],
  needle: [NEST.needles, NEST.needlesHigh],
  petal: [BARK.rose, BARK.roseLight],
  paper: POSTAGE.paperDark,
  lamp: PAINT.lamp,
});
