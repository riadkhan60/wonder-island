/**
 * Hand-placed landmarks of Seashell Bay. Everything here is plain data with no
 * dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 28, yaw: Math.PI };
/** And how: his first look is towards Tilly. */
export const LANDS = looking(SPAWN, -5);

/**
 * A warm lagoon in the north of the island, open to the sea. It is shallow
 * from shore to shore: Milo wades right across it.
 */
export const LAGOON = {
  x: 0,
  z: -22,
  /** An oval, wider (east to west) than it is deep. */
  radiusX: 14,
  radiusZ: 11.5,
  /** Width of the beach that slopes into the water. */
  bank: 7,
  bedHeight: -0.45,
  /** Half the width of the channel that runs north from the lagoon out to sea. */
  mouthHalfWidth: 7,
} as const;

/** A little dry bank of sand in the lagoon. */
export const SANDBAR = { x: -4.5, z: -24.5, radius: 2.2, height: 0.5 } as const;

export const HILLS: readonly Hill[] = [
  { id: "lighthouse-hill", x: 23, z: -3, radius: 10, topRadius: 2.6, height: 3.2 },
  { id: "big-dune", x: -25, z: 7, radius: 9, topRadius: 1.3, height: 2.6 },
];

/** Flat clearings where the beach hut and the animal friends are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 28, inner: 6, outer: 11, height: 1.5 },
  tilly: { id: "tilly", x: -9, z: -3, inner: 3, outer: 6.5, height: 1.1 },
  coral: { id: "coral", x: -23.5, z: -9.5, inner: 5.5, outer: 9.5, height: 1.4 },
  mango: { id: "mango", x: 21, z: 14, inner: 5.5, outer: 9.5, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/** Where the pier leaves the beach, and how far it runs out over the lagoon (north). */
export const PIER_SITE = { x: 7, z: -6.8, length: 12, width: 3 } as const;

/** Boardwalk trails that lead from the beach hut to every friend, and to the pier. */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the hut to the pier.
  [
    { x: 0, z: 28 },
    { x: 0, z: 18 },
    { x: 1, z: 10 },
    { x: 4.5, z: 0.5 },
    { x: 7, z: -6 },
  ],
  // West to Tilly, by the water.
  [
    { x: 1, z: 10 },
    { x: -3, z: 3 },
    { x: -6.5, z: -1 },
  ],
  // On west, round the lagoon, to Coral.
  [
    { x: -3, z: 3 },
    { x: -12, z: 3.5 },
    { x: -17, z: -1 },
    { x: -20, z: -6 },
  ],
  // East to Mango.
  [
    { x: 1, z: 10 },
    { x: 8, z: 11.5 },
    { x: 16.5, z: 14 },
  ],
];
