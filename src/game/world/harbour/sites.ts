/**
 * Where things are in Puffin Harbour: the bay in the middle and the ways in
 * and out of it, Puffin Rock, the squares of the chart, the roads round the
 * shore, and the spot of every building, friend and game. Numbers only; the
 * ground (`terrain.ts`) is shaped round them and `layout.ts` puts things on
 * them. North is -z.
 */
import { looking } from "../looking";
import type { Point2 } from "../types";

/** Milo starts at the south end of the harbour lane, looking up it towards the water. */
export const SPAWN = { x: 0, z: 61, yaw: Math.PI } as const;
/** And how: his first look is towards Lottie. */
export const LANDS = looking(SPAWN, 14);

/** The bay: a rectangle with rounded corners, given by its middle, how far it goes each way, and how round its corners are. */
export const BAY = { x: 0, z: -15, halfX: 44, halfZ: 39, corner: 12 } as const;

/** The harbour mouth: a channel through the north shore, from inside the bay out to the open sea. */
export const MOUTH = { x: 0, halfWidth: 8, from: -45 } as const;

/** Puffin Rock, the little island in the bay. */
export const ROCK = { x: -25.5, z: -23.5, radius: 7.5 } as const;

/**
 * The bank all round the water: how far back from the shore the land is
 * level, where the water comes up to and how much the bank rises there for
 * every metre, how far out the bed is reached, and how deep it is.
 */
export const BANK = { level: 3.2, water: -0.34, rise: 0.7, bed: -4, depth: -2 } as const;

/** The chart: four squares by four, each this wide. Columns A to D run from west to east, rows 1 to 4 from south to north. */
export const CHART = { size: 17, columns: [-25.5, -8.5, 8.5, 25.5], rows: [10.5, -6.5, -23.5, -40.5] } as const;

/** The roads and paths, each as a line: the harbour lane, the quay, the west shore and the east shore, and the lane up Cottage Hill. */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 61 },
    { x: 0, z: 30 },
  ],
  [
    { x: -44, z: 30 },
    { x: 44, z: 30 },
  ],
  [
    { x: -44, z: 30 },
    { x: -51, z: 18 },
    { x: -51, z: -42 },
    { x: -46, z: -56 },
    { x: -34, z: -64 },
    { x: -14, z: -64 },
  ],
  [
    { x: 44, z: 30 },
    { x: 51, z: 18 },
    { x: 51, z: -42 },
    { x: 46, z: -56 },
    { x: 34, z: -64 },
    { x: 14, z: -64 },
  ],
  [
    { x: 0, z: 46 },
    { x: -20, z: 47 },
    { x: -36, z: 52 },
  ],
];

/** Half the width of a road, as it is drawn on the ground. */
export const ROAD_HALF = 1.3;

/** Cottage Hill, in the south-west: level on top, where three cottages look out over the bay. */
export const HILL = { x: -42, z: 53, top: 9.5, radius: 22, height: 4.2 } as const;

/** Buildings and other big things: where each stands, how far it reaches, and which way its front looks. */
export const HOME_SITE = { x: -8.2, z: 61.5, radius: 2.8 } as const;
export const SIGNPOST_SITE = { x: 5.5, z: 56 } as const;
export const BALLOON_SITE = { x: 11, z: 53 } as const;
export const CLOCK_SITE = { x: 8, z: 38, radius: 2.2, yaw: Math.PI } as const;
export const SHOP_SITE = { x: 22, z: 38.5, radius: 3.6, yaw: Math.PI } as const;
export const MARKET_SITE = { x: 40, z: 39, radius: 4.2, yaw: Math.PI } as const;
export const OFFICE_SITE = { x: 61, z: 20, radius: 3.6, yaw: -Math.PI / 2 } as const;
export const BOATYARD_SITE = { x: 62, z: -5, radius: 4.6, yaw: -Math.PI / 2 } as const;
export const CHART_ROOM_SITE = { x: -61, z: 2, radius: 3.6, yaw: Math.PI / 2 } as const;
export const BURROW_SITE = { x: -61, z: -30, radius: 3.4, yaw: Math.PI / 2 } as const;
export const CARGO_CRANE_SITE = { x: -8, z: 33.8, radius: 0.9, yaw: Math.PI } as const;

/** The painted cottages: three on top of the hill and two at its foot. */
export const COTTAGE_SITES: readonly (Point2 & { yaw: number })[] = [
  { x: -47, z: 48.5, yaw: Math.PI * 0.86 },
  { x: -48.5, z: 56, yaw: Math.PI / 2 },
  { x: -41, z: 59.5, yaw: Math.PI * 0.86 },
  { x: -15, z: 41.5, yaw: 0 },
  { x: -18, z: 53, yaw: Math.PI },
];
export const COTTAGE_RADIUS = 2.3;

/** The pufflings' nest by the burrow's door. */
export const NEST_SITE = { x: -57, z: -36.5, radius: 1.6 } as const;

/** The music corner on the east shore: the glass floats stand on an arc round this point, open to the west. */
export const MUSIC_SITE = { x: 61, z: -36, radius: 4.5 } as const;

/** The big life-ring to bounce on, and the stacks of crates to hop up. */
export const RING_SITE = { x: -60, z: -12 } as const;
export const CRATES_SITE = { x: 55, z: 38 } as const;

/** Where each friend waits. */
export const FRIEND_SITES = {
  marnie: { x: -55.5, z: -28 },
  hector: { x: 47, z: 33.5 },
  sylvie: { x: -54.5, z: 6 },
  gulliver: { x: 54.5, z: -19 },
  lottie: { x: 17, z: 34.2 },
  flora: { x: 33.5, z: 35 },
  winnie: { x: -26, z: 33.5 },
} as const;

/** Level ground: flat out to `inner` from its middle, and rolling again from `outer`. */
export interface LevelDisc {
  x: number;
  z: number;
  inner: number;
  outer: number;
}

const round = (site: { x: number; z: number }, inner: number): LevelDisc => ({ x: site.x, z: site.z, inner, outer: inner + 3 });

/** Level ground round everything that stands, and round every friend. The cottages on the hill stand on its level top. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  round(HOME_SITE, 6),
  round(SIGNPOST_SITE, 2.5),
  round(BALLOON_SITE, 5),
  ...[CLOCK_SITE, SHOP_SITE, MARKET_SITE, OFFICE_SITE, BOATYARD_SITE, CHART_ROOM_SITE, BURROW_SITE, CARGO_CRANE_SITE, NEST_SITE].map((site) => round(site, site.radius + 2.5)),
  round(COTTAGE_SITES[3], COTTAGE_RADIUS + 1.5),
  round(MUSIC_SITE, MUSIC_SITE.radius + 3),
  round(RING_SITE, 3.5),
  round(CRATES_SITE, 4),
  ...Object.values(FRIEND_SITES).map((site) => round(site, 4)),
];
