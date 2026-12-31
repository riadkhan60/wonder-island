/**
 * Where things are at Skylark Airfield: the runway across the middle, the
 * World Garden in its lagoon to the north, the apron with its two round
 * hangars, the hill with the windmill, the pine wood, the pier, the
 * lighthouse, the paths, and the spot of every building, friend and game.
 * Numbers only; the ground (`terrain.ts`) is shaped round them and
 * `layout.ts` puts things on them. North is -z.
 */
import { looking } from "../looking";
import type { Point2 } from "../types";

/** Milo starts in the south, looking up the path to the terminal, the tower and the apron. */
export const SPAWN = { x: 0, z: 66, yaw: Math.PI } as const;
/** And how: his first look is towards Yasmin. */
export const LANDS = looking(SPAWN, 20);

/** The runway, from west to east: its middle, half its length and half its width. */
export const RUNWAY = { x: 0, z: -8, halfLength: 56, halfWidth: 7 } as const;

/** The apron south of it, where planes stand and turn. */
export const APRON = { x: 0, z: 13, halfLength: 26, halfWidth: 13 } as const;

/**
 * The two round hangars, in one line along the south side of the runway: half
 * a barrel each, open to the west and to the east, so that somebody who flies
 * low can go straight through both.
 */
export const HANGARS: readonly (Point2 & { id: string })[] = [
  { id: "west", x: -36, z: 17 },
  { id: "east", x: 36, z: 17 },
];
/** How far a hangar's roof reaches from the middle of its floor, how thick it is, and half its length. */
export const HANGAR = { radius: 8.5, thick: 0.35, halfLength: 9 } as const;

/**
 * The map of the World Garden: the place in the atlas that lies at its middle,
 * where that is, and how many metres go to a degree.
 */
export const GARDEN_MAP = { x: 0, z: -61, east: 6, north: -1, scale: 0.285 } as const;
/** The lagoon it lies in: half its length and half its width, and how square its corners are. */
export const LAGOON = { x: 0, z: -61, halfLength: 56, halfWidth: 30, square: 5 } as const;

/** Buildings and other big things: where each stands and how far it reaches. */
export const TOWER_SITE = { x: 15, z: 37, radius: 3 } as const;
export const TERMINAL_SITE = { x: -15, z: 37, radius: 7 } as const;
export const WINDMILL_SITE = { x: -62, z: 48, radius: 3 } as const;
export const LIGHTHOUSE_SITE = { x: 82, z: 72, radius: 2.6 } as const;
export const NEST_TREE_SITE = { x: 76, z: 26, radius: 1.2 } as const;
export const CARGO_SITE = { x: 33, z: 69, radius: 7.5 } as const;
export const HOME_SITE = { x: -7.9, z: 67.4, radius: 2.8 } as const;
export const SIGNPOST_SITE = { x: -4.6, z: 61 } as const;
export const BALLOON_SITE = { x: 9.4, z: 61.4 } as const;
export const WINDSOCK_SITE = { x: -14, z: -19 } as const;
/** The tall numbered mast beside the tower, and where planes wait in the air at the height that is written on them: from `from` to `to` along it, in a row to the east. */
export const MAST_SITE = { x: 23, z: 34 } as const;
export const WAITING_SKY = { from: 27, to: 47, z: 34 } as const;

/** The Big Fan, on the green between the runway and the lagoon, and how high its wind blows. */
export const FAN_SITE = { x: -40, z: -23, radius: 2.4, top: 24 } as const;

/** The big soft cushion with a target on it, for whoever floats down from the clouds. */
export const CUSHION_SITE = { x: -51.5, z: -21.5, radius: 2.6 } as const;

/** Three hat boxes left beside the terminal, a stair to hop up: the top of each over the level ground. */
export const HAT_BOX_SITES = [
  { x: -25.4, z: 40.2, radius: 1.15, top: 0.95 },
  { x: -25.9, z: 37.9, radius: 1.1, top: 1.95 },
  { x: -25.2, z: 35.7, radius: 1.05, top: 2.95 },
] as const;

/** The music corner, where the propellers stand in an arc open to the south. */
export const MUSIC_SITE = { x: 47, z: 51, radius: 4.5 } as const;

/** The pier in the south-west: from its foot on the beach to its end over the sea. */
export const PIER = { x: -38, from: 80, to: 103, width: 3 } as const;
/** The long footbridge to the lighthouse: from the grass above the beach to its rock. */
export const CAUSEWAY = { from: { x: 57.5, z: 60.4 }, to: { x: 77.6, z: 69.6 }, width: 2.6 } as const;
/** The rock the lighthouse stands on: level out to `top`, and under the sea by `radius`. */
export const ROCK = { x: LIGHTHOUSE_SITE.x, z: LIGHTHOUSE_SITE.z, top: 5.4, radius: 16.5, height: 2.4 } as const;

/** What there is to look down on. Two flower beds, a heart and a star, and a hedge clipped into a spiral, each with a shape of its own. */
export const HEART_BED = { x: 57, z: -23, radius: 5 } as const;
export const STAR_BED = { x: 0.5, z: 77.5, radius: 5 } as const;
export const SPIRAL = { x: -73, z: 9, radius: 7 } as const;
/** Three tents that look alike from the ground: only from above is one round, one square and one three-cornered. */
export const TENTS: readonly (Point2 & { id: "round" | "square" | "corners"; yaw: number })[] = [
  { id: "round", x: 73, z: -19, yaw: 0 },
  { id: "square", x: 72.5, z: -35.5, yaw: 0.3 },
  { id: "corners", x: 68.4, z: -51.5, yaw: 0.2 },
];
export const TENT_RADIUS = 4.6;
/**
 * Three patchworks of four fields each. What is sown is the same; which field
 * lies beside which is not: in each it is another one that lies across from
 * the lavender, so they can be told apart whichever way a picture of them is
 * turned. The fields go round from the north-west, the way a clock does.
 */
export type Crop = "lavender" | "wheat" | "tulips" | "cabbages";
export const PATCHWORKS: readonly (Point2 & { id: string; yaw: number; crops: readonly [Crop, Crop, Crop, Crop] })[] = [
  { id: "south", x: -71, z: -12.5, yaw: 0, crops: ["lavender", "wheat", "tulips", "cabbages"] },
  { id: "middle", x: -72, z: -29, yaw: 0, crops: ["cabbages", "lavender", "tulips", "wheat"] },
  { id: "north", x: -70.6, z: -45.5, yaw: 0, crops: ["tulips", "cabbages", "wheat", "lavender"] },
];
/** Half the side of a patchwork, and the grass between its fields. */
export const PATCHWORK = { half: 6.4, gap: 0.6 } as const;

/** Broad hills: level on top out to `top`, and gone by `radius`. */
export const HILLS: readonly (Point2 & { top: number; radius: number; height: number })[] = [
  { x: WINDMILL_SITE.x, z: WINDMILL_SITE.z, top: 5, radius: 28, height: 5 },
  { x: NEST_TREE_SITE.x, z: NEST_TREE_SITE.z, top: 9, radius: 26, height: 2.2 },
];

/** Buttercup's four bays, and which way she faces in each. She waits in the first; the others are where she flies to be near Milo. */
export const BAYS: readonly (Point2 & { id: string; yaw: number })[] = [
  { id: "apron", x: 0, z: 22, yaw: Math.PI },
  { id: "meadow", x: -24, z: 66, yaw: 0 },
  { id: "wood", x: 62, z: 47, yaw: Math.PI / 2 },
  { id: "garden", x: 47, z: -20.6, yaw: -Math.PI / 2 },
];

/** Where the friends stand: Suki under the nest tree, the others each by a game. */
export const FRIEND_SITES = {
  suki: { x: 70, z: 31 },
  amelia: { x: 8.4, z: 26.8 },
  marco: { x: -33.4, z: 73 },
  stefan: { x: 15.4, z: -24 },
  quinn: { x: -26.4, z: 49.6 },
  yasmin: { x: 20.4, z: 41.4 },
  rufus: { x: 21.4, z: 66 },
} as const satisfies Record<string, Point2>;

/** Where each friend's own plane stands when nobody races: near its friend, and out of everybody's way. */
export const PARKING: Readonly<Record<keyof typeof FRIEND_SITES, Point2 & { yaw: number }>> = {
  suki: { x: 64.4, z: 26.4, yaw: 2.6 },
  amelia: { x: 14.4, z: 28.6, yaw: Math.PI },
  marco: { x: -29.4, z: 78, yaw: 0.5 },
  stefan: { x: 21.6, z: -22.4, yaw: -0.5 },
  quinn: { x: -32.4, z: 51.8, yaw: 0.7 },
  yasmin: { x: 27, z: 40.4, yaw: 0.9 },
  rufus: { x: 17.2, z: 70.4, yaw: 2.4 },
};

/** The paths: up from Milo's start to the apron, and a way from there to everything that stands further off. */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 66 },
    { x: 0, z: 26 },
  ],
  // To the terminal's terrace, and on up the hill to the windmill.
  [
    { x: 0, z: 46 },
    { x: -14, z: 45.6 },
    { x: -32, z: 46 },
    { x: -46, z: 45 },
    { x: -56.6, z: 47 },
  ],
  // To the pier.
  [
    { x: 0, z: 56 },
    { x: -14, z: 56.8 },
    { x: -28, z: 59 },
    { x: -36, z: 66 },
    { x: -38, z: 74 },
    { x: -38, z: 80 },
  ],
  // Past the tower to the pine wood.
  [
    { x: 0, z: 46 },
    { x: 14, z: 46.6 },
    { x: 32, z: 45 },
    { x: 48, z: 41.4 },
    { x: 60, z: 36.4 },
    { x: 69.4, z: 31.8 },
  ],
  // Past the big cargo plane and on to the lighthouse.
  [
    { x: 0, z: 56 },
    { x: 18, z: 57 },
    { x: 36, z: 58.6 },
    { x: 57.5, z: 60.4 },
  ],
  // North of the runway, to the World Garden and the Big Fan.
  [
    { x: 10, z: -15 },
    { x: 10, z: -22 },
    { x: 8, z: -29 },
  ],
  [
    { x: 10, z: -22 },
    { x: -14, z: -23.4 },
    { x: -36, z: -23 },
  ],
];

/** Half the width of a path, as it is drawn on the ground. */
export const PATH_HALF = 1.3;

/** Level ground: flat out to `inner` from its middle, and rolling again from `outer`. */
export interface LevelDisc {
  x: number;
  z: number;
  inner: number;
  outer: number;
}

const round = (site: Point2, inner: number): LevelDisc => ({ x: site.x, z: site.z, inner, outer: inner + 4 });

/** Level ground round everything that stands south of the apron. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  round(SPAWN, 4),
  round(HOME_SITE, 5),
  round(SIGNPOST_SITE, 2.5),
  round(BALLOON_SITE, 4.5),
  round(TOWER_SITE, TOWER_SITE.radius + 4),
  round(TERMINAL_SITE, TERMINAL_SITE.radius + 4),
  round(CARGO_SITE, CARGO_SITE.radius + 2),
  round(WINDMILL_SITE, 5),
  round(NEST_TREE_SITE, 7),
  round(MUSIC_SITE, MUSIC_SITE.radius + 2),
  round(SPIRAL, SPIRAL.radius + 1.5),
  round(HEART_BED, HEART_BED.radius + 1),
  round(STAR_BED, STAR_BED.radius + 1),
  ...TENTS.map((tent) => round(tent, TENT_RADIUS + 1.5)),
  ...PATCHWORKS.map((patch) => round(patch, PATCHWORK.half * 1.2)),
  ...BAYS.slice(1).map((bay) => round(bay, 7)),
];

/** The airfield itself, perfectly level: the lawn on both sides of the runway, and the one round the apron and the hangars. */
export const LAWNS: readonly { x: number; z: number; halfLength: number; halfWidth: number }[] = [
  { x: RUNWAY.x, z: RUNWAY.z - 2, halfLength: 63, halfWidth: 13 },
  { x: APRON.x, z: 15, halfLength: 48, halfWidth: 15 },
];
/** Outside the lawns the meadow takes this far to begin to roll. */
export const LAWN_EASE = 8;
