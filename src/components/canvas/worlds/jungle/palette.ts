/**
 * The colours of Jungle Falls: a warm, damp morning in the rainforest.
 * Deep fresh greens from the river to the top of the plateau, red-earth
 * trails, grey-green rock under the waterfall and bright flowers everywhere,
 * so that the five jungle friends and their games stand out against the
 * leaves.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#3aa2dc",
  middle: "#a3dbe6",
  horizon: "#e2f3df",
  sun: "#fff6cf",
} as const;

export const LIGHT = {
  sun: "#fff0c6",
  skyBounce: "#cdeee4",
  // So many leaves throw a green light back up.
  groundBounce: "#a3cf8d",
} as const;

export const GROUND = {
  /** The jungle floor, with deeper and sunnier patches. */
  grass: "#63b24a",
  grassDeep: "#4f9d43",
  grassSun: "#8fca55",
  /** Soft moss near the water, brighter and yellower. */
  moss: "#7fc255",
  /** In the shade of the trees the floor is darker. */
  shade: "#3f8a44",
  /** Trails of trodden red earth. */
  trail: "#c48a57",
  /** The border along them. */
  pathBorder: "#9c6a43",
  /** Up on the plateau the trails are worn paler. */
  trailPale: "#d6a874",
  /** The muddy banks of the river and the pools. */
  bank: "#a08a5c",
  sand: "#f3e2ad",
  wetSand: "#d8c38f",
  riverBed: "#7eb38b",
  seaBed: "#6cc6b4",
  /** The rock of the cliff under the waterfall, in bands, with moss in its cracks. */
  rock: "#9aa59c",
  rockMoss: "#6faa58",
} as const;

export const WATER = {
  shallow: "#8fe7d5",
  deep: "#2a9cab",
  foam: "#ffffff",
} as const;

/** The greens of the trees: fresh, deep and a little blue. */
export const TREES = ["#56b04a", "#6cc256", "#3f9a52"] as const;

/** The leafy bushes, a little brighter than the trees. */
export const BUSHES = ["#5db84f", "#76c95a", "#4aa457"] as const;

/** Ferns: three greens, never brown. */
export const FERNS = ["#72c95a", "#5cb851", "#86d563"] as const;

export const TRUNKS = {
  canopy: "#8b6a4e",
  canopyDark: "#674d3a",
  palm: "#b79469",
  palmDark: "#8f6f4e",
  /** A banana plant has no wood: its stem is green and juicy. */
  banana: "#9cc865",
  bananaDark: "#76a850",
  coconut: "#7b5336",
} as const;

/** Vines that hang from the trees, and the little leaves on them. */
export const VINE = { rope: "#4f8f3c", leaf: "#68b84c" } as const;

export const BANANA = { fruit: "#ffd94a", fruitShade: "#e8b92e", bud: "#b0466f", stalk: "#7aa852" } as const;

/** The jungle flowers: hot pink, orange, purple and red. */
export const FLOWERS = ["#ff6fae", "#ffa834", "#a982ff", "#ff5d63"] as const;

export const FLOWER = { stem: "#5ea845", heart: "#fff08a", leaf: "#4f9e42" } as const;

/** Cattails by the water: green stalks and blades with brown velvet heads. */
export const REEDS = { stalk: "#86bd5c", stalkDark: "#5f9a48", head: "#8a5a3b", leaf: "#6aac4e" } as const;

export const LILY = {
  pad: "#4db66a",
  padDark: "#3c9a58",
  petal: "#ffb2d3",
  petalPale: "#ffe0ec",
  heart: "#ffd84a",
} as const;

/** Pebbles and boulders: grey-green stone, mossy on top. */
export const ROCK = { light: "#bfc5bb", dark: "#939d94", moss: "#6fb653" } as const;

/** The rock face under the waterfall: warm grey stone in ledges, moss on the ledges, and dark wet stone behind the falling water. */
export const CLIFF = {
  stone: "#b4b2a4",
  light: "#cac6b5",
  warm: "#a9a291",
  dark: "#8f8f84",
  wet: "#7d8a86",
  wetDark: "#6a7774",
  moss: "#6aaa52",
  mossLight: "#86c35e",
} as const;

/** The four great mossy boulders. */
export const BOULDER = { stone: "#a3aaa5", stoneDark: "#7b8681", moss: "#69b44f", mossDark: "#4f9a43", fern: "#7fcf5f" } as const;

/** The giant leaves near Fern. */
export const GIANT_LEAF = { leaf: "#4fae57", leafLight: "#7fd27a", vein: "#c6f0a8", stalk: "#6aa84d" } as const;

/** The great kapok tree: pale grey bark, and a crown of its own deep green. */
export const KAPOK = {
  bark: "#b3a691",
  barkDark: "#8b7e6b",
  crown: "#4ea34a",
  crownLight: "#6fc05a",
  pod: "#d9c79a",
} as const;

/** The tree stumps Milo hops up. */
export const STUMP = {
  bark: "#8a6446",
  barkDark: "#634632",
  top: "#ecca98",
  ring: "#c99c6b",
  heart: "#b9875a",
  moss: "#7cc35a",
  cap: "#ff6b5a",
  capSpot: "#fff6e8",
  stem: "#f6ead4",
} as const;

/** The stepping stones in the plunge pool. */
export const POOL_STONE = { top: "#cbd1c8", side: "#8c9993", moss: "#79c25a" } as const;

/** The giant flowers Milo bounces on. Each has petals in one of these colours, with pale spots. */
export const BIG_FLOWER = {
  petals: ["#ff6fae", "#ff9a3c", "#a982ff", "#ff5d63"],
  petalShade: ["#e2508f", "#e27d26", "#8c67e6", "#e0434d"],
  spot: "#fff3f6",
  middle: "#ffd94a",
  middleShade: "#f2b02e",
  speck: "#fff6c2",
  base: "#5aa84a",
  leaf: "#4f9e45",
} as const;

/** Milo's wooden hut on stilts, with a roof of big leaves. */
export const HUT = {
  wall: "#d39a63",
  wallDark: "#b27b4a",
  board: "#c0874f",
  stilt: "#8b6a4e",
  stiltDark: "#6b503b",
  deck: "#c99560",
  deckDark: "#a8784a",
  roof: ["#58b04c", "#6fc35a", "#4a9e46"],
  roofUnder: "#3f7f3c",
  ridge: "#8b6a4e",
  door: "#ff8a5b",
  doorDark: "#e66d40",
  frame: "#fff1d6",
  knob: "#ffd95a",
  window: "#fff0a6",
  shutter: "#4fc3b0",
  ladder: "#a27a52",
  flower: "#ff6fae",
  flowerHeart: "#ffe066",
} as const;

/** Lulu's warm pool. */
export const WARM_POOL = {
  water: "#a4ebe0",
  waterDeep: "#74d6cf",
  shine: "#e6fffa",
  stone: "#cfc7b8",
  stoneDark: "#a79e8f",
  moss: "#7cc35a",
  flower: "#ff8fb3",
} as const;

/** The rope bridges: bamboo posts, planks and pale ropes. */
export const ROPE_BRIDGE = {
  plank: "#c99b62",
  plankDark: "#ad8150",
  post: "#d2bb64",
  postDark: "#aa9449",
  knot: "#9c8640",
  rope: "#ecdcae",
  leaf: "#5fb34d",
} as const;

/** The knobs on the bridge posts wear the colours of the five jungle friends. */
export const BRIDGE_KNOBS = ["#c9935f", "#6fdcb2", "#ffd43b", "#8fd65e", "#9cb0f2"] as const;

/** The waterfall and its spray. */
export const FALLS = {
  water: "#bff3ff",
  streak: "#ffffff",
  deep: "#5cc8dd",
  foam: "#ffffff",
  mist: "#f2fbff",
} as const;

/** The friendly parrots that fly over the jungle. */
export const PARROT = {
  body: "#ff5a4f",
  wing: "#3f8ff0",
  tip: "#2fbf8a",
  breast: "#ffd84a",
  tail: "#3f8ff0",
  beak: "#fff1d0",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [
    STUMP.top, HUT.wall, HUT.wallDark, HUT.board, HUT.stiltDark, HUT.deck, HUT.deckDark, HUT.ladder, ROPE_BRIDGE.plank,
    ROPE_BRIDGE.plankDark, ROPE_BRIDGE.post, ROPE_BRIDGE.postDark,
  ],
  painted: [HUT.door, HUT.doorDark, HUT.shutter],
  bark: [TRUNKS.canopy, TRUNKS.canopyDark, TRUNKS.palm, TRUNKS.palmDark, KAPOK.bark, KAPOK.barkDark, STUMP.bark, STUMP.barkDark],
  rock: [
    CLIFF.stone, CLIFF.light, CLIFF.warm, CLIFF.dark, CLIFF.wet, CLIFF.wetDark, BOULDER.stone, BOULDER.stoneDark, POOL_STONE.top,
    POOL_STONE.side, WARM_POOL.stone, WARM_POOL.stoneDark,
  ],
  leaf: [
    TRUNKS.banana, TRUNKS.bananaDark, VINE.leaf, FLOWER.leaf, REEDS.leaf, LILY.pad, LILY.padDark, BOULDER.fern, GIANT_LEAF.leaf,
    GIANT_LEAF.leafLight, BIG_FLOWER.leaf, HUT.roof, HUT.roofUnder, ROPE_BRIDGE.leaf,
  ],
  crown: [KAPOK.crown, KAPOK.crownLight],
  petal: [LILY.petal, LILY.petalPale, BIG_FLOWER.petals, BIG_FLOWER.petalShade],
  moss: [CLIFF.moss, CLIFF.mossLight, BOULDER.moss, BOULDER.mossDark, STUMP.moss, POOL_STONE.moss, ROCK.moss],
  lamp: HUT.window,
});
