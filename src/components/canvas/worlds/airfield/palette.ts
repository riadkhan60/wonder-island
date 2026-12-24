/**
 * The colours of Skylark Airfield: a bright morning with a light breeze, the
 * best weather there is for flying. A deep blue sky over a pale horizon, lawns
 * mown in stripes, a slate runway with white marks and a pale apron. All that
 * is built or flies is cream, signal red or sky blue, and only Buttercup is
 * the yellow of a buttercup.
 */
export const SKY = {
  top: "#1c76da",
  middle: "#74bcf8",
  horizon: "#d8f0ff",
  sun: "#fff8dd",
  /** The horizon as the picture shows it: from up in the plane there is no line where the sea ends. */
  fog: "#cae1f0",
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
} as const;
