/**
 * Hand-placed landmarks of Sunny Savanna. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 48, yaw: Math.PI };
/** And how: his first look is towards Ellie. */
export const LANDS = looking(SPAWN, 12);

/** The watering hole in the north-east, where everybody comes to drink and Hugo comes to wallow. */
export const LAKE = {
  x: 28,
  z: -16,
  radius: 10,
  /** Wide and gentle, so Milo can walk down to the water anywhere. */
  bank: 5,
  bedHeight: -0.55,
} as const;

export const RIVER = {
  /** Half width of the flat bed. */
  halfWidth: 1.8,
  /** Width of the gently sloping bank on each side: a little wider than Dino Valley's, as the grassland is a little higher. */
  bank: 5.2,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.5,
} as const;

/** The river leaves the watering hole and winds across the island to the sea in the south-west. */
export const RIVER_CONTROL_POINTS: readonly Point2[] = [
  { x: LAKE.x, z: LAKE.z },
  { x: 20, z: -9 },
  { x: 11, z: -3 },
  { x: 2, z: 1 },
  { x: -7, z: 3.5 },
  { x: -16, z: 6 },
  { x: -25, z: 10 },
  { x: -33, z: 15 },
  { x: -41, z: 21.5 },
  { x: -49, z: 28.5 },
  { x: -57, z: 36 },
  { x: -66, z: 45 },
  { x: -78, z: 56 },
  { x: -96, z: 72 },
];

/** Where the two bridges cross the river, as x positions along its course. */
export const BRIDGE_CROSSINGS = [
  { id: "river-bridge", nearX: 0 },
  { id: "west-bridge", nearX: -37 },
] as const;

/**
 * Table Rock: a great flat-topped rock in the north-west, with a ledge all
 * the way round half-way up. Its sides are gentle enough to walk up anywhere;
 * the top is flat enough to play on.
 */
export const TABLE_ROCK = {
  x: -24,
  z: -30,
  radius: 27,
  /** Flat across the top, out to here. */
  topRadius: 7.5,
  height: 7,
  /** The ledge: a flat ring this far from the middle, at this share of the full height. */
  ledge: { radius: 17, width: 1.4, share: 0.5 },
} as const;

export const HILLS: readonly Hill[] = [
  { id: "lookout-hill", x: -32, z: 42, radius: 8.5, topRadius: 1.8, height: 2.6 },
  { id: "sunrise-hill", x: 34, z: 16, radius: 8.5, topRadius: 1.8, height: 2.6 },
];

/** Flat clearings where the grass hut, the animal friends and the little drums are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 48, inner: 6, outer: 11, height: 1.6 },
  ellie: { id: "ellie", x: 14, z: 24, inner: 5, outer: 8.5, height: 1.5 },
  gigi: { id: "gigi", x: 18, z: -44, inner: 5.5, outer: 9.5, height: 1.7 },
  hugo: { id: "hugo", x: 48, z: 2, inner: 5.5, outer: 9.5, height: 1.5 },
  zara: { id: "zara", x: 30, z: 34, inner: 5.5, outer: 9.5, height: 1.6 },
  mika: { id: "mika", x: -48, z: 2, inner: 5.5, outer: 9.5, height: 1.6 },
  chimes: { id: "chimes", x: -15, z: 28, inner: 6.5, outer: 10, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Trails of trodden red earth. They lead from the grass hut to every friend,
 * over both bridges, round the watering hole, to the little drums and all the
 * way up Table Rock, so a child who follows a trail always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the hut, over the first bridge, to the foot of Table Rock.
  [
    { x: 0, z: 48 },
    { x: 0, z: 40 },
    { x: 0.3, z: 34 },
    { x: 0.6, z: 28 },
    { x: 1.2, z: 20 },
    { x: 1.6, z: 14 },
    { x: 1.84, z: 8.83 },
    { x: -2.34, z: -5.37 },
    { x: -5, z: -10 },
  ],
  // On up Table Rock, over the ledge, to the top.
  [
    { x: -5, z: -10 },
    { x: -8.5, z: -14 },
    { x: -12, z: -18 },
    { x: -15.5, z: -21.5 },
    { x: -18.5, z: -24.5 },
  ],
  // East to Ellie.
  [
    { x: 0.6, z: 28 },
    { x: 5.5, z: 27.2 },
    { x: 9.6, z: 25.8 },
  ],
  // South-east from the hut to Zara.
  [
    { x: 0, z: 40 },
    { x: 9, z: 40.5 },
    { x: 18, z: 39.5 },
    { x: 24.8, z: 36.6 },
  ],
  // To the little drums.
  [
    { x: 0.3, z: 34 },
    { x: -4.5, z: 32.6 },
    { x: -8.7, z: 30.9 },
  ],
  // West from the hut, past the little drums and over the second bridge, to Mika.
  [
    { x: 0, z: 40 },
    { x: -6, z: 39 },
    { x: -14, z: 37.5 },
    { x: -21, z: 35 },
    { x: -27, z: 30 },
    { x: -32.28, z: 23.83 },
    { x: -41.72, z: 12.42 },
    { x: -45, z: 6.6 },
  ],
  // From the first bridge west, between the river and Table Rock, to Mika: the short way back.
  [
    { x: -2.34, z: -5.37 },
    { x: -10, z: -3 },
    { x: -20, z: -1.5 },
    { x: -30, z: -0.5 },
    { x: -38, z: 0.5 },
    { x: -42.5, z: 1.5 },
  ],
  // From the first bridge north-east to Gigi, past the watering hole.
  [
    { x: -2.34, z: -5.37 },
    { x: 3, z: -12 },
    { x: 8, z: -20 },
    { x: 12, z: -29 },
    { x: 15, z: -36 },
    { x: 16.4, z: -38.7 },
  ],
  // A side trail down to the watering hole.
  [
    { x: 3, z: -12 },
    { x: 9, z: -14 },
    { x: 13, z: -15 },
  ],
  // From Zara's trail north-east, between Ellie and Zara and round the sunrise hill, to Hugo.
  [
    { x: 18, z: 39.5 },
    { x: 22, z: 31 },
    { x: 26, z: 24.5 },
    { x: 35, z: 26 },
    { x: 41, z: 20 },
    { x: 43.5, z: 12 },
    { x: 44.2, z: 6.4 },
  ],
  // From Hugo north round the far side of the watering hole to Gigi: the long way round.
  [
    { x: 44.2, z: 6.4 },
    { x: 42, z: 0 },
    { x: 43, z: -10 },
    { x: 43, z: -19 },
    { x: 38.5, z: -28 },
    { x: 31, z: -33 },
    { x: 24, z: -37.5 },
    { x: 21.5, z: -39.6 },
  ],
];
