/**
 * Hand-placed landmarks of Breezy Peaks. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 *
 * The mountain fills the north of the island. Its top is a short, flat crest
 * running west to east, with the sled run starting at its west end, the
 * eagle's nest at its east end and the cable car's top station on its south
 * side. The village lies in the south, round Milo's chalet.
 */
import { looking } from "../looking";
import type { Point2, Point3, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 60, yaw: Math.PI };
/** And how: his first look is towards Lola. */
export const LANDS = looking(SPAWN, -23);

/**
 * The mountain. Its crest is a line from west to east; the ground is flat on
 * top within `crestWidth` of it, and slopes evenly down to the foot of the
 * mountain at `footWidth`, gently enough to walk up anywhere.
 */
export const MOUNTAIN = {
  crest: [
    { x: -12, z: -27 },
    { x: 12, z: -25 },
  ] as readonly Point2[],
  /** How high the crest stands above the meadows at its foot. */
  height: 19,
  crestWidth: 6,
  footWidth: 44,
} as const;

/**
 * The mountain lake, in the west, just past the foot of the mountain. It is
 * shallow all over, like a big pond: deep enough for the water to show, never
 * too deep to wade.
 */
export const LAKE = { x: -52, z: 10, radius: 7.5, shore: 4.5, bed: -0.6 } as const;

/**
 * The sled run's measurements. It is a ribbon of packed snow, marked with
 * little flags, a little wider where it splits round something standing in
 * the middle of it.
 */
export const SLED_RUN = {
  halfWidth: 3,
  forkHalfWidth: 5,
  /** How far before and after the middle of a fork the run is widened. */
  forkReach: 8,
  /** How far past its edge the run's packed snow reaches. */
  bank: 1.5,
  /**
   * The three forks, by how far down the run they are: two on the long
   * straight from the crest and one on the straight across the meadow, each
   * where the run hardly bends, so left and right are plain to see. The last
   * one has eased back to the run's usual width by the finish line.
   */
  forks: [
    { id: "fork-snowman", at: 16, kind: "snowman" },
    { id: "fork-rock", at: 34, kind: "rock" },
    { id: "fork-pine", at: 49, kind: "pine" },
  ],
  /** How far before the end of the run the finish line is: past it the sleds slow to a stop on the flat. */
  finishBeforeEnd: 6,
} as const;

/** The bamboo grove behind Ruby's den, in the east of the village. */
export const BAMBOO = { x: 45, z: 44, radius: 6 } as const;

/** Flat clearings where the chalet, the animal friends, the bells and the cable car's bottom station are. */
export const STATIONS = {
  home: { id: "home", x: 2, z: 60, inner: 6, outer: 11, height: 1.6 },
  ruby: { id: "ruby", x: 33, z: 40, inner: 5, outer: 9, height: 1.6 },
  /** The bottom of the sled run, where the sleds stop after the finish line. */
  yuki: { id: "yuki", x: -37, z: 29, inner: 6.5, outer: 10.5, height: 1.6 },
  gus: { id: "gus", x: 52, z: 12, inner: 7, outer: 11, height: 1.6 },
  /** The lambs' meadow, with room all round its fence. */
  lola: { id: "lola", x: -28, z: 46, inner: 11.5, outer: 15.5, height: 1.6 },
  chimes: { id: "chimes", x: -11, z: 62, inner: 6.5, outer: 10, height: 1.6 },
  cable: { id: "cable", x: 14, z: 34, inner: 4.5, outer: 8, height: 1.6 },
  grotto: { id: "grotto", x: 60, z: -10, inner: 5, outer: 9, height: 1.6 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/** The crest's west end, where the sled run starts, and its east end, where the eagle nests. */
export const CREST_WEST: Point2 = { x: -15, z: -27 };
export const CREST_EAST: Point2 = { x: 15, z: -25.5 };

/**
 * The middle of the sled run, from the start gate on the crest straight down
 * the mountain's south-west side, where it is steepest and the sleds lean
 * least, round one gentle bend to the right and straight on across the meadow
 * below to Yuki.
 */
export const SLED_LINE: readonly Point2[] = [
  { x: -15, z: -27 },
  { x: -15.5, z: -20 },
  { x: -16, z: -13 },
  { x: -17, z: -6 },
  { x: -19, z: 0 },
  { x: -23.75, z: 7.75 },
  { x: -28.5, z: 15.5 },
  { x: -33.25, z: 23.25 },
  { x: -38, z: 31 },
];

/**
 * The eagle's loop round the mountain, as points in the sky. It passes right
 * over her nest on the crest, sweeps out over Gus's rock, the village, the
 * lambs' meadow and the lake, and comes back round behind the mountain.
 */
export const SKY_LOOP: readonly Point3[] = [
  { x: 8, z: -50, y: 25 },
  { x: 18, z: -33, y: 28 },
  { x: 32, z: -17, y: 23 },
  { x: 50, z: -3, y: 19.5 },
  { x: 54, z: 17, y: 17.5 },
  { x: 41, z: 35, y: 15 },
  { x: 19, z: 47, y: 13.5 },
  { x: -5, z: 50, y: 13.5 },
  { x: -27, z: 43, y: 13.5 },
  { x: -45, z: 26, y: 13.5 },
  { x: -54, z: 3, y: 15 },
  { x: -49, z: -22, y: 19 },
  { x: -33, z: -43, y: 23 },
  { x: -12, z: -53, y: 25 },
];

/**
 * The cable car's line, seen from above, from the bottom station in the
 * village over two towers to the top station on the crest.
 */
export const CABLE_LINE = {
  bottom: { x: 14, z: 34 },
  towers: [
    { x: 11, z: 12 },
    { x: 7, z: -13 },
  ] as readonly Point2[],
  top: { x: 6, z: -21 },
} as const;

/**
 * Gus's climbing rock: a tall crag on its own at the edge of his clearing,
 * its climbing face turned towards the middle of the clearing. This is the
 * middle of the foot of the face; the rock stands behind it.
 */
export const CRAG = { x: 56, z: 6.5 } as const;

/** The lambs' meadow: a fenced field west of the village. */
export const MEADOW = { x: -28, z: 46, halfWidth: 9, halfDepth: 6.5 } as const;

/**
 * Trails of trodden earth. They lead from the chalet to every friend, to the
 * cable car, round the lake and up the mountain in easy zigzags, so a child
 * who follows a trail always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the chalet to the crossroads, and on to the cable car.
  [
    { x: 0, z: 60 },
    { x: 0.5, z: 52 },
    { x: 2, z: 47 },
    { x: 7, z: 41 },
    { x: 11.5, z: 37 },
  ],
  // West from the crossroads to Lola's meadow.
  [
    { x: 2, z: 47 },
    { x: -6, z: 46.5 },
    { x: -13, z: 46.2 },
    { x: -16.5, z: 46 },
  ],
  // From the trail to Lola, north-west to the bottom of the sled run.
  [
    { x: -6, z: 46.5 },
    { x: -14, z: 39 },
    { x: -23, z: 33.5 },
    { x: -31, z: 30.5 },
  ],
  // From the bottom of the sled run round to the lake.
  [
    { x: -42, z: 27 },
    { x: -44, z: 21 },
    { x: -42.5, z: 13 },
  ],
  // East from the crossroads to Ruby.
  [
    { x: 2, z: 47 },
    { x: 11, z: 45 },
    { x: 20, z: 42.5 },
    { x: 28.5, z: 41 },
  ],
  // From Ruby north-east to Gus and his climbing rock.
  [
    { x: 35, z: 36 },
    { x: 40, z: 28 },
    { x: 45, z: 20 },
    { x: 48.5, z: 16 },
  ],
  // From Gus north to the crystal grotto.
  [
    { x: 54, z: 7 },
    { x: 56, z: 0 },
    { x: 57.4, z: -5.4 },
  ],
  // West from the chalet to the bells.
  [
    { x: -1, z: 60.5 },
    { x: -6, z: 61.2 },
  ],
  // Up the mountain: from beside the cable car, in long easy zigzags, to the crest.
  [
    { x: 17, z: 31 },
    { x: 26, z: 22 },
    { x: 31, z: 12 },
    { x: 18, z: 5 },
    { x: 22, z: -4 },
    { x: 32, z: -11 },
    { x: 24, z: -17 },
    { x: 15, z: -21 },
  ],
];
