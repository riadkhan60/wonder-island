/**
 * Hand-placed landmarks of Sparkle Reef. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 58, yaw: Math.PI };
/** And how: his first look is towards Simon. */
export const LANDS = looking(SPAWN, 17);

/**
 * The coral ridge: a long curve of old coral round the north-west of the
 * reef, the highest ground there is. Its sides are gentle enough to walk up
 * anywhere, and a trail climbs it from Opal's garden.
 */
export const RIDGE = {
  /** The line its top follows. */
  line: [
    { x: -56, z: -20 },
    { x: -50, z: -36 },
    { x: -38, z: -48 },
    { x: -27, z: -55 },
  ] as readonly Point2[],
  /** How high its top stands above the sand around it. */
  height: 4,
  /** At its full height within this distance of the line... */
  topWidth: 1.6,
  /** ...and back down on the sand at this distance. */
  footWidth: 12,
} as const;

/** The wide, flat bed of sand the sunken ship lies on, in the middle of the reef. */
export const SHIP_BED = { id: "ship", x: 3, z: -11, inner: 12, outer: 17, height: 1.6 } as const satisfies Station;

/**
 * The kelp forest, in the west, in the shelter of the coral ridge. Kelp grows
 * all over it, as tall as a house, except in a little clearing in the middle.
 */
export const KELP_FOREST = { x: -36, z: -22, radius: 11.5, clearing: 3.2 } as const;

export const HILLS: readonly Hill[] = [
  { id: "sandy-mound", x: 32, z: 50, radius: 8.5, topRadius: 1.8, height: 2.6 },
  { id: "far-mound", x: 30, z: -54, radius: 8, topRadius: 1.8, height: 2.2 },
];

/** Flat clearings where the submarine, the animal friends and the singing shells are. */
export const STATIONS = {
  home: { id: "home", x: 1, z: 58, inner: 6, outer: 11, height: 1.6 },
  simon: { id: "simon", x: 18, z: 36, inner: 5, outer: 8.5, height: 1.5 },
  otis: { id: "otis", x: -50, z: 4, inner: 5.5, outer: 9.5, height: 1.6 },
  opal: { id: "opal", x: -10, z: -36, inner: 5.5, outer: 9.5, height: 1.7 },
  della: { id: "della", x: 36, z: -26, inner: 5.5, outer: 9.5, height: 1.6 },
  polly: { id: "polly", x: 58, z: 6, inner: 5.5, outer: 9.5, height: 1.5 },
  chimes: { id: "chimes", x: -20, z: 40, inner: 6.5, outer: 10, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Trails of pale, clean sand between the corals. They lead from the submarine
 * to every friend, to the gangplank of the sunken ship, into the kelp forest,
 * past the singing shells and up the coral ridge, so a child who follows a
 * trail always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the submarine to the crossroads in front of the sunken ship.
  [
    { x: 0, z: 58 },
    { x: 0, z: 48 },
    { x: 0.4, z: 40 },
    { x: 0.8, z: 32 },
    { x: 1, z: 24 },
    { x: 0.6, z: 16 },
    { x: 0, z: 8 },
  ],
  // From the crossroads to the foot of the ship's gangplank.
  [
    { x: 0, z: 8 },
    { x: 1.8, z: 2.5 },
    { x: 3, z: -2.8 },
  ],
  // North-west from the crossroads, round the bow of the ship, to Opal.
  [
    { x: 0, z: 8 },
    { x: -8, z: 5 },
    { x: -15, z: -3 },
    { x: -17.5, z: -13 },
    { x: -15.5, z: -22 },
    { x: -11.5, z: -28 },
    { x: -10.4, z: -30.6 },
  ],
  // West from the crossroads to Otis.
  [
    { x: -8, z: 5 },
    { x: -18, z: 7 },
    { x: -30, z: 9.5 },
    { x: -40, z: 10.6 },
    { x: -47.5, z: 9.2 },
  ],
  // West from the submarine, past the singing shells, and on round to Otis.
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
  // From the trail to Opal west, along the edge of the kelp forest, to Otis.
  [
    { x: -17.5, z: -13 },
    { x: -26, z: -10.5 },
    { x: -36, z: -7 },
    { x: -43, z: -2 },
    { x: -45.2, z: 1.4 },
  ],
  // Into the kelp forest, to the clearing in its middle.
  [
    { x: -36, z: -7 },
    { x: -36.4, z: -12.5 },
    { x: -36, z: -17.6 },
  ],
  // East from the main trail to Simon.
  [
    { x: 0.6, z: 37 },
    { x: 6, z: 36.4 },
    { x: 13, z: 35.8 },
  ],
  // From Simon east, past the giant clam, to Polly.
  [
    { x: 22.6, z: 35 },
    { x: 26.4, z: 29 },
    { x: 28, z: 21 },
    { x: 33, z: 15.5 },
    { x: 42, z: 12.6 },
    { x: 50, z: 12.4 },
    { x: 55.4, z: 11.4 },
  ],
  // North-east from the crossroads, round the stern of the ship, to Della.
  [
    { x: 0, z: 8 },
    { x: 8, z: 5.4 },
    { x: 15.5, z: -0.5 },
    { x: 21.5, z: -9 },
    { x: 27, z: -15.5 },
    { x: 32.6, z: -21.2 },
  ],
  // From Della east and south to Polly: the long way round.
  [
    { x: 39.5, z: -21.4 },
    { x: 46, z: -15 },
    { x: 51.5, z: -8 },
    { x: 55, z: -1 },
    { x: 56.2, z: 1.6 },
  ],
  // From Della north-east to the garden of giant anemones.
  [
    { x: 39.6, z: -30.4 },
    { x: 41.6, z: -35.5 },
    { x: 42.2, z: -39.2 },
  ],
  // From Opal's garden west, up the coral ridge to its top.
  [
    { x: -15.3, z: -37.4 },
    { x: -22, z: -41 },
    { x: -29, z: -45 },
    { x: -33.5, z: -46.6 },
    { x: -38, z: -48 },
  ],
];
