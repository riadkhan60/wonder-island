/**
 * The colours of Lantern Fair: a summer meadow just after sunset. The sky goes
 * from peach through rose to violet and the moon is up, but the light on
 * the ground is as bright as by day, so that everything is as easy to see.
 * The painted things are in a few strong colours with cream between them, and
 * whatever is lit is warm.
 */
export const SKY = {
  top: "#5d5bbd",
  middle: "#c49be2",
  horizon: "#ffc9a6",
  // The moon, just risen, with a soft ring of light round it.
  sun: "#fff3d2",
  // The same as the horizon, so the far sea melts into the sky.
  fog: "#ffc9a6",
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
  grass: "#7fc489",
  grassDeep: "#63b07f",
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
  litGrass: "#d3e68a",
  litPath: "#fff0cf",
  lakeBank: "#cdb98a",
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
  arrow: "#fffaf0",
  dark: "#4b3f8f",
} as const;
/** The colours of the run's painted edges, one after another round the lap, so that each stretch has its own. */
export const EDGES = ["#ef4f7d", "#ff8a2e", "#007f8c", "#3f7fe4", "#8a4fd6"] as const;
/** The short way over the grass: a pale mown band, with white daisies painted along its sides. */
export const SHORT_WAY = { mown: "#bfe39a", mownDeep: "#a9d58c", dab: "#ffffff" } as const;
