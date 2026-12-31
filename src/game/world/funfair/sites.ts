/**
 * Where things are at Lantern Fair: the lake in the middle, the marble run
 * that goes round the fair, the coaster over its little valley, the paths,
 * and the spot of every tent, friend and game. Numbers only; the ground
 * (`terrain.ts`) is shaped round them and `layout.ts` puts things on them.
 * North is -z.
 */
import { looking } from "../looking";
import type { RoundedCorner } from "../track";
import type { Point2 } from "../types";

/** Milo starts south of the fair, looking up the promenade over the run's starting line to the lake and the big wheel. */
export const SPAWN = { x: -4, z: 76, yaw: Math.PI } as const;
/** And how: his first look is towards Paco. */
export const LANDS = looking(SPAWN, -17);

/** The lake in the middle of the fair, with the lanterns floating on it: its middle, how far it reaches, and how deep it is. */
export const LAKE = { x: 0, z: 2, radius: 15, depth: -1.9 } as const;

/** The bank round the lake: from level land this far back from the water, to the bed this far out. */
export const LAKE_BANK = { level: 4.2, bed: -4.4, rise: 0.56 } as const;

/**
 * The marble run: the corners of a loop that goes clockwise round the fair as
 * a bird sees it, each rounded off by a bend of its own radius. It starts
 * south of the lake, heading west.
 */
export const RUN_CORNERS: readonly RoundedCorner[] = [
  { x: -50, z: 56, radius: 15 },
  { x: -55, z: 30, radius: 18 },
  { x: -46, z: 9, radius: 16 },
  { x: -58, z: -16, radius: 18 },
  { x: -54, z: -53, radius: 16 },
  { x: -22, z: -48, radius: 30 },
  { x: 14, z: -58, radius: 26 },
  { x: 51, z: -54, radius: 14 },
  { x: 52, z: -35, radius: 15 },
  { x: 72, z: -15, radius: 18 },
  { x: 72, z: 4, radius: 22 },
  { x: 49, z: 32, radius: 22 },
  { x: 48, z: 64, radius: 12 },
  { x: 24, z: 64, radius: 12 },
  { x: 13, z: 56, radius: 14 },
];

/** The short way at the fork in the east: straight on along the top of the hill, where the run itself swings out and down. */
export const SHORT_LINE: readonly Point2[] = [
  { x: 51.6, z: -42 },
  { x: 51.6, z: -35 },
  { x: 50.2, z: -24 },
  { x: 49, z: -11 },
  { x: 48.6, z: 4 },
  { x: 48.6, z: 18 },
  { x: 48.6, z: 32 },
  { x: 48.4, z: 45 },
];

/**
 * How high the run lies along its way: near these spots, in the order they
 * are passed. It climbs little by little round the west and the north, drops
 * down the side of the hill in the east, and stays low through the valley and the bowl.
 */
export const RUN_HEIGHTS: readonly (Point2 & { y: number })[] = [
  { x: 0, z: 56, y: 2 },
  { x: -34, z: 56, y: 2.1 },
  { x: -54, z: 38, y: 2.4 },
  { x: -48, z: 9, y: 2.8 },
  { x: -56, z: -18, y: 3.3 },
  { x: -47, z: -52, y: 4.2 },
  { x: -10, z: -51, y: 4.8 },
  { x: 24, z: -56.5, y: 5.1 },
  { x: 51.6, z: -42, y: 5.2 },
  { x: 60, z: -27, y: 4.2 },
  { x: 70.5, z: -9, y: 1.95 },
  { x: 70, z: 4, y: 1.2 },
  { x: 60, z: 19, y: 1.2 },
  { x: 48.6, z: 36, y: 1.15 },
  { x: 48, z: 48, y: 1.1 },
  { x: 36, z: 64, y: 1.1 },
  { x: 20, z: 60, y: 1.4 },
];

/** How high the short way lies: level along the hill top, and down only at the end. */
export const SHORT_HEIGHTS: readonly (Point2 & { y: number })[] = [
  { x: 51.6, z: -42, y: 5.2 },
  { x: 51.6, z: -35, y: 5.2 },
  { x: 49.4, z: -17, y: 5.25 },
  { x: 48.6, z: 0, y: 5 },
  { x: 48.6, z: 20, y: 1.8 },
  { x: 48.6, z: 34, y: 1.2 },
  { x: 48.4, z: 45, y: 1.12 },
];

/**
 * The shape of the run across: how far its sides reach, how high they rise by
 * there, how far past them the ground is still the run's own lip, and how far
 * past that it takes to meet the meadow. In the bowl it is wider and its sides are higher.
 */
export const RUN = { half: 4.3, side: 1.15, lip: 0.9, meet: 9.5, bowlHalf: 6.6, bowlSide: 2.1 } as const;

/** How much a bend leans: its outer side is this much higher, for every metre across, in a bend as tight as `tightest`. */
export const LEAN = { most: 0.17, tightest: 1 / 13 } as const;

/** The bowl the run swings round in the south-east, which is where the channel is at its widest. */
export const RUN_BOWL = { x: 36, z: 52, reach: 17 } as const;

/** Broad hills under the meadow: level on top out to `top`, and gone by `radius`. */
export const HILLS: readonly (Point2 & { top: number; radius: number; height: number })[] = [
  { x: -56, z: -48, top: 8, radius: 56, height: 2.4 },
  { x: 6, z: -58, top: 10, radius: 34, height: 3 },
  { x: 54, z: -50, top: 14, radius: 40, height: 3.4 },
  { x: 47, z: -10, top: 4, radius: 26, height: 1.7 },
  { x: 43, z: 33, top: 11, radius: 34, height: 2.4 },
];

/** The big dish in the meadow, for rolling round and round in: a hollow with a raised rim. Its rim is `rim` over the meadow and its bottom `deep` under it. */
export const DISH = { x: -26.5, z: 35.5, radius: 9.5, rim: 1.1, deep: 1.1, meet: 5 } as const;

/** The coaster: from its station in the west to its end in the east, over the valley the run goes down, with the foot of its hills at the height `deck`. */
export const COASTER_SITE = { from: 27, to: 61, z: 35, deck: 5 } as const;

/** Buildings and other big things: where each stands, how far it reaches, and which way its front looks. */
export const WHEEL_SITE = { x: 0, z: -27, radius: 5.5 } as const;
export const STAGE_SITE = { x: -30, z: -15, radius: 7 } as const;
export const CAROUSEL_SITE = { x: -29, z: 15, radius: 5.4 } as const;
export const HOOPS_SITE = { x: 27.5, z: -14, radius: 5 } as const;
export const GOLF_SITE = { x: 29, z: 9, radius: 6.5 } as const;
export const HELTER_SITE = { x: -37, z: -33, radius: 3.6 } as const;
export const HANGING_HOUSE_SITE = { x: 28, z: -38.5, radius: 3.2 } as const;
export const HOME_SITE = { x: -11.6, z: 76.6, radius: 2.8 } as const;
export const SIGNPOST_SITE = { x: -0.8, z: 72.4 } as const;
export const BALLOON_SITE = { x: 6.6, z: 71.6 } as const;

/** The music corner, south of the lake: the singing lanterns stand on an arc round this point, open to the south, with the big wheel over the water behind them. */
export const MUSIC_SITE = { x: 9.5, z: 33.5, radius: 4.5 } as const;

/** The jetty at the end of the promenade: a deck from the bank out over the lake, `from` its foot `to` its end. */
export const JETTY = { x: 0, from: 20.4, to: 8.6, width: 3 } as const;

/** The rail the batlings hang from when they are home, in front of the Hanging House, and how far apart they hang. */
export const RAIL = { x: 28, z: -33.4, gap: 0.95 } as const;

/** The three show drums to climb, lowest first, between the stage and the carousel, and how high the top of each is over the grass at the first. */
export const DRUMS = [
  { x: -30.6, z: 1.6, radius: 1.5, top: 0.85 },
  { x: -33.4, z: 1.2, radius: 1.35, top: 1.7 },
  { x: -36, z: 2.2, radius: 1.3, top: 2.55 },
] as const;

/** The round jumping cloth, stretched on its ring, with a star far above it. */
export const JUMPING_CLOTH = { x: 13.5, z: -40, radius: 1.7 } as const;

/** The stalls round the lake, each looking at the way round it. */
export const STALL_SPOTS: readonly (Point2 & { id: string })[] = [
  { id: "apples", x: -10.6, z: 26.2 },
  { id: "cocoa", x: -18.3, z: 21.6 },
  { id: "kites", x: 13.2, z: -21.5 },
  { id: "hats", x: -13.2, z: -21.5 },
];

/** The painted wagons the fair came in, drawn up in the south-west, and the old tree on the north hill that is hung with lanterns. */
export const WAGON_SPOTS: readonly (Point2 & { yaw: number })[] = [
  { x: -30, z: 73.5, yaw: 0.35 },
  { x: -39, z: 71.5, yaw: -0.1 },
  { x: -47.5, z: 74, yaw: -0.5 },
];
export const LANTERN_TREE_SITE = { x: 4, z: -73, radius: 1.3 } as const;

/** Where the friends stand: Vera by the Hanging House, the others each by a game. */
export const FRIEND_SITES = {
  vera: { x: 22.8, z: -36.4 },
  paco: { x: -14.6, z: 64.6 },
  posy: { x: 21.4, z: 38.2 },
  kiri: { x: 22.8, z: 15.4 },
  tulip: { x: 21.4, z: -16.4 },
  wallace: { x: 5.6, z: -22.6 },
  nina: { x: -21.8, z: -11.6 },
} as const satisfies Record<string, Point2>;

/** Where Milo's ball waits when nobody has taken it anywhere: on top of the run's bank beside the promenade, where one push sends it down to the starting line. */
export const BALL_STAND = { x: -9.8, z: 62.1 } as const;

/** The line the marble run starts at, along the run, and the poles of the arch over it. */
export const START_ARCH = { x: -15, north: 49.4, south: 62.6 } as const;

/** The paths: the promenade, the way round the lake, and a way from there to everything that stands further off. */
const AROUND = 22;
const roundLake = Array.from({ length: 25 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return { x: LAKE.x + Math.sin(a) * AROUND, z: LAKE.z + Math.cos(a) * AROUND };
});
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: -4, z: 76 },
    { x: -4, z: 46 },
    { x: 0, z: 38 },
    { x: 0, z: 20.4 },
  ],
  roundLake,
  [
    { x: -15.6, z: -16.6 },
    { x: -26, z: -28 },
    { x: -31, z: -33.5 },
  ],
  [
    { x: 15.6, z: -16.6 },
    { x: 20, z: -24 },
    { x: 26.4, z: -31.6 },
  ],
  [
    { x: 15, z: 17 },
    { x: 19.5, z: 28 },
    { x: 24.4, z: 39 },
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

/** Level ground round everything that stands. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  round(SPAWN, 4),
  round(HOME_SITE, 5),
  round(SIGNPOST_SITE, 2.5),
  round(BALLOON_SITE, 4.5),
  ...[STAGE_SITE, CAROUSEL_SITE, HOOPS_SITE, GOLF_SITE, HELTER_SITE, HANGING_HOUSE_SITE].map((site) => round(site, site.radius + 1)),
  { x: WHEEL_SITE.x, z: WHEEL_SITE.z, inner: WHEEL_SITE.radius + 0.5, outer: WHEEL_SITE.radius + 7 },
  round(MUSIC_SITE, MUSIC_SITE.radius + 2),
];
