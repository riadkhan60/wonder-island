/**
 * Hand-placed landmarks of Dino Valley. Everything here is plain data with no
 * dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 44, yaw: Math.PI };
/** And how: his first look is towards Tessa. */
export const LANDS = looking(SPAWN, -12);

/** A wide, shallow lake in the west, where the river begins. */
export const LAKE = {
  x: -36,
  z: -4,
  radius: 8.5,
  /** Wide and gentle, so Milo can walk down to the water anywhere. */
  bank: 5,
  bedHeight: -0.55,
} as const;

export const RIVER = {
  /** Half width of the flat bed. */
  halfWidth: 1.8,
  /** Width of the gently sloping bank on each side. */
  bank: 4.6,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.5,
} as const;

/** The river leaves the lake, crosses the whole island and runs into the sea in the south-east. */
export const RIVER_CONTROL_POINTS: readonly Point2[] = [
  { x: LAKE.x, z: LAKE.z },
  { x: -27, z: 0 },
  { x: -18, z: 4 },
  { x: -8, z: 5.5 },
  { x: 2, z: 5 },
  { x: 12, z: 7 },
  { x: 21, z: 12 },
  { x: 29, z: 19 },
  { x: 37, z: 27 },
  { x: 46, z: 35 },
  { x: 58, z: 44 },
  { x: 74, z: 56 },
  { x: 92, z: 68 },
];

/** Where the two bridges cross the river, as x positions along its course. */
export const BRIDGE_CROSSINGS = [
  { id: "river-bridge", nearX: -3 },
  { id: "east-bridge", nearX: 25 },
] as const;

/**
 * Bubble Mountain: a friendly old volcano in the north that blows bubbles
 * instead of smoke. Its sides are gentle enough to walk all the way up, and
 * the top is a shallow bowl.
 */
export const MOUNTAIN = {
  x: 8,
  z: -30,
  radius: 26,
  /** Flat across the top, out to here. */
  topRadius: 6,
  height: 7.6,
  crater: {
    radius: 4.6,
    /** Flat in the middle of the bowl, out to here. */
    floorRadius: 1.6,
    depth: 1,
  },
} as const;

export const HILLS: readonly Hill[] = [
  { id: "lookout-hill", x: -18, z: 40, radius: 9, topRadius: 1.8, height: 2.8 },
  { id: "sunrise-hill", x: 44, z: 9, radius: 8, topRadius: 1.8, height: 2.6 },
];

/** Flat clearings where the egg house, the animal friends and the musical stones are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 44, inner: 6, outer: 11, height: 1.6 },
  tessa: { id: "tessa", x: -14, z: 22, inner: 5, outer: 8.5, height: 1.5 },
  stella: { id: "stella", x: -30, z: 28, inner: 5.5, outer: 9.5, height: 1.6 },
  rory: { id: "rory", x: 24, z: 37, inner: 5.5, outer: 9.5, height: 1.6 },
  benny: { id: "benny", x: -30, z: -30, inner: 5.5, outer: 9.5, height: 1.7 },
  annie: { id: "annie", x: 40, z: -8, inner: 5.5, outer: 9.5, height: 1.6 },
  chimes: { id: "chimes", x: 12, z: 23, inner: 6.5, outer: 10, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Trails of trodden earth. They lead from the egg house to every friend, over
 * both bridges, round to the musical stones and all the way up the mountain,
 * so a child who follows a trail always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the house, over the first bridge, to the foot of the mountain.
  [
    { x: 0, z: 44 },
    { x: 0, z: 35 },
    { x: -1, z: 26 },
    { x: -3, z: 17 },
    { x: -2.4, z: 11.6 },
    { x: -3.6, z: -1.2 },
    { x: -1, z: -6 },
  ],
  // On up the mountain, to the rim of the bowl.
  [
    { x: -1, z: -6 },
    { x: 1.5, z: -12.5 },
    { x: 4, z: -19 },
    { x: 6, z: -25 },
  ],
  // West to Tessa.
  [
    { x: -3, z: 17 },
    { x: -7, z: 19.5 },
    { x: -10, z: 21.2 },
  ],
  // South-west to Stella.
  [
    { x: -1, z: 26 },
    { x: -10, z: 29.5 },
    { x: -19, z: 30 },
    { x: -24.5, z: 29 },
  ],
  // East from the house to Rory.
  [
    { x: 0, z: 35 },
    { x: 8, z: 37.5 },
    { x: 14, z: 38 },
    { x: 18.5, z: 37.6 },
  ],
  // To the musical stones.
  [
    { x: -0.5, z: 30 },
    { x: 3.5, z: 26.5 },
    { x: 6.5, z: 24.5 },
  ],
  // North-west from the first bridge to Benny, past the lake.
  [
    { x: -3.6, z: -1.2 },
    { x: -10, z: -8 },
    { x: -18, z: -18 },
    { x: -25.5, z: -26 },
  ],
  // A side trail down to the lake.
  [
    { x: -10, z: -8 },
    { x: -17, z: -7 },
    { x: -22.5, z: -5.5 },
  ],
  // East along the foot of the mountain to Annie.
  [
    { x: -1, z: -6 },
    { x: 8, z: -2.5 },
    { x: 18, z: -3 },
    { x: 27, z: -5.5 },
    { x: 34.5, z: -7.5 },
  ],
  // From Rory over the second bridge and on north to Annie: the long way round.
  [
    { x: 18.5, z: 37.6 },
    { x: 20.6, z: 31.5 },
    { x: 21.2, z: 26 },
    { x: 20.8, z: 20.1 },
    { x: 29.3, z: 10.6 },
    { x: 32, z: 3 },
    { x: 34, z: -3 },
    { x: 34.5, z: -7.5 },
  ],
];
