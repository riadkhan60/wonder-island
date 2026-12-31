/**
 * Hand-placed landmarks of Rainbow Forest. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 *
 * Axes: +x is east, +z is south. Milo starts in the south looking north (-z).
 */

import { looking } from "../looking";
import type { Hill, Point2, Station } from "../types";

/** Yaw 0 faces +z (south); PI faces -z (north). */
export const SPAWN = { x: 0, z: 27, yaw: Math.PI } as const;
/** And how: his first look is towards Dottie. */
export const LANDS = looking(SPAWN, 10);

export const RIVER = {
  /** Half width of the flat river bed. */
  halfWidth: 2.4,
  /** Width of the gently sloping bank on each side. */
  bank: 5.0,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.55,
} as const;

/** The river winds west to east across the middle of the island. */
export const RIVER_CONTROL_POINTS: readonly Point2[] = [
  { x: -66, z: 5 },
  { x: -50, z: 7 },
  { x: -37, z: 3 },
  { x: -25, z: 6 },
  { x: -13, z: 0 },
  { x: -1, z: -6 },
  { x: 15, z: -9 },
  { x: 28, z: -5 },
  { x: 40, z: 0 },
  { x: 53, z: -3 },
  { x: 66, z: 1 },
];

/** A wide pool on the river where the duck family lives. */
export const POND = {
  x: 17,
  z: -9.5,
  radius: 6.5,
  bank: 2.5,
  bedHeight: -0.6,
  /** Tiny dry island in the middle of the pond. */
  isletRadius: 2.0,
  isletHeight: 0.5,
} as const;

export const HILLS: readonly Hill[] = [
  { id: "sunny-hill", x: -17, z: -17.5, radius: 13, topRadius: 1.5, height: 4.2 },
  { id: "lookout-knoll", x: 22, z: 17, radius: 9.5, topRadius: 1.2, height: 2.5 },
];

/** Flat clearings where the home and the animal friends are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 27, inner: 6, outer: 11, height: 1.5 },
  olive: { id: "olive", x: -19, z: 17, inner: 5.5, outer: 9.5, height: 1.5 },
  dottie: { id: "dottie", x: 15, z: 1, inner: 2.5, outer: 5.5, height: 1.2 },
  bruno: { id: "bruno", x: 15, z: -24, inner: 5.5, outer: 9.5, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Where the two bridges cross the river, as x positions along its course, and
 * where the south end of one lies that does not cross it squarely: the rainbow
 * bridge begins on the path, so that whoever simply walks on from the very
 * start comes up onto it, and not past its post into the river.
 */
export const BRIDGE_CROSSINGS: readonly { id: string; nearX: number; southX?: number }[] = [
  { id: "rainbow-bridge", nearX: 0, southX: 0 },
  { id: "willow-bridge", nearX: 34 },
];

/** Sandy footpaths that lead from Milo's home to every friend. */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 27 },
    { x: 0, z: 16 },
    { x: 0, z: 4 },
    { x: 0, z: -14 },
    { x: -1, z: -20 },
  ],
  [
    { x: 0, z: 16 },
    { x: -8, z: 17 },
    { x: -14, z: 17 },
  ],
  [
    { x: 0, z: 8 },
    { x: 7, z: 4 },
    { x: 12, z: 1.5 },
  ],
  [
    { x: 0, z: -14 },
    { x: 6, z: -19.5 },
    { x: 10.5, z: -22.5 },
  ],
  [
    { x: 0, z: -14 },
    { x: -6, z: -14.5 },
    { x: -11, z: -16 },
  ],
];
