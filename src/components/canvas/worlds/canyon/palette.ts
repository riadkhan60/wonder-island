/**
 * The colours of Turbo Canyon: a hot, clear day in a red desert. A deep blue
 * sky over warm red sand, a dark road with red-and-white kerbs winding round
 * it, layered red rock in the canyon and out on the mesas, one green oasis
 * round a turquoise pool, and a village of little cream houses, each under a
 * roof of its own colour.
 */
import type { CompassPoint } from "@/game/world/compass";
import type { CupWorldId } from "@/game/logic/cupField";
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#2f7fd9",
  middle: "#8ec9f4",
  horizon: "#ffe8c7",
  sun: "#fff6d8",
} as const;

export const LIGHT = {
  sun: "#fff1d6",
  skyBounce: "#d4e6ff",
  // The red sand throws its warmth back up.
  groundBounce: "#f6c9a0",
} as const;

export const GROUND = {
  /** Red desert sand, bleached lighter here and lying deeper there. */
  sand: "#e9a468",
  sandLight: "#f2b577",
  sandDeep: "#dd9258",
  /** Shade on the sand: deeper and a little cooler. */
  sandShade: "#b97f6c",
  /** Trails of pale packed sand. */
  trail: "#f8dcae",
  /** The border along them. */
  pathBorder: "#c47b4b",
  /** The red rock of the canyon's banks, in layers. */
  rock: "#c8603d",
  rockDark: "#a44a34",
  /** The road, and the ground under it and under every paved game ground. */
  tarmac: "#6a6378",
  /** Grass round the pool of the oasis, and the pool's bed under its clear water. */
  oasis: "#8cc866",
  poolBed: "#5fd0c6",
  /** The beach round the island. */
  shore: "#f6dfb4",
  wetShore: "#dcc091",
  seaBed: "#2f93cf",
} as const;

export const WATER = {
  shallow: "#7fdcd6",
  deep: "#2f8fd0",
  foam: "#ffffff",
} as const;

/** The paint on the circuit and on the paved grounds of the games. */
export const ROAD = {
  /** The same as the ground under it, so no seam shows where the two meet. */
  tarmac: GROUND.tarmac,
  /** The lines along the edges of the straights, the stripes across the road and the numbers painted on it. */
  line: "#fff8ee",
  /** The places of the starting grid behind the front rows: half-way between the lines and the road, for there are a hundred of them. */
  grid: "#aaa2aa",
  /** The blocks of the kerbs along every bend. */
  kerbRed: "#e2483f",
  kerbWhite: "#fff8ee",
  /** The dashes down the middle of the road. */
  dash: "#ffd66b",
  /** The dark squares of the start line, and numbers written on something bright. */
  dark: "#2b2738",
  /** The pit lane: paler, like swept concrete. */
  pit: "#958da3",
  /** The lines of the parking bays, in the car park and in front of the garage. */
  bay: "#ffd66b",
  /** The ten landing pads of the jump strip, from the nearest the ramp to the furthest. */
  pads: ["#ff6b6b", "#ff9a4d", "#ffbf3d", "#eee85a", "#a8dc5c", "#5fd08a", "#4fcfd0", "#5fa8f0", "#8f8cf2", "#c98af0"],
} as const;

/** The cacti: three greens, of which each cactus takes one; the fruit of the prickly pears; and the flowers some wear on top. */
export const CACTUS = {
  greens: ["#4f9d55", "#74ad45", "#3b8f73"],
  fruit: "#d9457f",
  flowers: ["#ff6fa3", "#ffd84a", "#fff3e6"],
  flowerEye: "#e8791a",
} as const;

/** Boulders and pebbles: each is a red somewhere between these two. */
export const ROCKS = { light: "#c46a47", dark: "#93463a" } as const;

/** Dry grass: pale straw, sage and gold. */
export const TUFTS = ["#f3e2a0", "#b5c46e", "#e9d874"] as const;

/** The date palms of the oasis. */
export const PALM = {
  trunk: "#a8794f",
  trunkDark: "#7d5638",
  leaf: "#5fb85a",
  leafShade: "#3f8f4a",
  dates: "#f09a3e",
} as const;

/** The crags, the mesas and the arch: the red rock of the canyon's banks in layers, with one pale layer of sandstone. */
export const STRATA = {
  rock: GROUND.rock,
  rockDark: GROUND.rockDark,
  pale: "#e9b98a",
} as const;

/**
 * The colour of each of the eight houses: its roof, its door, its shutters
 * and its mailbox. Brown stands in for orange, which no eye would find on
 * this sand, and the colours easiest to take for one another (red and pink,
 * green and turquoise, blue and purple) are on opposite sides of the island.
 */
export const HOUSE_COLOURS: Record<CompassPoint, string> = {
  north: "#d93a45",
  "north-east": "#3cc8c8",
  east: "#7c4a24",
  "south-east": "#8f48dc",
  south: "#3fb53f",
  "south-west": "#f06cc0",
  west: "#3d86f0",
  "north-west": "#ffe433",
};

/** What the village is built of: cream adobe on pale terraces, wood, and plaques to write on. */
export const ADOBE = {
  wall: "#fff1d8",
  /** The foot of every wall, dusted with sand. */
  base: "#e3b98a",
  terrace: "#f6e3c0",
  /** Window panes, and the dark of an open doorway. */
  glass: "#3d5a80",
  inside: "#3a3644",
  /** Beams, posts and plain boards. */
  wood: "#9a6a44",
  woodDark: "#6f4a30",
  /** A plaque for writing on, and the writing. */
  plaque: "#fff8ee",
  letter: ROAD.dark,
} as const;

/** The post office's own paint: its sign and the writing on it, the stripes of its awning, and the vane on its roof. */
export const POST_PAINT = {
  sign: "#d93a45",
  lettering: "#fff8ee",
  awning: ["#d93a45", "#fff8ee"],
  vane: "#4d5266",
  vaneTip: "#ffcf4d",
} as const;

/** The garage: pale blocks under a tin roof, a yellow sign, a roller shutter half way up, and the things that stand about it. */
export const WORKSHOP = {
  wall: "#e9e1d6",
  roof: "#8fa3bd",
  sign: "#ffcf40",
  shutter: "#c3cad9",
  chest: "#d93a45",
  drum: "#3CC8C8",
} as const;

/** Milo's caravan. */
export const CARAVAN = {
  body: "#FFF3DC",
  stripe: "#2fb8b0",
  door: "#e2483f",
  hub: "#cfd6e6",
} as const;

/** The kits' den: a pad of pale sand, a darker mound in the middle of it, and the burrow in the mound. */
export const DEN = {
  sand: "#f7d9a6",
  mound: "#e8bd86",
  burrow: "#4a3328",
} as const;

/** The furniture of the track: the start gantry, tyres, hay bales, the signs and posts of the car park, the podium, the ramp and the big tyres to bounce on. */
export const TRACK = {
  red: ROAD.kerbRed,
  white: ROAD.kerbWhite,
  metal: "#7b8194",
  metalDark: "#4d5266",
  /** The banner over the start line, and the writing on it. */
  banner: "#D93A45",
  lettering: "#fff8ee",
  rubber: "#3a3644",
  rubberLight: "#575163",
  /** The painted tyres of a stack take one of these: red on one stack, white on the next. */
  tyrePaints: [ROAD.kerbRed, ROAD.kerbWhite],
  straw: "#f7dc6b",
  strawDark: "#d9ad3f",
  twine: "#b5533a",
  /** The sign behind a parking bay: a pale board for a dark number, with a blue rim. */
  board: "#fff8ee",
  boardRim: "#3d86f0",
  gold: "#ffdb3a",
  silver: "#cfd6e6",
  bronze: "#b5693a",
  ramp: "#ffd66b",
  /** The springy skin over a big tyre, and the star painted on it. */
  skin: "#3CC8C8",
  skinMark: "#fff8ee",
} as const;

/** Each kart, and its driver's helmet, in the driver's own colour, with trim a shade darker: Milo red, Skip blue, Pepper purple and Monty green. */
export const KARTS = {
  milo: { color: "#ff4f5e", dark: "#d93a4b" },
  skip: { color: "#21b0ff", dark: "#1490e0" },
  pepper: { color: "#d070ff", dark: "#a94fd8" },
  monty: { color: "#2fbf6a", dark: "#1f9c52" },
} as const;

/**
 * The karts of each world's friends in the Canyon Cup, every world's in a
 * colour of its own, with trim a shade darker: the forest's pink, the snowy
 * hills' white, the bay's orange, the meadow's lime, the valley's lavender,
 * the savanna's teal, the jungle's leaf green, the moon's night blue, the
 * reef's bright sea blue, the mountain's chalet brown, the canyon's own
 * racing blue, the town's yellow, the railway's engine green, the harbour's
 * mint, the garden's plum, the city's steel, the castle's old gold, the
 * fair's lantern light and the airfield's old flying leather. None of them is
 * red, so Milo's kart is the one red one.
 */
export const KART_TEAMS: Record<CupWorldId, { color: string; dark: string }> = {
  forest: { color: "#ff8ec4", dark: "#e0649e" },
  snow: { color: "#f2f7ff", dark: "#c3d6ec" },
  beach: { color: "#FF9A3C", dark: "#e0771e" },
  meadow: { color: "#c6e03a", dark: "#9fbd1c" },
  valley: { color: "#b39bff", dark: "#8a6fe6" },
  savanna: { color: "#1fa896", dark: "#158677" },
  jungle: { color: "#3f9e3c", dark: "#2d7d2b" },
  moon: { color: "#4b4fb0", dark: "#363a8a" },
  reef: { color: "#2ad0f5", dark: "#12a7cc" },
  peaks: { color: "#a8622f", dark: "#864a20" },
  canyon: { color: "#2d63e8", dark: "#1f49b8" },
  // The builders' safety yellow, warmed a touch so it stays apart from the beach's orange and the meadow's lime.
  town: { color: "#fec218", dark: "#d4a31b" },
  // The deep green of an old steam engine, far darker than the jungle's and Monty's.
  railway: { color: "#17603a", dark: "#0f4a2c" },
  // The pale green of shallow water over sand.
  harbour: { color: "#8fe6c4", dark: "#62c3a0" },
  // A ripe plum.
  garden: { color: "#a3228f", dark: "#7f1a70" },
  // The brushed steel the city's robots are made of.
  city: { color: "#a2abb8", dark: "#7e8896" },
  // The old gold of a crown, browner than the town's yellow.
  castle: { color: "#b8901c", dark: "#8f6e12" },
  // The paper of a lit lantern.
  funfair: { color: "#fff29a", dark: "#e0c95c" },
  // The dark leather of an old flying jacket, redder than the mountain's brown.
  airfield: { color: "#743a34", dark: "#572a26" },
};

/** The pieces of the driving games. */
export const GAME_PIECES = {
  /** A number board: a dark number on a pale board with a blue rim, the way the bay signs are. */
  board: TRACK.board,
  boardRim: TRACK.boardRim,
  ink: ROAD.dark,
  /** A number already tried: board and number both faded to greys. */
  triedBoard: "#d8d6dc",
  triedInk: "#7a7782",
  /** The right number, lit up after a slip or two. */
  litBoard: "#ffc928",
  /** The soft posts and beam of the number gates, in bands. */
  gate: "#7a4dff",
  gateBand: TRACK.white,
  /** The skittles: white, with red bands round the neck. */
  skittle: "#fffaf2",
  skittleBand: ROAD.kerbRed,
  /** Humphrey's parcels: brown paper, tied with red string. */
  paper: "#c9935a",
  paperDark: "#b07a45",
  string: "#e2483f",
} as const;

/** What every kart shares: dark tyres, a dark seat and steering wheel, cream bumpers, stripes and flagpole, and grey metal. */
/** The wicker baskets a grown-up's little ones ride in, hung on the sides and the nose of their kart, and the soft blanket over them that the little ones sit in. */
export const KART_BASKET = {
  wicker: "#d8a35a",
  weave: "#b07a3c",
  blanket: "#bfe3ff",
} as const;

export const KART_TRIM = {
  tyre: "#2f2b38",
  seat: "#3a3644",
  cream: "#fff8ee",
  metal: "#9aa0b2",
} as const;

/** Skip the jackrabbit: sandy grey-brown, pale underneath, with long ears tipped in black. */
export const JACKRABBIT = {
  fur: "#c8b496",
  shade: "#a8916f",
  belly: "#f4ecdc",
  earTip: "#3b302a",
  earInside: "#f6b9b0",
  nose: "#e48c8c",
  cheek: "#ffa8a0",
} as const;

/** Pepper the meerkat: tan, with a pale tummy and dark patches round her eyes. */
export const MEERKAT = {
  fur: "#dcb684",
  shade: "#bf9562",
  belly: "#f4e2c0",
  patch: "#4a3a30",
  nose: "#3b2a24",
  cheek: "#ffa8a0",
} as const;

/** Monty the tortoise: warm grey skin under a brown shell in plates, light and dark. */
export const TORTOISE = {
  skin: "#c2bba2",
  shade: "#a39c84",
  shell: "#a86e34",
  shellDark: "#6e4a24",
  belly: "#ecd9a6",
  nose: "#5b5640",
  cheek: "#ffa8a0",
} as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [ADOBE.wood, ADOBE.woodDark],
  // Their roofs, which are tiled, say so themselves.
  painted: HOUSE_COLOURS,
  bark: [PALM.trunk, PALM.trunkDark],
  rock: [STRATA.rock, STRATA.rockDark, STRATA.pale],
  straw: [TRACK.straw, TRACK.strawDark, KART_BASKET.wicker, KART_BASKET.weave],
  plaster: [ADOBE.wall, ADOBE.base, ADOBE.terrace, WORKSHOP.wall],
  cloth: KART_BASKET.blanket,
  metal: [WORKSHOP.roof, WORKSHOP.shutter, TRACK.metal, TRACK.metalDark, TRACK.silver, KART_TRIM.metal],
  leaf: [PALM.leaf, PALM.leafShade],
  sand: [DEN.sand, DEN.mound],
  paper: [GAME_PIECES.paper, GAME_PIECES.paperDark],
});
