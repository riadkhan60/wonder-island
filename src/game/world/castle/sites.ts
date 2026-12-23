/**
 * Where things are in Storybook Castle: the moat and the castle's own island
 * inside it, the ford in the west, the course of the Gallop all the way
 * round, two brooks, Orchard Hill, the paths, and the spot of every building,
 * friend and game. Numbers only; the ground (`terrain.ts`) is shaped round
 * them and `layout.ts` puts things on them. North is -z.
 */
import type { RoundedCorner } from "../track";
import type { Point2 } from "../types";

/** Milo starts in the south of the park, looking up the drive to the castle. */
export const SPAWN = { x: 0, z: 72, yaw: Math.PI } as const;

/**
 * The moat: the water between two rectangles with rounded corners round the
 * same middle, each given by how far it goes each way and how round its
 * corners are. The castle stands inside the inner one.
 */
export const MOAT = {
  x: 0,
  z: -8,
  outer: { halfX: 36, halfZ: 34, corner: 14 },
  inner: { halfX: 27, halfZ: 25, corner: 5 },
} as const;

/**
 * The bank on both sides of the water: how far back from the edge the land is
 * level, where the water comes up to and how much the bank rises there for
 * every metre, how far out the bed is reached, and how deep it is.
 */
export const BANK = { level: 3.2, water: -0.34, rise: 0.7, bed: -4, depth: -2 } as const;

/**
 * The ford in the west of the moat: the bed comes up to a depth Milo can wade
 * through, this far each side of its middle, and goes down again over `ease`.
 * In its south half are the stepping stones, their three columns this far
 * apart from the first on; its north half is left open for the pony, in line
 * with the way through the castle's west wall.
 */
export const FORD = { z: 5.8, half: 6.4, ease: 4, depth: -0.45, stones: 6.7, apart: 2.4 } as const;

/** The mown course of the Gallop, right round the castle: it starts on the straight before the great bridge and goes east, so the castle is always on the left. */
export const COURSE_CORNERS: readonly RoundedCorner[] = [
  { x: 50, z: 54, radius: 15 },
  { x: 61, z: 14, radius: 24 },
  { x: 48, z: -14, radius: 15 },
  { x: 61, z: -44, radius: 13 },
  { x: 24, z: -63, radius: 16 },
  { x: -8, z: -53, radius: 16 },
  { x: -43, z: -63, radius: 13 },
  { x: -61, z: -26, radius: 18 },
  { x: -48, z: 4, radius: 14 },
  { x: -61, z: 34, radius: 12 },
  { x: -38, z: 54, radius: 14 },
];
/** Half the width of the course. */
export const COURSE_HALF = 4.5;

/** A brook: from its spring, over the course, down to the sea. */
export interface BrookLine {
  id: "north" | "west";
  points: readonly Point2[];
}

export const BROOKS: readonly BrookLine[] = [
  {
    id: "north",
    points: [
      { x: 33.2, z: -43.8 },
      { x: 39.2, z: -55.2 },
      { x: 44.8, z: -66 },
      { x: 48, z: -74 },
      { x: 52, z: -85 },
    ],
  },
  {
    id: "west",
    points: [
      { x: -45.6, z: 22 },
      { x: -54.1, z: 18.2 },
      { x: -60, z: 15.7 },
      { x: -67, z: 18.6 },
      { x: -79, z: 27 },
      { x: -91, z: 37 },
    ],
  },
];
/** A brook's bed: half its width, how far its banks slope up from it, and how much lower it lies than the grass. */
export const BROOK = { half: 1, ease: 1.5, depth: 0.42 } as const;

/** Orchard Hill, in the north. */
export const HILL = { x: -8, z: -74, radius: 14, height: 3.7 } as const;

/** The riding meadow, where Royal Orders is played: level grass, given by its middle and how far it goes each way. */
export const MEADOW = { x: -22, z: 40.2, halfX: 15, halfZ: 8 } as const;

/**
 * The paths, each as a line. In the park: the drive to the great bridge, the
 * ways west to the ford and the den and east to the stables and the maze, and
 * from the north bridge up to the orchard. Inside: from the gate to the hall,
 * the library, the north gate and the postern. Each stops at the bank, where
 * a bridge or the stepping stones carry on.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 72 },
    { x: 0, z: 29.4 },
  ],
  [
    { x: 0, z: 32.5 },
    { x: -33, z: 30.6 },
    { x: -41, z: 20 },
    { x: -42, z: 3 },
    { x: -62, z: 3 },
  ],
  [
    { x: 0, z: 36 },
    { x: 22, z: 36 },
    { x: 40, z: 29 },
    { x: 43, z: 10 },
    { x: 43, z: -14 },
    { x: 58, z: -14 },
  ],
  [
    { x: 7.2, z: -45.4 },
    { x: 4, z: -52 },
    { x: -6.4, z: -61.5 },
    { x: -8, z: -73 },
  ],
  [
    { x: 0, z: 13.6 },
    { x: 0, z: 3 },
    { x: -5, z: -3 },
    { x: -6, z: -18 },
  ],
  [
    { x: 0, z: 3 },
    { x: 6, z: -4 },
    { x: 7.2, z: -16 },
    { x: 7.2, z: -29.6 },
  ],
  [
    { x: 7.2, z: -14 },
    { x: 16, z: -15 },
  ],
  [
    { x: 0, z: 3 },
    { x: -23.6, z: 3 },
  ],
];
/** Half the width of a path, as it is drawn on the ground. */
export const PATH_HALF = 1.3;

/** The castle's low walls stand on a rectangle inside the moat: how far each goes from the middle line, and how thick and how high they are. */
export const CASTLE = { west: -22.5, east: 22.5, north: -28.5, south: 12.6, thick: 0.9, high: 2.6 } as const;
/** The ways through the walls: the middle of each along its wall, and half its width. */
export const GATE = { x: 0, half: 2.6 } as const;
export const NORTH_GATE = { x: 7.2, half: 2.3 } as const;
export const POSTERN = { z: 3, half: 2.5 } as const;

/** Buildings and other big things: where each stands, how far it reaches, and which way its front looks. */
export const HOME_SITE = { x: -8.4, z: 72.6, radius: 2.8 } as const;
export const SIGNPOST_SITE = { x: 5.5, z: 67 } as const;
export const BALLOON_SITE = { x: 10, z: 64.5 } as const;
/** The great hall, open to the south: its middle, and half its width and its depth. */
export const HALL_SITE = { x: -6, z: -24, halfX: 9.5, halfZ: 4.5 } as const;
/** The library: a round tower in the castle's north-east corner with its south side cut away. */
export const LIBRARY_SITE = { x: 17, z: -22.5, radius: 6 } as const;
/** The round towers of the other corners, and the two of the gate. */
export const CORNER_TOWERS = [
  { x: -22.5, z: -28.5, radius: 2.6 },
  { x: -22.5, z: 12.6, radius: 2.4 },
  { x: 22.5, z: 12.6, radius: 2.8 },
] as const;
export const GATE_TOWERS = [
  { x: -4.4, z: 12.6, radius: 1.7 },
  { x: 4.4, z: 12.6, radius: 1.7 },
] as const;
export const WELL_SITE = { x: 0, z: -7, radius: 1.3 } as const;
/** The kitchen garden, in the east of the courtyard: its middle, and half its size each way. */
export const KITCHEN_GARDEN = { x: 15, z: 1.5, halfX: 5.5, halfZ: 5.5 } as const;
export const STABLE_SITE = { x: 31, z: 42, radius: 4.6, yaw: -Math.PI / 2 } as const;
/** Where Domino waits for Milo, beside the stables. She looks along the way round, so that a child who only holds Go joins it, going the right way. */
export const PONY_SITE = { x: 19, z: 45.4, yaw: (75 * Math.PI) / 180 } as const;
/** Esme's den: a round house of stone, its door looking east. */
export const DEN_SITE = { x: -71, z: 1, radius: 4.2, yaw: Math.PI / 2 } as const;
/** The dragonets' basket by the den's door, and the pool of soapsuds Esme blows her bubbles from. */
export const NEST_SITE = { x: -65, z: -5.5, radius: 1.7 } as const;
export const POOL_SITE = { x: -64, z: 11, radius: 3 } as const;
/** The hedge maze: its middle, half its size each way, and how wide each of its ways is from the middle of one hedge to the middle of the next. Its gate is in its west side. */
export const MAZE_SITE = { x: 69, z: -14, half: 10, cell: 4 } as const;

/** How high the tall things stand, from the ground to the tips of their roofs: the drawing keeps to it, and a bubble floats over it. The corner towers in the order of `CORNER_TOWERS`. */
export const TALL = { corners: [12.5, 9.6, 11], gate: 8, banner: 9, library: 15.5, hall: 8.5, stables: 5.4, den: 5.6 } as const;

/** The velvet cushions that sing, in the south-west of the courtyard: they lie on an arc round this point, open to the north, this far round it. */
export const MUSIC_SITE = { x: -11.5, z: 4.6, radius: 6, span: (120 * Math.PI) / 180 } as const;
/** The haystack to bounce on, behind the stables. */
export const HAY_SITE = { x: 41, z: 39 } as const;
/** The giant books to climb, against the castle's east wall: the first of the row, and how far apart they stand. */
export const BOOKS_SITE = { x: 20.6, z: -14.4, step: 2.1 } as const;

/** Low hedges out in the park with a star over each, to be leapt on the pony: where each stands, and the way it is leapt. */
export const STAR_HEDGE_SITES = [
  { id: "west", x: -45.5, z: -24, yaw: 0 },
  { id: "south-west", x: -34, z: 65.5, yaw: Math.PI / 2 },
  { id: "south-east", x: 33, z: 66, yaw: Math.PI / 2 },
] as const;

/** Where each friend waits. */
export const FRIEND_SITES = {
  esme: { x: -62.5, z: -1.5 },
  leo: { x: 10.5, z: 46.4 },
  cordelia: { x: -43.2, z: 9 },
  percy: { x: -16.8, z: -1 },
  tabitha: { x: -7, z: 42 },
  walter: { x: -13, z: -16.6 },
  pandora: { x: 13, z: -12 },
} as const;

/** Level ground: flat out to `inner` from its middle, and rolling again from `outer`. */
export interface LevelDisc {
  x: number;
  z: number;
  inner: number;
  outer: number;
}

const round = (site: { x: number; z: number }, inner: number): LevelDisc => ({ x: site.x, z: site.z, inner, outer: inner + 3 });

/** Level ground round everything that stands in the park, and round every friend. Inside the moat all of it is level. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  round(HOME_SITE, 6),
  round(SIGNPOST_SITE, 2.5),
  round(BALLOON_SITE, 5),
  round(STABLE_SITE, STABLE_SITE.radius + 3),
  round(PONY_SITE, 4),
  round(DEN_SITE, DEN_SITE.radius + 2.5),
  round(NEST_SITE, NEST_SITE.radius + 2.5),
  round(POOL_SITE, POOL_SITE.radius + 2.5),
  round(MAZE_SITE, MAZE_SITE.half * 1.42),
  round(HAY_SITE, 4),
  ...[-10, 0, 10].map((across) => round({ x: MEADOW.x + across, z: MEADOW.z }, 10)),
  ...STAR_HEDGE_SITES.map((site) => round(site, 6)),
  ...Object.values(FRIEND_SITES).map((site) => round(site, 4)),
];
