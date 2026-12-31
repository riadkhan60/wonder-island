/**
 * The colours of Sparkle Reef: pale sand under clear blue water, lit from
 * above. The water is a bright, friendly blue, never murky; the corals are
 * the colours of sweets; and whoever lives here is a warm colour, so they
 * show up against sand and water alike.
 */

import { surfaces } from "../../lib/surfaces";

/** Looking up through the water: light where the sun comes through, a deeper blue all round. */
export const SKY = {
  top: "#a6e6fb",
  middle: "#4cb9e8",
  horizon: "#2a8ed6",
  sun: "#f2feff",
} as const;

export const LIGHT = {
  // Sunlight that has come down through the water: warm still, so sand looks like sand.
  sun: "#fffaea",
  skyBounce: "#c2e9fc",
  // The pale sand throws warm light back up.
  groundBounce: "#ffeccb",
} as const;

export const GROUND = {
  /** Pale sand, with lighter patches and hollows where it is a shade deeper. */
  sand: "#f7ebcf",
  sandLight: "#fff6e3",
  sandDeep: "#ebdcc4",
  /** Trails of pink coral sand. */
  trail: "#ffbfae",
  /** The border along them. */
  pathBorder: "#ef9484",
  /** Soft shade round the foot of whatever stands on the sand. */
  shade: "#c6d0d2",
  /** The floor of the kelp forest, green with moss. */
  kelpFloor: "#b2d09a",
  /** The old coral of the ridge: lilac, and paler along its top. */
  ridge: "#d3a8e6",
  ridgeTop: "#e8ccf4",
  /** Where the sand slopes down into the deep it turns blue: first a little... */
  shelf: "#a9d3e0",
  /** ...then as blue as the water over it. */
  shallows: "#4aa6e0",
  seaBed: "#2a8ed6",
} as const;

/**
 * The blue of the deep, all round the reef. There is no shore down here, so
 * what is foam in other worlds is simply more water.
 */
export const WATER = {
  shallow: "#44a2de",
  deep: "#2a8ed6",
  foam: "#44a2de",
} as const;

/** The colours a coral can wear: rose, amber, lilac, teal and lime. None is the red of a baby seahorse. */
export const CORALS = ["#fb6fc0", "#ffb83a", "#b98cf2", "#3fd0c0", "#9bdc4a"] as const;

/** The sand of a little garden, one for each colour of its corals: moss and tiny things grow on it. Never the pink of a trail. */
export const GARDEN_SAND = ["#cfa8ee", "#ffd079", "#c3a6f0", "#8fdcc8", "#b9dc84"] as const;

export const KELP = { blade: "#4fae4a", bladeLight: "#8fd45e", stalk: "#3f8f4a" } as const;

/** The colours of the shells and starfish that lie on the sand. */
export const SHELLS = ["#ff9fb5", "#ffb866", "#c9a3f5", "#7fd8e8"] as const;

/** The colours of the jellyfish that drift high in the water. */
export const JELLIES = ["#ff9fd0", "#ffd98a", "#d0b3ff"] as const;

/**
 * Rocks are a cool grey with a breath of lilac, every one a shade of its own
 * between these two. Sand settles on top of them, and corals grow from a
 * foot of pale rock.
 */
export const ROCK = { light: "#d3cfe0", dark: "#9d99b8", sand: "#f4e9cf", foot: "#e3d9c6" } as const;

/** The pale lip round the mouth of a seashell, whatever colour the shell is. */
export const SHELL = { lip: "#fff5e6" } as const;

/** Sea grass: a fresher, lighter green than the kelp. */
export const SEA_GRASS = { blade: "#5fbf6a", tip: "#b5e98a" } as const;

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** The sunken ship: warm old wood, a paler deck, a golden trim along its rail, weed round its foot and a dark hole in its side. */
export const WRECK = {
  hull: "#a96a42",
  hullDark: "#86502f",
  deck: "#dcaa78",
  deckDark: "#c4905e",
  trim: "#f2c14e",
  weed: "#5fae5a",
  hole: "#3a261f",
  glass: "#2c5f80",
  brass: "#f3c64f",
  mast: "#9c6640",
  sail: "#f6efdc",
  sailShade: "#e2d6ba",
} as const;

/** Milo's submarine: sunshine yellow, with an orange stripe and door, blue round windows and grey skids. */
export const SUB = {
  body: "#ffcd1a",
  bodyShade: "#f5b816",
  stripe: "#e2364a",
  window: "#4fbfe8",
  windowShine: "#d6f6ff",
  rim: "#ff9b3d",
  door: "#ff7a4f",
  doorDark: "#d65a36",
  skid: "#8a8fb3",
} as const;

/** The four table corals, one colour each, paler on top where Milo lands. */
export const TABLE_TINTS = [
  { top: "#ffc4df", side: "#f27cb9" },
  { top: "#ffe3a3", side: "#f6a93c" },
  { top: "#e2d3ff", side: "#a98af0" },
  { top: "#b4f2e4", side: "#38c4b0" },
] as const;

/** The giant clam: a lilac shell with a pale lip, soft pink inside, and a pearl. */
export const PEARL_CLAM = { shell: "#9f86e8", shellDark: "#7a62c8", lip: "#e4d8ff", inside: "#ffc9dd", pearl: "#fffbf4", pearlShade: "#eadff7" } as const;

/** The rim of rock round a bubble vent, and the dark hole in its middle the bubbles come out of. */
export const VENT_ROCK = { light: "#b9b1d0", dark: "#8d86aa", mouth: "#3b3664" } as const;

/** The hoops of woven sea grass, with an orange float on top, tied to the sand by a pale line. */
export const HOOP = { weave: "#8ad468", weaveDark: "#4f9f4a", float: "#ff8a5c", line: "#efe4c8" } as const;

/** Stone for the arch and Opal's den: pale lilac grey, with moss on top. */
export const STONE = { light: "#cfc8e2", mid: "#aea6c9", dark: "#8a82a8", moss: "#8fcf74" } as const;

/** The doorway of Opal's den. */
export const DOORWAY = "#3a3658";

/** The old anchor: dark iron with patches of rust. */
export const IRON = { iron: "#7f7393", ironDark: "#5e5470", chain: "#6d6282", rust: "#d08a5a" } as const;

/** The treasure chest: dark wood, gold bands, gold coins and a pink gem. */
export const TREASURE = { wood: "#a8683e", woodDark: "#7f4b2b", band: "#eeb43e", gold: "#ffdf5e", goldDark: "#f2b430", gem: "#ff5fa8" } as const;

/** The old diving helmet: brass, with round windows of blue glass. */
export const BRASS = { brass: "#f0b84f", brassDark: "#c98c2e", glass: "#4fa9cf", glassShine: "#d9f5ff", bolt: "#fff0c2" } as const;

/** The four brain corals, one colour each. */
export const BRAIN_TINTS = ["#f9a8c9", "#c3e07a", "#86dccb", "#b3a5f2"] as const;

/** The five giant anemones, one colour each. */
export const ANEMONE_TINTS = ["#ff8fc6", "#ffcf57", "#c39cff", "#6ee0c6", "#a8e05f"] as const;

/** Della's finish flag: checks of white and deep blue. */
export const FLAG_CHECKS = { light: "#ffffff", dark: "#33406b", pole: "#f6f1e4" } as const;

/** Simon's nursery: a bed of soft green sea grass, with five pink coral cradles. */
export const NURSERY_BED = { bed: "#9ed683", bedEdge: "#78c266", cradle: "#ffbfe4", cradleDark: "#ee8fc6" } as const;

// ---------------------------------------------------------------------------
// Sea life
// ---------------------------------------------------------------------------

/**
 * The little fish, one colour for each shoal: sunshine yellow, bubblegum
 * pink, lime and violet. All of them stand out against the blue, and none is
 * the coral red of a baby seahorse.
 */
export const FISH = ["#ffd84a", "#ff66c4", "#86e05e", "#b45cff"] as const;

/** What every little fish has, whatever its colour: a pale belly, and dark eyes with a spot of shine, the bright water above caught in them. */
export const FISH_PARTS = { belly: "#fff4dc", eye: "#2a2440", shine: "#eaf8ff" } as const;

/** The rays: a deep blue back with pale spots, and white underneath. */
export const RAY = { back: "#3d4f9a", spot: "#a9c2f4", belly: "#f3f6ff" } as const;

/** The whale: blue-grey above, pale below, with grooves down its throat. */
export const WHALE_SKIN = { back: "#426495", belly: "#e3eaf3", groove: "#b8c7db", eye: "#1f2540" } as const;

/** Bubbles: a bright rim round a faint middle, with a spot of shine. */
export const BUBBLE = { rim: "#ffffff", fill: "#cdefff", shine: "#ffffff" } as const;

/** The shafts of sunlight that slant down through the water. */
export const SUNBEAM = "#fff8d6";

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [WRECK.hull, WRECK.hullDark, WRECK.deck, WRECK.deckDark, WRECK.mast, TREASURE.wood, TREASURE.woodDark],
  rock: [ROCK.dark, ROCK.foot, VENT_ROCK.light, VENT_ROCK.dark, STONE.light, STONE.mid, STONE.dark],
  straw: [HOOP.weave, HOOP.weaveDark],
  cloth: [WRECK.sail, WRECK.sailShade],
  metal: [SUB.body, SUB.bodyShade, SUB.skid, IRON.iron, IRON.ironDark, IRON.chain, TREASURE.band, BRASS.brass, BRASS.brassDark],
  leaf: [KELP.blade, KELP.bladeLight, KELP.stalk, SEA_GRASS.blade, SEA_GRASS.tip, WRECK.weed, NURSERY_BED.bed, NURSERY_BED.bedEdge],
  moss: STONE.moss,
});
