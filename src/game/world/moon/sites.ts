/**
 * Hand-placed landmarks of the Stardust Moon. Everything here is plain data
 * with no dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 58, yaw: Math.PI };
/** And how: his first look is towards Mimi. */
export const LANDS = looking(SPAWN, 15);

/**
 * The Big Crater: a ring-shaped wall in the north-west, the highest ground on
 * the moon, with a wide flat floor inside. Its sides are gentle enough to
 * walk up anywhere, and on the south side there is a gap in the wall where
 * the trail goes in.
 */
export const BIG_CRATER = {
  x: -14,
  z: -42,
  /** Flat across the floor, out to here. */
  floorRadius: 8.5,
  /** The top of the wall runs round at this distance from the middle. */
  crestRadius: 15,
  /** Where the wall meets the ground outside. */
  footRadius: 29,
  /** How high the top of the wall stands above the ground outside... */
  wallHeight: 4.4,
  /** ...and how high the floor inside lies above it: the crater is a bowl on top of a low hill. */
  floorHeight: 1.8,
} as const;

/**
 * The gap in the Big Crater's wall. It faces south, towards where Milo comes
 * from: seen from the middle of the crater, the wall is at its lowest within
 * `open` of that direction and back to its full height by `shut` (both as
 * cosines of the angle away from it).
 */
export const GATE = {
  dirX: 0,
  dirZ: 1,
  open: Math.cos((11 * Math.PI) / 180),
  shut: Math.cos((40 * Math.PI) / 180),
  /** How much of its height the wall loses in the gap. */
  lowered: 0.56,
} as const;

/** A little crater: a round dip with a low rim, a few hops across. */
export interface CraterSite extends Point2 {
  id: string;
  /** How far from the middle the top of the rim runs. */
  radius: number;
  /** How far the floor lies below the ground around it. */
  depth: number;
  /** How far the rim stands above it. */
  rim: number;
}

/** How far out a little crater's rim slopes back down to the ground around it, as a share of its radius. */
export const CRATER_SKIRT = 1.55;
/** How much of a little crater's radius its flat floor takes up. */
export const CRATER_FLOOR = 0.3;

/** Nine little craters, dotted all over the moon. */
export const CRATERS: readonly CraterSite[] = [
  { id: "crater-south-west", x: -38, z: 50, radius: 6, depth: 0.9, rim: 0.45 },
  { id: "crater-home", x: -23, z: 60, radius: 5, depth: 0.75, rim: 0.4 },
  { id: "crater-middle", x: 14, z: 16, radius: 5.5, depth: 0.85, rim: 0.45 },
  { id: "crater-west", x: -54, z: 25, radius: 5, depth: 0.75, rim: 0.4 },
  { id: "crater-east", x: 44, z: -2, radius: 5.5, depth: 0.85, rim: 0.45 },
  { id: "crater-nova", x: 18, z: -22, radius: 5, depth: 0.75, rim: 0.4 },
  { id: "crater-north-east", x: 56, z: -30, radius: 6, depth: 0.9, rim: 0.45 },
  { id: "crater-north", x: 20, z: -62, radius: 6.5, depth: 1, rim: 0.5 },
  { id: "crater-north-west", x: -52, z: -38, radius: 5, depth: 0.75, rim: 0.4 },
];

/**
 * The Star Pool: a wide, shallow crater in the south-east that the sea of
 * stars has run into. Its banks are gentle all the way round, to wade in from.
 */
export const POOL = {
  x: 38,
  z: 30,
  radius: 7,
  bank: 4.5,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.55,
} as const;

export const HILLS: readonly Hill[] = [
  // In the middle of the moon, with the flag on top: from here Milo sees every place there is to go.
  { id: "flag-hill", x: 2, z: -8, radius: 10, topRadius: 1.8, height: 3 },
  { id: "earthrise-hill", x: 32, z: 50, radius: 8.5, topRadius: 1.8, height: 2.6 },
];

/** Flat clearings where the rocket, the animal friends and the singing crystals are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 58, inner: 6, outer: 11, height: 1.6 },
  mimi: { id: "mimi", x: 18, z: 36, inner: 5, outer: 8.5, height: 1.5 },
  luna: { id: "luna", x: -50, z: 4, inner: 5.5, outer: 9.5, height: 1.6 },
  // Cosmo's play mat lies on the floor of the Big Crater.
  cosmo: { id: "cosmo", x: BIG_CRATER.x, z: BIG_CRATER.z, inner: 5.5, outer: 8, height: 1.6 + BIG_CRATER.floorHeight },
  nova: { id: "nova", x: 36, z: -26, inner: 5.5, outer: 9.5, height: 1.6 },
  dusty: { id: "dusty", x: 58, z: 6, inner: 5.5, outer: 9.5, height: 1.5 },
  chimes: { id: "chimes", x: -20, z: 40, inner: 6.5, outer: 10, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Trails of trodden moon dust. They lead from the rocket to every friend,
 * into the Big Crater through the gap in its wall, up Flag Hill, past the
 * Star Pool and to the singing crystals, so a child who follows a trail
 * always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the rocket to the crossroads at the foot of Flag Hill.
  [
    { x: 0, z: 58 },
    { x: 0, z: 48 },
    { x: 0.4, z: 40 },
    { x: 0.8, z: 32 },
    { x: 1, z: 24 },
    { x: 0.6, z: 16 },
    { x: 0, z: 8 },
  ],
  // Up Flag Hill from the crossroads, to the flag.
  [
    { x: 0, z: 8 },
    { x: 0.8, z: 2 },
    { x: 1.6, z: -4 },
    { x: 2, z: -8 },
  ],
  // North-west from the crossroads, round the hill, and in through the gap in the Big Crater's wall to Cosmo.
  [
    { x: 0, z: 8 },
    { x: -7, z: 5 },
    { x: -12, z: -1 },
    { x: -14, z: -8 },
    { x: -14, z: -13 },
    { x: -14, z: -20 },
    { x: -14, z: -27 },
    { x: -14, z: -32 },
    { x: -14, z: -36.6 },
  ],
  // West from the crossroads to Luna.
  [
    { x: -7, z: 5 },
    { x: -18, z: 7 },
    { x: -30, z: 9.5 },
    { x: -40, z: 10.6 },
    { x: -47.5, z: 9.2 },
  ],
  // West from the rocket, past the singing crystals, and on round to Luna.
  [
    { x: 0, z: 48 },
    { x: -7, z: 46.6 },
    { x: -13, z: 45.6 },
    { x: -20, z: 46.8 },
    { x: -28, z: 43 },
    { x: -36, z: 35 },
    { x: -42, z: 26 },
    { x: -46, z: 17 },
    { x: -47.5, z: 9.2 },
  ],
  // From the foot of the Big Crater west to Luna: the short way back.
  [
    { x: -14, z: -13 },
    { x: -24, z: -10 },
    { x: -34, z: -6 },
    { x: -42, z: -1.5 },
    { x: -46, z: 0.8 },
  ],
  // East from the main trail to Mimi.
  [
    { x: 0.6, z: 37 },
    { x: 6, z: 36.4 },
    { x: 13, z: 35.8 },
  ],
  // From Mimi east, past the Star Pool, to Dusty.
  [
    { x: 22.6, z: 35 },
    { x: 26.4, z: 29 },
    { x: 28, z: 21 },
    { x: 33, z: 15.5 },
    { x: 42, z: 12.6 },
    { x: 50, z: 12.4 },
    { x: 55.4, z: 11.4 },
  ],
  // North-east from the crossroads, round the hill, to Nova.
  [
    { x: 0, z: 8 },
    { x: 8, z: 5.4 },
    { x: 14.5, z: -1 },
    { x: 21, z: -9 },
    { x: 27, z: -15.5 },
    { x: 33.4, z: -20.6 },
  ],
  // From Nova east and south to Dusty: the long way round.
  [
    { x: 39.5, z: -21.4 },
    { x: 46, z: -15 },
    { x: 51.5, z: -8 },
    { x: 55, z: -1 },
    { x: 56.2, z: 1.6 },
  ],
  // From Nova north-east to the garden of giant crystals.
  [
    { x: 39.6, z: -30.4 },
    { x: 42.5, z: -37 },
    { x: 44.6, z: -42.4 },
  ],
];
