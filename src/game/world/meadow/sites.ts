/**
 * Hand-placed landmarks of Maple Meadow. Everything here is plain data with no
 * dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 27, yaw: Math.PI };
/** And how: his first look is towards Hattie. */
export const LANDS = looking(SPAWN, -10);

/** A quiet pond in the north, where the brook begins. */
export const POND = {
  x: -6,
  z: -26,
  radius: 5.2,
  /** Wide and gentle, so Milo can walk down to the water anywhere. */
  bank: 4.4,
  bedHeight: -0.5,
} as const;

export const BROOK = {
  /** Half width of the flat bed. */
  halfWidth: 1.5,
  /** Width of the gently sloping bank on each side. */
  bank: 4.4,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.45,
} as const;

/** The brook leaves the pond, winds south-east across the island and runs into the sea in the east. */
export const BROOK_CONTROL_POINTS: readonly Point2[] = [
  { x: POND.x, z: POND.z },
  { x: -5.5, z: -19 },
  { x: -2, z: -13.5 },
  { x: 4, z: -9 },
  { x: 12, z: -5.5 },
  { x: 21, z: 0 },
  { x: 30, z: 5 },
  { x: 40, z: 9.5 },
  { x: 52, z: 12 },
  { x: 66, z: 13 },
];

/** Where the bridge crosses the brook, as an x position along its course. */
export const BRIDGE_CROSSING = { id: "brook-bridge", nearX: 4 } as const;

export const HILLS: readonly Hill[] = [
  { id: "windmill-hill", x: -22, z: -13, radius: 12, topRadius: 2.6, height: 3.8 },
  { id: "scarecrow-knoll", x: 23, z: 17, radius: 9, topRadius: 1.6, height: 2.4 },
];

/** Flat clearings where the pumpkin house and the animal friends are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 27, inner: 6, outer: 11, height: 1.5 },
  hattie: { id: "hattie", x: -11, z: 2, inner: 3, outer: 6.5, height: 1.3 },
  sadie: { id: "sadie", x: -21, z: 13, inner: 5.5, outer: 9.5, height: 1.5 },
  rosie: { id: "rosie", x: 15, z: -23, inner: 5.5, outer: 9.5, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/** Trails of trodden earth that lead from the pumpkin house to every friend, to the windmill and to the scarecrow. */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the house, over the bridge, to Rosie's pumpkin patch.
  [
    { x: 0, z: 27 },
    { x: 0, z: 16 },
    { x: 0, z: 6 },
    { x: 1.2, z: -4.1 },
    { x: 6.8, z: -13.9 },
    { x: 9.2, z: -16.6 },
    { x: 10.8, z: -18.6 },
  ],
  // West to Hattie.
  [
    { x: 0, z: 6 },
    { x: -4.5, z: 4.5 },
    { x: -8.2, z: 2.6 },
  ],
  // On north-west, up the hill to the windmill.
  [
    { x: -8.2, z: 2.6 },
    { x: -13.5, z: -3 },
    { x: -17.5, z: -8 },
    { x: -20, z: -11 },
  ],
  // South-west to Sadie.
  [
    { x: 0, z: 11 },
    { x: -7, z: 9.8 },
    { x: -12.5, z: 10.2 },
    { x: -16.2, z: 11.2 },
  ],
  // East to the scarecrow's hill.
  [
    { x: 0, z: 10 },
    { x: 9, z: 11.5 },
    { x: 16, z: 14.2 },
    { x: 20.2, z: 16 },
  ],
];
