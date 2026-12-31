/**
 * Hand-placed landmarks of Jungle Falls. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 */
import { looking } from "../looking";
import type { Hill, Point2, Spawn, Station } from "../types";

export const SPAWN: Spawn = { x: 0, z: 58, yaw: Math.PI };
/** And how: his first look is towards Lulu. */
export const LANDS = looking(SPAWN, 14);

/**
 * Falls Plateau: a high hill with a flat top in the north. Its sides are
 * gentle enough to walk up anywhere, except the south face, where the
 * waterfall leaps off the top: that one is steep, though Milo can still
 * scramble up it.
 */
export const PLATEAU = {
  x: 0,
  z: -46,
  /** Flat across the top, out to here. */
  topRadius: 12,
  height: 7,
  /** How far the slope runs from the rim to the foot, on the gentle sides... */
  run: 17,
  /** ...and on the steep south face, under the waterfall. */
  faceRun: 11.5,
} as const;

/** The little pool on top of the plateau that the waterfall pours out of. */
export const SKY_POOL = { x: 0, z: -38.5, radius: 2.6, depth: 0.5 } as const;

/**
 * The plunge pool the waterfall lands in: wide and shallow, with gentle banks
 * to wade in from, except on the side under the falls, where a path runs
 * along the foot of the cliff, behind the falling water.
 */
export const POOL = {
  x: 0,
  z: -10,
  radius: 7.5,
  bank: 4.5,
  /** The bank under the falls: steeper, so the path behind the water is wide enough. */
  fallsBank: 2.4,
  bedHeight: -0.55,
} as const;

export const RIVER = {
  /** Half width of the flat bed. */
  halfWidth: 1.8,
  /** Width of the gently sloping bank on each side. */
  bank: 5.2,
  /** Shallow on purpose: Milo wades, he never needs to swim. */
  bedHeight: -0.5,
} as const;

/** The river leaves the plunge pool and winds east across the island to the sea. */
export const RIVER_CONTROL_POINTS: readonly Point2[] = [
  { x: POOL.x, z: POOL.z },
  { x: 9, z: -7.5 },
  { x: 17, z: -3.5 },
  { x: 24, z: 1.5 },
  { x: 31, z: 7 },
  { x: 38, z: 12.5 },
  { x: 45, z: 18.5 },
  { x: 52, z: 24.5 },
  { x: 59, z: 30.5 },
  { x: 67, z: 36.5 },
  { x: 76, z: 42.5 },
  { x: 88, z: 50 },
  { x: 106, z: 61 },
];

/** Where the two rope bridges cross the river, as x positions along its course. */
export const BRIDGE_CROSSINGS = [
  { id: "fern-bridge", nearX: 19 },
  { id: "sasha-bridge", nearX: 45 },
] as const;

export const HILLS: readonly Hill[] = [
  { id: "lookout-hill", x: -33, z: 46, radius: 8.5, topRadius: 1.8, height: 2.6 },
  { id: "sunrise-hill", x: 38, z: 40, radius: 8.5, topRadius: 1.8, height: 2.6 },
];

/** Flat clearings where the hut on stilts, the animal friends and the singing logs are. */
export const STATIONS = {
  home: { id: "home", x: -1, z: 58, inner: 6, outer: 11, height: 1.6 },
  lulu: { id: "lulu", x: 17, z: 34, inner: 5, outer: 8.5, height: 1.5 },
  cleo: { id: "cleo", x: -52, z: 6, inner: 5.5, outer: 9.5, height: 1.6 },
  toby: { id: "toby", x: PLATEAU.x, z: -51, inner: 5, outer: 7.5, height: 1.6 + PLATEAU.height },
  fern: { id: "fern", x: 34, z: -20, inner: 5.5, outer: 9.5, height: 1.6 },
  sasha: { id: "sasha", x: 58, z: 8, inner: 5.5, outer: 9.5, height: 1.5 },
  chimes: { id: "chimes", x: -17, z: 40, inner: 6.5, outer: 10, height: 1.5 },
} as const satisfies Record<string, Station>;

export type StationId = keyof typeof STATIONS;

/**
 * Trails of trodden earth. They lead from the hut to every friend, over both
 * rope bridges, round the plunge pool, behind the waterfall, to the singing
 * logs and up both sides of the plateau, so a child who follows a trail
 * always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the hut to the shore of the plunge pool, where the waterfall is.
  [
    { x: 0, z: 58 },
    { x: 0, z: 48 },
    { x: 0.4, z: 40 },
    { x: 0.8, z: 32 },
    { x: 1, z: 24 },
    { x: 0.8, z: 16 },
    { x: 0.4, z: 8 },
    { x: 0, z: 3 },
  ],
  // Round the west side of the pool to the path behind the waterfall.
  [
    { x: 0, z: 3 },
    { x: -7, z: 1.5 },
    { x: -12, z: -3 },
    { x: -14, z: -9 },
    { x: -14, z: -15 },
    { x: -12.5, z: -20.5 },
  ],
  // Behind the waterfall, along the foot of the cliff.
  [
    { x: -12.5, z: -20.5 },
    { x: -6, z: -21.2 },
    { x: 0, z: -21.3 },
    { x: 6, z: -21.2 },
    { x: 12.5, z: -20.5 },
  ],
  // Up the west side of the plateau to Toby.
  [
    { x: -12.5, z: -20.5 },
    { x: -18, z: -25 },
    { x: -21, z: -32 },
    { x: -19.5, z: -40 },
    { x: -14, z: -46.5 },
    { x: -5.2, z: -50.6 },
  ],
  // Up the east side of the plateau to Toby.
  [
    { x: 12.5, z: -20.5 },
    { x: 18, z: -25 },
    { x: 21, z: -32 },
    { x: 19.5, z: -40 },
    { x: 14, z: -46.5 },
    { x: 5.2, z: -50.6 },
  ],
  // East from the pool, over the first rope bridge, to Fern. Its fourth and fifth points are the ends of the bridge.
  [
    { x: 0, z: 3 },
    { x: 6, z: 4 },
    { x: 11, z: 4.2 },
    { x: 14.9, z: 3.45 },
    { x: 22.75, z: -8.1 },
    { x: 26, z: -13 },
    { x: 29.2, z: -17 },
  ],
  // From the north end of the first rope bridge back to the path behind the waterfall.
  [
    { x: 22.75, z: -8.1 },
    { x: 18, z: -12 },
    { x: 15, z: -16.5 },
    { x: 12.5, z: -20.5 },
  ],
  // East from the main trail to Lulu.
  [
    { x: 0.6, z: 36 },
    { x: 6, z: 35.2 },
    { x: 12, z: 34.4 },
  ],
  // West from the hut, past the singing logs, to Cleo.
  [
    { x: 0, z: 48 },
    { x: -6, z: 46.5 },
    { x: -11, z: 44 },
    { x: -17, z: 46.6 },
    { x: -23.5, z: 44 },
    { x: -30, z: 37 },
    { x: -37, z: 29 },
    { x: -43, z: 21 },
    { x: -47.5, z: 13.5 },
    { x: -49.5, z: 10.5 },
  ],
  // From Cleo north-east to the pool: the short way back.
  [
    { x: -47.5, z: 2 },
    { x: -40, z: -2 },
    { x: -30, z: -4.5 },
    { x: -20, z: -6 },
    { x: -14, z: -7 },
  ],
  // From Lulu east, over the second rope bridge, to Sasha. Its fourth and fifth points are the ends of the bridge.
  [
    { x: 21.6, z: 33.2 },
    { x: 28, z: 31.5 },
    { x: 35, z: 28 },
    { x: 40.45, z: 23.8 },
    { x: 49.55, z: 13.2 },
    { x: 53.5, z: 10.5 },
  ],
  // From Fern east along the river to Sasha: the long way round.
  [
    { x: 38.5, z: -17 },
    { x: 45, z: -11 },
    { x: 51, z: -4 },
    { x: 55, z: 1.5 },
    { x: 56.5, z: 3.2 },
  ],
];
