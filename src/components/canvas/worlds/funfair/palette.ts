/**
 * The colours of Lantern Fair: a summer meadow just after sunset. The sky goes
 * from peach through rose to violet and the moon is up, but the light on
 * the ground is as bright as by day, so that everything is as easy to see.
 * The painted things are in a few strong colours with cream between them, and
 * whatever is lit is warm.
 */
import type { TileKind } from "@/game/logic/stageShapes";
import { surfaces } from "../../lib/surfaces";

export const SKY = {
  top: "#5d5bbd",
  middle: "#c49be2",
  horizon: "#ffc9a6",
  // The moon, just risen, with a soft ring of light round it.
  sun: "#fff3d2",
} as const;

export const LIGHT = {
  sun: "#fff1dc",
  // The violet sky is in every shadow, and the warm meadow throws a little gold back up.
  skyBounce: "#ece4ff",
  groundBounce: "#e6d3a8",
} as const;

export const WATER = { shallow: "#a7bdf2", deep: "#5f74cf", foam: "#fff3ea" } as const;

export const GROUND = {
  /** Meadow grass in the evening: a cool green, in two tones. */
  grass: "#6fb486",
  grassDeep: "#5dab72",
  /** Under the trees and round everything that stands. */
  grassShade: "#4d8f7c",
  /** On the hills, where the last light is. */
  hill: "#a3cf80",
  /** Grass trodden short: the lip of the run, the dish and the grounds of the games. */
  trodden: "#b9d79a",
  /** The paths: packed golden sand. */
  path: "#fbdcb4",
  /** The band along either edge of a path. */
  pathEdge: "#e3b07c",
  /** What a pool of lantern light makes of the grass, and of the sand of a path. */
  litGrass: "#f3d98a",
  litPath: "#ffc070",
  lakeBank: "#f7dfc0",
  lakeBed: "#6f86c4",
  shore: "#f7dfc0",
  wetShore: "#e0c3a8",
  seaBed: "#5f74cf",
} as const;

/** The marble run's lining: lilac boards, in two tones that take turns along it, deeper up its sides. */
export const LINING = {
  floor: ["#e9e1ff", "#d8ccfa"],
  side: ["#b7a5ee", "#a794e6"],
  cream: "#fff6e4",
  arrow: "#FFFAF0",
  dark: "#4b3f8f",
} as const;
/** The colours of the run's painted edges, one after another round the lap, so that each stretch has its own. */
export const EDGES = ["#ef4f7d", "#ff8a2e", "#007f8c", "#3f7fe4", "#8a4fd6"] as const;
/** The short way over the grass: a pale mown band, with white daisies painted along its sides. */
export const SHORT_WAY = { mown: "#bfe39a", mownDeep: "#a9d58c", dab: "#ffffff" } as const;

/** Leaves: the limes are the brightest green there is, the poplars a cool sea green, and the blossom is pink, peach and white. */
export const LEAVES = {
  lime: ["#8fd64f", "#a5dd55", "#74c84a"],
  poplar: ["#1f8d7a", "#1c9282", "#268a64"],
  blossom: ["#ffb0cf", "#ffd3dd", "#ffc2a8"],
} as const;
export const BUSHES = ["#3fa66a", "#57b558", "#2f9474"] as const;
export const TUFTS = ["#9ad86a", "#6fc57e", "#c4e07a"] as const;
/** Evening flowers: moon white, lantern gold, rose and lilac. */
export const FLOWERS = ["#fff8e6", "#ffcf4a", "#ff86ac", "#b79bff"] as const;
export const ROCKS = { light: "#cfc6e6", dark: "#a99cc9" } as const;
export const FIREFLY = "#ffe27a";

/** What everything at the fair is built of: honey-coloured wood, cream paint, a little gold. */
export const WOOD = { light: "#f0c48a", plain: "#d99a5b", deep: "#a9683f", dark: "#6d4636", shadow: "#54385a" } as const;
export const CREAM = "#fff3dc";
export const GOLD = "#f2b53a";
export const ROPE = "#8b6a7a";
/** The strong colours things are painted in, with cream between them. */
export const PAINT = { rose: "#ef4f7d", orange: "#ff8a2e", sun: "#ffc93c", leaf: "#4fb06d", teal: "#16a0a6", blue: "#3f7fe4", violet: "#8a4fd6", plum: "#5b3f94" } as const;
/** The colour of each peg of the hoop toss, the lowest number first, and of the board with what it counts. */
export const PEG_COLOURS = [PAINT.rose, PAINT.teal, PAINT.orange, PAINT.violet] as const;
/** Each kind of the stage's tiles has its own colour, as it has its own shape. */
export const TILE_COLOURS: Readonly<Record<TileKind, string>> = { two: PAINT.teal, three: PAINT.sun, four: PAINT.rose, corner: PAINT.violet, half: PAINT.orange };
/** Cloth: the inside of a tent roof, in its own shade but never dark. */
export const CLOTH = { inside: "#f3cfa0", insideCool: "#cdb8ef" } as const;
/** The same inside a basket and behind a railing, where there is no cloth: in capitals it stands for nothing (see below). */
export const LINED = "#F3CFA0";
/** What is lit from inside. These are always as bright as this, by the sun or in the shade: a pale middle and a deeper rim. */
export const LAMP = {
  gold: ["#fff6cf", "#ffc845"],
  peach: ["#ffeeda", "#ff9d5c"],
  rose: ["#ffe9ee", "#ff7fa3"],
  aqua: ["#eafffb", "#5fd6d3"],
  lilac: ["#f5edff", "#b48cf5"],
  leaf: ["#f8ffdc", "#b4dd5a"],
} as const satisfies Record<string, readonly [string, string]>;
export type LampTone = keyof typeof LAMP;
/** A window with a light on behind it, and the dark behind an open door. */
export const LIT_WINDOW = "#ffe08a";
export const INSIDE = "#5a3f7d";
/** The green of the lantern golf. */
export const GREEN = { felt: "#7fd6a4", feltDeep: "#6bc795", ring: "#ffffff" } as const;
/** The boards of the stage. */
export const STAGE = { board: "#f3c98f", boardDeep: "#e8b779", shell: ["#7a55cf", "#ef6f9c", "#ffb16b", "#ef6f9c", "#7a55cf"], rib: "#fff3dc" } as const;

/** What these colours stand for, for the new look (see `lib/surfaces.ts`). */
surfaces({
  wood: [WOOD.light, WOOD.plain, WOOD.deep, WOOD.dark, STAGE.board, STAGE.boardDeep],
  painted: [LINING.floor, LINING.side],
  plaster: CREAM,
  cloth: [CLOTH.inside, CLOTH.insideCool],
  metal: GOLD,
  paper: [LAMP.gold[1], LAMP.peach[1], LAMP.rose[1], LAMP.aqua[1], LAMP.lilac[1], LAMP.leaf[1]],
  lamp: [LAMP.gold[0], LAMP.peach[0], LAMP.rose[0], LAMP.aqua[0], LAMP.lilac[0], LAMP.leaf[0], LIT_WINDOW],
});
