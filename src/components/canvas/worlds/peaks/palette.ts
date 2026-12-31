/**
 * The colours of Breezy Peaks: a crisp, sunny mountain day. A deep blue sky
 * over fresh green meadows full of flowers, lilac-grey rock on the steep
 * slopes, white snow on the upper mountain, a turquoise lake, and a wooden
 * chalet under a red roof. Whoever lives here wears something deep or bright,
 * so they show on the green below and the white above alike.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#3d86e0",
  middle: "#8fc4f7",
  horizon: "#e4f2ff",
  sun: "#fffbea",
} as const;

export const LIGHT = {
  sun: "#fff6e2",
  skyBounce: "#cfe4ff",
  // The meadows throw a little green back up.
  groundBounce: "#d9ebc6",
} as const;

export const GROUND = {
  /** Fresh meadow grass, with lighter patches in the sun and deeper ones where it grows thick. */
  grass: "#8ccf63",
  grassLight: "#9dd262",
  grassDeep: "#6cbb58",
  /** Inside the fence of the lambs' meadow: lighter still, and short. */
  meadow: "#a2d870",
  /** Shade under the trees, on the grass. */
  grassShade: "#5f9f58",
  /** Trails of trodden earth. */
  earth: "#e6d2ab",
  /** The border along them, down in the meadow and up in the snow. */
  pathBorder: "#b8986f",
  /** Bare rock on the steep slopes of the mountain. */
  rock: "#a8a3c4",
  rockDark: "#8d87a8",
  /** Snow on the upper mountain: never pure white, so the slopes keep their shape. */
  snow: "#eef4fd",
  snowCool: "#d6e3f5",
  snowWarm: "#fdf9f2",
  /** Blue shade under the snowy trees. */
  snowShade: "#c3d4ee",
  /** Trodden snow where the trails climb up into the snow. */
  trodden: "#e6d6c6",
  /** The packed snow of the sled run: a shade bluer than the snowfield, so a child can see where to race. */
  run: "#d3e2f6",
  /** The glittering lilac sand on the floor of the crystal grotto. */
  grotto: "#d9c9ee",
  /** Pebbly shore round the lake and the sea. */
  shore: "#e6dcbd",
  wetShore: "#c9c09f",
  /** The lake's bed, turquoise under its clear water. */
  lakeBed: "#6ccfd2",
  seaBed: "#3f93d4",
} as const;

export const WATER = {
  shallow: "#86dde2",
  deep: "#3a8fd6",
  foam: "#ffffff",
} as const;

/**
 * The greens a tree can be, one for each tint: firs a fresh dark green,
 * spruces a deeper blue-green, birches the light green of new leaves, and
 * one birch in every four already golden.
 */
export const NEEDLES = {
  fir: ["#3f9f62", "#4aa95c", "#358f63", "#52a66b"],
  spruce: ["#2f7f66", "#357a5c", "#2b746e", "#3d8a62"],
  birch: ["#dbea6e", "#e0ec74", "#e8e676", "#f2c447"],
} as const;

/** A birch's bark: white, with dark marks round it. */
export const BIRCH = { bark: "#f6f3ec", barkShade: "#dedad2", mark: "#4a4450" } as const;

/** Snow lying on the branches and on top of the rocks. */
export const SNOW = { cap: "#ffffff", shade: "#d7e4f6" } as const;

/** Alpine wildflowers: gentian blue, edelweiss white, alpine rose pink, buttercup yellow and violet. */
export const FLOWERS = ["#4a78f5", "#fffdf4", "#ff6fae", "#ffd43b", "#b27cff"] as const;

/** The middle of every flower, whatever its colour. */
export const FLOWER_EYE = "#ffb02e";

/** The stems and leaves of the flowers, a deeper green than the grass they grow in. */
export const FLOWER_STEM = "#4f9e48";

/** Ruby's bamboo: fresh green canes with darker rings, and leaves. */
export const BAMBOO = { cane: "#9ad35c", caneShade: "#7dbb45", ring: "#5f9a3a", leaf: "#58b84e", leafLight: "#86d468" } as const;

/** Rocks are a cool lilac grey, every one a shade of its own between these two. Moss grows on top of the low ones. */
export const ROCK = { light: "#c6bfd4", dark: "#9a93ae", moss: "#8cc463" } as const;

/** Soft heaps of snow on the upper mountain. */
export const DRIFT = { top: "#ffffff", foot: "#d5e2f4" } as const;

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Milo's chalet: honey-coloured logs on a stone foot, a red roof with white trim, green shutters and boxes of flowers. */
export const CHALET = {
  wall: "#d88f4e",
  wallDark: "#bd7840",
  log: "#c98545",
  base: "#bcb4c8",
  baseDark: "#a29ab3",
  roof: "#d9483f",
  roofDark: "#b83a33",
  trim: "#fff6e8",
  door: "#8a4f30",
  doorDark: "#6f3d24",
  knob: "#ffcf4d",
  window: "#a9e0ff",
  windowShine: "#e8f8ff",
  frame: "#fff6e8",
  shutter: "#47a865",
  heart: "#2f7f4a",
  box: "#a86b3d",
  flowers: ["#ff6f91", "#ffd43b", "#ff5d5d"],
  chimney: "#bcb4c8",
} as const;

/** The cowbells: gold, with a dark mouth, a clapper, and a strap painted white that takes the colour of the bell's note. */
export const BELL = { metal: "#f2c14e", metalShade: "#d49b2c", mouth: "#4a3a2a", clapper: "#6b5235", strap: "#ffffff", post: "#a86b3d", postTop: "#c98a55" } as const;

/**
 * The holds on Gus's climbing rock: a colour of the rainbow for each row,
 * red at the foot of the rock to violet at the top, so a row's three holds
 * always match and the colour never gives away which one is right. Each hold
 * has a pale face of its own colour for its letter, which is a dark ink; the
 * face of a hold Milo has climbed lights up gold.
 */
export const HOLD = {
  rows: ["#ff5d5d", "#ff9a3d", "#ffd23f", "#5fd068", "#2ec4b6", "#4d8ff5", "#a66ef0"],
  faces: ["#ffe1e1", "#ffe8de", "#fff3de", "#e1f3e2", "#def0ee", "#dfe7fc", "#ebe2fb"],
  lit: "#ffcc00",
  ink: "#3d3a78",
} as const;

/** The flags along the sled run and the checks on its start and finish banners. */
export const FLAGS = { red: "#ff4d4d", blue: "#2f8cf0", pole: "#ffffff", checkLight: "#ffffff", checkDark: "#33406b" } as const;

/** The posts of the start gate, striped like a stick of rock. */
export const GATE = { stripe: "#ff4d4d", white: "#ffffff", bar: "#ffcf4d" } as const;

/** The cable car: red cabins with big windows and white roofs, on a dark rope between grey towers with yellow wheels. */
export const CABLE = {
  cabin: "#e8423a",
  cabinDark: "#c2342e",
  roof: "#fff6e8",
  window: "#bfe8ff",
  frame: "#fff6e8",
  hanger: "#6f7690",
  rope: "#3f4459",
  tower: "#a5adc2",
  towerDark: "#848ca3",
  wheel: "#ffcf4d",
  hut: "#d9a066",
  hutRoof: "#7a4a35",
  hutBase: "#bcb4c8",
} as const;

/** The lambs' pens: one marked blue and one yellow, like the bells round the lambs' necks. */
export const PENS = { blue: "#3f8ff2", yellow: "#ffc21a", fence: "#b98250", fenceDark: "#93633a", post: "#a16d42" } as const;

/** Golden hay. */
export const HAY = { straw: "#f5c451", strawDark: "#d9ae44", strawLight: "#ffe596", band: "#c0563d" } as const;

/** Skye's nest: a ring of twigs, soft with down inside. */
export const NEST = { twig: "#8a5a3c", twigLight: "#a8744a", down: "#f3e6cf" } as const;

/** The crystals that glitter in the grotto. */
export const CRYSTALS = ["#7fdcff", "#ffe27a", "#ff9fd0", "#8fecc4"] as const;

/** The trampolines: a blue mat in a red frame on white legs. */
export const TRAMPOLINE = { mat: "#3f9ff5", matLight: "#7fc4ff", frame: "#ff5d5d", frameDark: "#e04848", leg: "#fff6e8" } as const;

/** The summit cairn's pennant and the snowman's hat and nose. */
export const SUMMIT = { pennant: "#ff4d4d", pole: "#fff6e8" } as const;

export const SNOWMAN = { snow: "#ffffff", snowShade: "#d6e3f5", coal: "#3b3f55", carrot: "#ff9a4d", hat: "#ff4d4d", hatBand: "#ffffff", twig: "#8a5a3c" } as const;

/** Ruby's bed of bamboo leaves, where her cubs curl up. */
export const LEAF_BED = { leaf: "#7cc95a", leafLight: "#a5dc78", leafDark: "#5ea844" } as const;

/** The wooden jetty on the lake. */
export const JETTY = { plank: "#c9935e", plankDark: "#a87344", post: "#8f5f38" } as const;

// ---------------------------------------------------------------------------
// The lambs of the round-up, and the racers of the sled run
// ---------------------------------------------------------------------------

/** The lambs: creamy fleece, soft taupe faces and legs with pink in their ears, and darker little hooves. */
export const LAMB = {
  wool: "#FFFAF0",
  woolShade: "#efe4d1",
  face: "#a08876",
  faceShade: "#8b735f",
  earInside: "#ffb3c1",
  nose: "#5e4a40",
  cheek: "#ffa3b8",
  hoof: "#5a4a40",
} as const;

/** A lamb's collar, bow and bell are in the colour of its pen, a shade darker underneath. */
export const LAMB_BELLS = {
  blue: { bell: PENS.blue, shade: "#2d6fcf" },
  yellow: { bell: PENS.yellow, shade: "#e09a00" },
} as const;

/** The marmots who race Milo down the run: round and golden brown, with pale muzzles, dark noses and two white front teeth. */
export const MARMOT = {
  fur: "#c58a50",
  furShade: "#a46d3a",
  muzzle: "#f6e3c3",
  belly: "#f0d4a6",
  nose: "#4b3431",
  teeth: "#fffcf2",
  earInside: "#e9a58f",
  paw: "#7c5435",
  cheek: "#ff9db0",
} as const;

/**
 * Every racer's own colour, a shade darker underneath: the colour of their
 * sled, and of the marmots' bobble hats. Milo's sled is red; Barley wears gold,
 * Bramble purple and Clover green, so a child can call each one by name.
 */
export const RACERS = {
  milo: { color: "#ff4f5e", dark: "#d93a4b" },
  barley: { color: "#ffc21a", dark: "#e0a000" },
  bramble: { color: "#9a62e8", dark: "#7a47c6" },
  clover: { color: "#33b46a", dark: "#23914f" },
} as const;

/** The white bobbles on the marmots' hats, and the creamy rope on every sled. */
export const SLED_TRIM = { bobble: "#ffffff", rope: "#f5e6cc" } as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [
    BAMBOO.cane, BAMBOO.caneShade, CHALET.wall, CHALET.wallDark, CHALET.log, CHALET.door, CHALET.doorDark, CHALET.box, BELL.postTop,
    CABLE.hut, PENS.fence, PENS.fenceDark, PENS.post, JETTY.plank, JETTY.plankDark, JETTY.post, NEST.twig, NEST.twigLight,
  ],
  painted: [CHALET.shutter, CABLE.cabin, CABLE.cabinDark],
  bark: [BIRCH.bark, BIRCH.barkShade],
  stone: [CHALET.base, CHALET.baseDark],
  tiles: [CHALET.roof, CHALET.roofDark, CABLE.hutRoof],
  straw: [HAY.straw, HAY.strawDark, HAY.strawLight],
  metal: [BELL.metalShade, CABLE.tower, CABLE.towerDark, CABLE.hanger],
  leaf: [BAMBOO.leaf, BAMBOO.leafLight, FLOWER_STEM, LEAF_BED.leaf, LEAF_BED.leafLight, LEAF_BED.leafDark],
  rock: [ROCK.light, ROCK.dark],
  moss: ROCK.moss,
  snow: [SNOW.shade, DRIFT.foot],
  crystal: [CRYSTALS[0], CRYSTALS[2], CRYSTALS[3]],
});
