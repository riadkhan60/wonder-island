/**
 * Hand-placed landmarks of Dewdrop Garden. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 *
 * It is a garden seen from a bug's height. Milo's teapot house, the balloon
 * and Shimmer's landing leaf are in the south. Giant paving stones lead north
 * from them to the pond, which is as big as a lake. West of the stones lie
 * Lacey's leaf house, the vegetable patch and, further on, a mossy hill and a
 * ring of toadstools; east of them are the flowerpot village, the watering
 * can, the tall flowers where Barnaby bakes and a fallen apple. A stream runs
 * from the pond east to the sea, and a bridge of spider silk hangs over it on
 * the way to Griff's leaf drum. Ember's shady corner is on the pond's
 * north-west shore.
 */
import type { Point2, Spawn } from "../types";

export const SPAWN: Spawn = { x: 0, z: 60, yaw: Math.PI };

/** The garden path of giant paving stones, and the beaten paths that leave it, as lines along their middles. */
export const PATHS: readonly (readonly Point2[])[] = [
  // The paving stones, north from the teapot to the pond.
  [
    { x: 0, z: 66 },
    { x: 0, z: 30 },
    { x: -1, z: 12 },
    { x: 0, z: -2 },
  ],
  // West to the vegetable patch, and east to the flowerpot village.
  [
    { x: 0, z: 27 },
    { x: -14, z: 28 },
    { x: -24, z: 27 },
  ],
  [
    { x: 0, z: 23 },
    { x: 14, z: 24 },
    { x: 24, z: 28 },
  ],
  // Past Lacey's to the toadstools, and on to Ember's shady corner.
  [
    { x: -1, z: 6 },
    { x: -18, z: 0 },
    { x: -36, z: -2 },
  ],
  [
    { x: -36, z: -2 },
    { x: -37, z: -16 },
    { x: -38, z: -28 },
  ],
  // To Barnaby's table among the tall flowers, and on over the silk bridge to Griff.
  [
    { x: 0, z: -1 },
    { x: 14, z: 0 },
    { x: 26, z: -3 },
  ],
  [
    { x: 26, z: -3 },
    { x: 37, z: -16 },
    { x: 40, z: -30 },
  ],
  [
    { x: 40, z: -48 },
    { x: 40, z: -52 },
  ],
];

/** How far the garden path reaches either side of its middle. */
export const PATH_HALF_WIDTH = 1.7;

/** A round patch of ground kept level: fully level inside `inner`, back to the rolling grass by `outer`. */
export interface LevelDisc extends Point2 {
  inner: number;
  outer: number;
}

/** A square-cornered patch of ground kept level: the vegetable patch. */
export interface LevelRect {
  west: number;
  east: number;
  north: number;
  south: number;
}

/**
 * The pond, too deep to wade except along a line of lily pads. The pads lead
 * over a shallow bar from the south shore to a mossy islet near the middle,
 * so a child who slips off one stands in water no deeper than Milo's knees.
 */
export const POND = { x: -2, z: -34, radius: 24, shore: 4, bed: -1.8 } as const;
export const ISLET = { x: -6, z: -36, inner: 2.6, outer: 8.6, top: 1.2 } as const;
export const PAD_LINE = {
  points: [
    { x: -13, z: -11 },
    { x: -11.5, z: -20 },
    { x: -7.5, z: -28.5 },
  ] as readonly Point2[],
  halfWidth: 2.6,
  bed: -0.45,
} as const;

/** The stream from the pond's east side to the sea, too deep to wade, with a grassy bank `bank` wide either side of its water. */
export const STREAM = {
  points: [
    { x: 16, z: -36 },
    { x: 30, z: -38 },
    { x: 48, z: -40 },
    { x: 68, z: -46 },
    { x: 98, z: -56 },
  ] as readonly Point2[],
  halfWidth: 2.4,
  bank: 3.8,
  bed: -1.2,
} as const;

/** The spider-silk bridge over the stream. */
export const SILK_BRIDGE = { x: 40, z: -39.1, length: 17, width: 2.4 } as const;

/** A mossy hill in the west, the highest ground in the garden. */
export const HILL = { x: -64, z: 2, radius: 13, height: 4.2 } as const;

/** The vegetable patch, where Anton keeps his rows: the beds of the game lie round `middle`. */
export const PATCH = {
  ground: { west: -52, east: -26, north: 14, south: 38 } as LevelRect,
  middle: { x: -39, z: 26 },
} as const;

const inRow = (count: number, x0: number, z0: number, x1: number, z1: number): Point2[] => Array.from({ length: count }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / (count - 1), z: z0 + ((z1 - z0) * i) / (count - 1) }));

/** What Anton has grown already, along the edges of his patch where the game with the seeds leaves room: cabbages as big as Milo, and carrots of which only the shoulders and the leaves show. */
export const CABBAGES: readonly Point2[] = [...inRow(8, -49.4, 15.7, -28.4, 15.7), ...inRow(5, -50.4, 20.4, -50.4, 32.4)];
export const CARROTS: readonly Point2[] = [...inRow(9, -48.6, 18, -28.6, 18), ...inRow(10, -50.4, 36.2, -28.8, 36.2)];
/** How far a cabbage reaches from its middle with its outermost leaves, and how big its firm heart is. */
export const CABBAGE = { reach: 1.05, heart: 0.62, height: 1.15 } as const;

/** Where the paper butterfly is painted, in the flowerpot village. It faces south. */
export const PAINTING = { x: 32, z: 38, radius: 7 } as const;

/** Barnaby's table, a mushroom cap among the tallest flowers. */
export const CAKE_TABLE = { x: 34, z: 3, radius: 6 } as const;

/** Ember's two leaves, side by side on the shady shore. */
export const DEW_LEAVES = { x: -46, z: -33, radius: 7 } as const;

/** Griff's leaf drum, over the silk bridge. */
export const DRUM = { x: 33, z: -57, radius: 6 } as const;

/** Milo's teapot house, its door facing where he starts, with the balloon and the signpost across the path from it. */
export const TEAPOT = { x: -8.2, z: 62.5, radius: 2.8 } as const;
export const BALLOON = { x: 11, z: 53 } as const;
export const SIGNPOST = { x: 5.5, z: 56 } as const;

/** Lacey's leaf house, and the nest of dandelion fluff beside it where the buglets sleep. */
export const LEAF_HOUSE = { x: -19, z: 14, radius: 3.2 } as const;
export const FLUFF_NEST = { x: -13, z: 11, radius: 1.6 } as const;

/** The flowerpot village: pots turned upside down, with little doors, to live in. */
export const POT_HOUSES: readonly (Point2 & { yaw: number })[] = [
  { x: 48, z: 34, yaw: -Math.PI / 2 },
  { x: 46, z: 24, yaw: -Math.PI / 2 },
  { x: 36, z: 19, yaw: 0 },
];
export const POT_HOUSE_RADIUS = 2.8;

/** Four upturned pots beside the village, each a hop higher than the one before. */
export const POT_STAIR: readonly (Point2 & { radius: number; height: number })[] = [
  { x: 27, z: 14, radius: 1.3, height: 1.1 },
  { x: 29.9, z: 12.6, radius: 1.5, height: 2.2 },
  { x: 33.1, z: 12.2, radius: 1.6, height: 3.3 },
  { x: 36.6, z: 11.6, radius: 1.8, height: 4.4 },
];

/** Tall pots that stand alone, for landing on from the air: far too high to jump up. */
export const TALL_POTS: readonly (Point2 & { id: string; radius: number; height: number })[] = [
  { id: "east", x: 64, z: 20, radius: 2.6, height: 6 },
  { id: "west", x: -60, z: 42, radius: 2.6, height: 5.4 },
  { id: "north", x: 14, z: -68, radius: 2.6, height: 6.4 },
];

/** A watering can as big as a house, and a fallen apple. */
export const WATERING_CAN = { x: 56, z: 8, radius: 3.8 } as const;
export const APPLE = { x: 52, z: -14, radius: 3.6 } as const;

/** The ring of toadstools: the singing ones stand on an arc round this point, open to the south. */
export const TOADSTOOLS = { x: -45, z: -10, radius: 4.5 } as const;

/** A giant dewdrop on a leaf, springy enough to bounce on. */
export const DEWDROP = { x: 13, z: 12 } as const;

/** Broad leaves lying on the grass, marked for landing. The first is Shimmer's own, by the teapot. */
export const LEAF_SPOTS: readonly (Point2 & { id: string })[] = [
  { id: "teapot", x: -9, z: 50 },
  { id: "patch", x: -21, z: 35 },
  { id: "village", x: 21, z: 36 },
  { id: "pond", x: 13, z: -5.5 },
  { id: "flowers", x: 44, z: -4 },
  { id: "toadstools", x: -31, z: 5 },
  { id: "shade", x: -49, z: -44 },
  { id: "drum", x: 46, z: -52 },
  { id: "far-bank", x: -6, z: -67 },
];
/** How far a landing leaf reaches from its middle. */
export const LEAF_RADIUS = 2.3;

/** Where each friend waits. */
export const FRIEND_SPOTS = {
  lacey: { x: -8, z: 12 },
  darcy: { x: 6, z: -2.6 },
  anton: { x: -23, z: 23 },
  ember: { x: -40, z: -38.5 },
  bert: { x: 25, z: 32 },
  barnaby: { x: 28, z: 1 },
  griff: { x: 38, z: -53.5 },
} as const;

/** The ground of each game that is played standing still. */
export const GAME_GROUNDS = [PAINTING, CAKE_TABLE, DEW_LEAVES, DRUM] as const;

/** Level ground round everything that stands or waits. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  { x: SPAWN.x, z: SPAWN.z, inner: 5, outer: 8 },
  { x: TEAPOT.x, z: TEAPOT.z, inner: 6, outer: 9 },
  { x: BALLOON.x, z: BALLOON.z, inner: 5, outer: 8 },
  { x: SIGNPOST.x, z: SIGNPOST.z, inner: 2.5, outer: 4.5 },
  { x: DEWDROP.x, z: DEWDROP.z, inner: 3.5, outer: 6 },
  { x: LEAF_HOUSE.x, z: LEAF_HOUSE.z, inner: 5, outer: 8 },
  { x: FLUFF_NEST.x, z: FLUFF_NEST.z, inner: 4, outer: 6 },
  ...POT_HOUSES.map((p) => ({ x: p.x, z: p.z, inner: 5, outer: 7.5 })),
  ...[...POT_STAIR, ...TALL_POTS].map((p) => ({ x: p.x, z: p.z, inner: p.radius + 1.5, outer: p.radius + 4 })),
  ...[WATERING_CAN, APPLE].map((t) => ({ x: t.x, z: t.z, inner: t.radius + 1.5, outer: t.radius + 4.5 })),
  { x: TOADSTOOLS.x, z: TOADSTOOLS.z, inner: TOADSTOOLS.radius + 2.5, outer: TOADSTOOLS.radius + 5 },
  ...LEAF_SPOTS.map((l) => ({ x: l.x, z: l.z, inner: LEAF_RADIUS + 0.7, outer: LEAF_RADIUS + 3.5 })),
  ...GAME_GROUNDS.map((g) => ({ x: g.x, z: g.z, inner: g.radius + 0.5, outer: g.radius + 3.5 })),
  ...Object.values(FRIEND_SPOTS).map((spot) => ({ x: spot.x, z: spot.z, inner: 3.5, outer: 6 })),
];
