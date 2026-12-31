/**
 * Hand-placed landmarks of Snowflake Hills. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 28, yaw: Math.PI };
/** And how: his first look is towards Penny. */
export const LANDS = looking(SPAWN, -20);

/** A frozen lake in the middle of the island. The ice is thick: Milo walks, and slides, right across. */
export const LAKE = {
  x: 4,
  z: -3.5,
  radius: 8.5,
  /** Width of the gentle shore around the ice. */
  bank: 3.5,
  /** Just above sea level, so the ice is dry. */
  iceHeight: 0.14,
} as const;

export const HILLS: readonly Hill[] = [
  { id: "aurora-hill", x: 15.5, z: -20.5, radius: 9, topRadius: 1.5, height: 3.7 },
  { id: "snowman-knoll", x: -26, z: 2, radius: 9, topRadius: 1.3, height: 2.6 },
];

/** Flat clearings where the igloo and the animal friends are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 28, inner: 6, outer: 11, height: 1.5 },
  penny: { id: "penny", x: -14, z: 13, inner: 3, outer: 6.5, height: 1.4 },
  finn: { id: "finn", x: -13, z: -19, inner: 5.5, outer: 9.5, height: 1.6 },
  wally: { id: "wally", x: 24, z: 4, inner: 5.5, outer: 9.5, height: 1.4 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/** Trails of trodden snow that lead from the igloo to every friend. */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the igloo to the shore of the lake.
  [
    { x: 0, z: 28 },
    { x: 0, z: 18 },
    { x: 1, z: 11 },
    { x: 2.5, z: 7.5 },
  ],
  // West to Penny.
  [
    { x: 0, z: 18 },
    { x: -6, z: 15 },
    { x: -11, z: 13.5 },
  ],
  // East to Wally.
  [
    { x: 1, z: 11 },
    { x: 9, z: 10 },
    { x: 15, z: 7.5 },
    { x: 19.5, z: 5 },
  ],
  // Around the west side of the lake, north to Finn.
  [
    { x: -6, z: 15 },
    { x: -11, z: 4 },
    { x: -11.5, z: -7 },
    { x: -12, z: -14.5 },
  ],
];
