/**
 * The colours of Whistle Junction: a clear, breezy afternoon on a green
 * island among heather and hedgerows. Everything the railway owns is painted
 * cream and bottle green with brass to finish it, on grey ballast and dark
 * timber, so the bright engines are what a child sees first: Milo's in apple
 * green, Marigold in yellow and Bluebell in blue.
 */

import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#4f9fe6",
  middle: "#a9d6f5",
  horizon: "#eef5ee",
  sun: "#fff3cf",
} as const;

export const LIGHT = {
  sun: "#fff0cf",
  skyBounce: "#d4e6ff",
  // The grass throws a little green back up.
  groundBounce: "#c4d894",
} as const;

export const GROUND = {
  /** Mown grass along the line, and longer, deeper grass out in the meadows. */
  grass: "#8fc95c",
  grassDeep: "#6cb54f",
  /** Shade on the grass: deeper and a little cooler. */
  grassShade: "#58955c",
  /** Heather on the hill in the south-west. */
  heather: "#b58ac6",
  heatherDeep: "#8f6ab0",
  /** The platform's pale slabs, and under them. */
  paving: "#e4d8c2",
  /** Cinders on the goods yard and round the turntable: a warm grey. */
  cinders: "#a89b90",
  cindersDark: "#978a80",
  /** The gravel path beside the number line, where Clyde walks up and down. */
  gravel: "#e2d2ae",
  /** Footpaths of beaten earth. */
  path: "#d9ba88",
  /** The border along them. */
  pathBorder: "#ac8757",
  /** Dark leafy earth under the ferns. */
  fern: "#6f8f4a",
  /** The muddy edge of the pond and the stream, and the pond's bed under its water. */
  bank: "#a99a72",
  pondBed: "#5fa79b",
  /** The beach round the island. */
  shore: "#f3e4ba",
  wetShore: "#dccb98",
  seaBed: "#3a9bd2",
} as const;

export const WATER = { shallow: "#86dcdc", deep: "#3497d6", foam: "#ffffff" } as const;

/** The railway's own paint: cream walls, bottle green for doors, posts and trimmings, and brass. Each with a darker shade. */
export const PAINT = {
  cream: "#fbf0d4",
  creamDark: "#e6d3a8",
  green: "#1f6b4a",
  greenDark: "#164f37",
  brass: "#f2bd3a",
  brassDark: "#c8902a",
  white: "#fffdf6",
  red: "#dd4238",
  ink: "#2c3440",
} as const;

/** What it is built of: warm red brick, slate, stone and timber, each with a darker shade. */
export const BRICK = { light: "#c26a4e", dark: "#a55540" } as const;
export const SLATE = { light: "#66718a", dark: "#525c74" } as const;
export const STONE = { light: "#d0c5b2", dark: "#aca08d", mortar: "#84796a" } as const;
export const TIMBER = { light: "#b98352", dark: "#8e5f39" } as const;
export const IRON = { light: "#8d95a3", dark: "#444b58" } as const;

/** Panes of glass, pale with the sky, and warm where a lamp is lit behind them. */
export const GLASS = { pane: "#bfe3f2", lit: "#ffe9a3", dark: "#5f7f92" } as const;

/** The track: grey ballast, dark sleepers, bright steel rails worn silver on top. */
export const TRACK = {
  ballast: "#b9b2a6",
  ballastDark: "#9f978b",
  sleeper: "#6e4e38",
  rail: "#dfe5ec",
  railSide: "#7d6f68",
  buffer: PAINT.red,
} as const;

/** The greens of the trees' crowns: darker than the grass, so each tree stands out against it. */
export const LEAVES = ["#3f8f48", "#2f7f58", "#5b9636"] as const;

/** Bushes: hedgerow greens, and heather, mayflower and wild rose on those in bloom. */
export const BUSHES = { greens: ["#4d9a44", "#3d8854", "#74953c"], flowers: ["#c58be0", "#FFFAF0", "#ff9dbb"] } as const;

/** Grey stones, each a shade of its own between these two. */
export const ROCKS = { light: "#c0bbb2", dark: "#989389" } as const;

/** Tufts of long grass, and of heather in three purples: the first of them grows among the grass too, the others only on the heather hill. */
export const TUFTS = ["#84c353", "#6fb24c", "#a983cf", "#d79be0", "#7f4fa6"] as const;

/** A milk churn, a crate of apples and a stack of old sleepers. */
export const CHURN = { body: "#d5dbe3", band: "#aab3bf", lid: "#bcc4cf" } as const;
export const CRATE = { board: "#dcb27a", slat: "#bd8f58", apple: "#e2493f", leaf: "#5fa544" } as const;

/** The ferns the fawns sleep in, light at the tips. */
export const FERNS = { light: "#8cc95a", dark: "#4e8d3f" } as const;

/** Milo's home: an old carriage in maroon and cream with a slate roof and a red front door. */
export const CARRIAGE = { lower: "#8c2f45", lowerDark: "#6e2134", upper: PAINT.cream, roof: "#7b8597", frame: PAINT.ink, door: "#e8524a", wheel: "#5a3f33", chimney: IRON.dark } as const;

/** Travelling trunks and mailbags. */
export const LUGGAGE = {
  trunks: ["#c8553d", "#2f7fa8", "#d99a2b"],
  strap: "#6b4226",
  corner: PAINT.brass,
  bag: "#e9d8ae",
  bagDark: "#cdb684",
  tie: "#8c2f45",
} as const;

// ---------------------------------------------------------------------------
// Trains
// ---------------------------------------------------------------------------

/** An engine's paint: its tank and cab, a darker shade, the lining along it and its roof. */
export interface EnginePaint {
  readonly body: string;
  readonly dark: string;
  readonly line: string;
  readonly roof: string;
}

/** Milo's tank engine in apple green, and the cousins' engines in the race: Marigold and Bluebell. */
export const ENGINES = {
  milo: { body: "#7cc93f", dark: "#4f9a2c", line: "#fff3b8", roof: "#fbf0d4" },
  marigold: { body: "#ffc22e", dark: "#df951a", line: "#FFFAF0", roof: "#fff3d6" },
  bluebell: { body: "#4a7fe0", dark: "#3360b4", line: "#fff3b8", roof: "#e8eeff" },
} as const satisfies Record<string, EnginePaint>;

/** The parts every engine has alike. */
export const ENGINE_PARTS = {
  boiler: "#3a424f",
  frame: "#d8453a",
  wheel: "#d8453a",
  tyre: "#c9d0d9",
  rod: "#e6ebf1",
  brass: PAINT.brass,
  funnel: "#2f3541",
  lamp: "#fff4c2",
  seat: "#7a4a2c",
  coal: "#343842",
  face: "#4a5361",
} as const;

/** Steam: white, shading to the sky's own blue underneath. */
export const STEAM = { light: "#ffffff", shade: "#dfeaf5" } as const;

/** Maggie's train: blue coaches that carry ten and little yellow trucks that carry one. */
export const TENS_PAINT = {
  coach: { body: "#3f7fd6", dark: "#2f63ad", window: "#fff4cf", roof: "#eef3fb", number: "#ffffff" },
  truck: { body: "#ffc935", dark: "#dca01b", number: "#5a3a12" },
  frame: "#3a424f",
  wheel: "#6b7482",
} as const;

/** Pippa's trucks: the waiting one in red, and those in the sidings in blue, all with the same timber crates. */
export const YARD_PAINT = {
  goal: { body: "#dd4238", dark: "#b2312b" },
  other: { body: "#3f86c9", dark: "#2f689f" },
  crate: "#f0c37d",
  crateDark: "#cf9a52",
  board: "#fffdf6",
  ink: "#2c3440",
} as const;

/** Lights and signs in the games: what glows to help, an arrow on the ground, a lamp, a line closed for mending. */
export const SIGNALS = { glow: "#ffbf14", arrow: "#ffffff", arrowEdge: "#1f6b4a", go: "#3fc06a", closed: "#f78a1c", closedBand: "#fffdf6", target: "#ff7fb0" } as const;

/**
 * The boards that ask for a whistle: the yellow, the whistle and the hole in
 * it are the button's own, so a child sees at once what to press. Where its
 * middle is over the ground, and how far its yellow face reaches.
 */
export const WHISTLE_SIGN = { board: "#ffd23f", rim: PAINT.green, ink: PAINT.ink, hole: "#fff4c9", post: PAINT.white, y: 1.9, face: 0.52 } as const;

/** The clock's face: ink on cream, its hour hand short and red and its minute hand long and blue, as Gilbert says. */
export const CLOCK_FACE = { face: "#FFFAF0", rim: PAINT.brass, ink: "#2c3440", hour: "#dd4238", minute: "#2f6fd0", hub: PAINT.brass, quarter: "#fbe3a8" } as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [TIMBER.light, TIMBER.dark, TRACK.sleeper, CRATE.board, CRATE.slat],
  painted: [PAINT.green, PAINT.greenDark, CARRIAGE.lower, CARRIAGE.lowerDark, PAINT.creamDark],
  rock: [TRACK.ballast, TRACK.ballastDark],
  stone: [STONE.light, STONE.dark, STONE.mortar],
  brick: [BRICK.light, BRICK.dark],
  tiles: [SLATE.light, SLATE.dark],
  plaster: [PAINT.cream, PAINT.white],
  cloth: [LUGGAGE.bag, LUGGAGE.bagDark],
  metal: [
    IRON.light, TRACK.rail, TRACK.railSide, CARRIAGE.roof, CHURN.body, CHURN.band, CHURN.lid, ENGINE_PARTS.boiler, ENGINE_PARTS.tyre,
    ENGINE_PARTS.rod, ENGINE_PARTS.funnel, PAINT.brass, PAINT.brassDark,
  ],
  leaf: [FERNS.light, FERNS.dark, CRATE.leaf],
  lamp: [GLASS.lit, ENGINE_PARTS.lamp],
});
