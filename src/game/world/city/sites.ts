/**
 * Where things are in Cogwheel City: the race road, the canal, the streets,
 * and the spot of every building, friend and game. Numbers only; the ground
 * (`terrain.ts`) is shaped round them and `layout.ts` puts things on them.
 * North is -z. Everything a game is played at faces south, with room for the
 * camera in front of it.
 */
import type { RoundedCorner } from "../track";
import type { Point2 } from "../types";

/** Milo starts at the south end of the avenue, looking up it over the race road to Switch Square. */
export const SPAWN = { x: 0, z: 64, yaw: Math.PI } as const;

/**
 * The race road, corner by corner in the order it is driven: from the start
 * in front of the avenue east to Hangar Bend, up the east side and through
 * the Wiggle, round behind the tower in the north and in again past it, sharp
 * left at Robot Corner, then straight down the west side, where the canal
 * crosses it, and round Garden Corner to the start again.
 */
export const CIRCUIT = {
  halfWidth: 4.7,
  corners: [
    { x: 63, z: 45, radius: 17 },
    { x: 62, z: 6, radius: 26 },
    { x: 45, z: -18, radius: 19 },
    { x: 61, z: -46, radius: 18 },
    { x: 41, z: -71, radius: 19 },
    { x: 4, z: -77, radius: 30 },
    { x: -22, z: -62, radius: 22 },
    { x: -47, z: -68, radius: 14.5 },
    { x: -62, z: -38, radius: 18 },
    { x: -62, z: 45, radius: 25 },
  ] as readonly RoundedCorner[],
} as const;

/**
 * The canal: in from the west sea along one line to the water wheel. Its
 * water reaches `halfWidth` either side of its middle, its banks climb `bank`
 * further back, and Milo can stand on its bed.
 */
export const CANAL = { z: 4, end: -48.5, halfWidth: 2.6, bank: 2.6, bed: -0.5 } as const;

/** A street or a path: a line, and how far it is paved either side of it. */
export interface Street {
  points: readonly Point2[];
  half: number;
}

/** The avenue, with a moving pavement down each side of it. */
export const AVENUE = { x: 0, from: 61, to: 17, half: 5 } as const;

/** The streets: the avenue and its way on to the tower, the streets west and east of Switch Square, North Street, and the back streets behind the houses. */
export const PATHS: readonly Street[] = [
  { points: [{ x: AVENUE.x, z: AVENUE.from }, { x: AVENUE.x, z: AVENUE.to }], half: AVENUE.half },
  { points: [{ x: 0, z: -5 }, { x: 0, z: -32 }], half: 3 },
  { points: [{ x: -11, z: 5 }, { x: -40, z: 5 }], half: 3 },
  { points: [{ x: 11, z: 5 }, { x: 41, z: 5 }], half: 3 },
  { points: [{ x: -38, z: -27 }, { x: 36, z: -27 }], half: 2.6 },
  { points: [{ x: -52, z: 22 }, { x: -5, z: 22 }], half: 2 },
  { points: [{ x: 5, z: 20 }, { x: 54, z: 20 }], half: 2 },
];

/** Switch Square, in the middle of everything, with the city's big switch and Greta's board on its north side. */
export const SQUARE_SITE = { x: 0, z: 6, radius: 12 } as const;
/** Greta's board, upright, its face to the south: how wide and how high it is, and how high its bottom edge stands. */
export const SPARK_BOARD = { x: 0, z: -1.6, width: 6.4, height: 3.9, foot: 0.9 } as const;
export const SWITCH_SITE = { x: 5.4, z: -0.6, radius: 0.8 } as const;

/** The Gear Works, and Gordon's board of pegs on the front of it. */
export const GEAR_WORKS_SITE = { x: -36, z: -8, radius: 5.2 } as const;
export const GEAR_BOARD = { x: -36, z: -3.2, width: 8.4, height: 4.4, foot: 0.7 } as const;
/** The water wheel at the end of the canal, turning about a line that runs north and south. */
export const WHEEL_SITE = { x: -46.5, z: 4, y: 2.6, radius: 3.6, halfWidth: 1.3 } as const;
/** The upright sheet of air that the gears over the rooftops turn in. */
export const GEAR_TRAIN_Z = 13.5;

/** The Sorting House, and the belt that runs along the front of it, from the east to the gate and the two boxes. */
export const SORTING_SITE = { x: 32, z: -8, radius: 5.2 } as const;
export const SORT_BELT = { x: 32, z: -1.9, from: 37.4, gate: 30.2, height: 1.15 } as const;

/** The Robot Yard: square tiles, `cols` across from the west and `rows` down from the north. */
export const ROBOT_YARD = { x: -33, z: -45, tile: 1.8, cols: 7, rows: 6 } as const;
/** Ada's workshop, beside the yard. */
export const WORKSHOP_SITE = { x: -47.5, z: -37, radius: 3.4 } as const;

/** The Tower of Mirrors, with its balcony, and the court in front of it where the lantern's light is bounced. */
export const TOWER_SITE = { x: 0, z: -60.5, radius: 5.2, balcony: 8 } as const;
export const BEAM_COURT = { x: 0, z: -44, halfX: 10, halfZ: 7.4 } as const;

/** South of the race road: the Copper Pot, the signpost, the balloon, the Glass Garden, and Jett's hangar with its pit lane. */
export const HOME_SITE = { x: -11, z: 62.5, radius: 3 } as const;
export const SIGNPOST_SITE = { x: 6.4, z: 56.5 } as const;
export const BALLOON_SITE = { x: 14, z: 58.5 } as const;
export const GLASS_GARDEN_SITE = { x: -36, z: 63.5, radius: 8.5 } as const;
export const HANGAR_SITE = { x: 37, z: 64, radius: 6 } as const;
/** Where the racer waits to be got into, on the pit lane, facing the way the race goes. */
export const BAY = { x: 30, z: 53, yaw: Math.PI / 2 } as const;

/** The Letter House, where Milo gets into the letter tube. */
export const LETTER_HOUSE_SITE = { x: -13.5, z: 32, radius: 2.8 } as const;

/** The big gear that lies flat in the east park, turning slowly with whoever stands on it. */
export const PARK_GEAR_SITE = { x: 27, z: 30, radius: 4.6 } as const;
/** The coil to bounce on. */
export const COIL_SITE = { x: -34, z: 31 } as const;
/** The music corner: the singing cogs stand on an arc round this point. */
export const MUSIC_SITE = { x: 32, z: -47, radius: 4.5 } as const;

/** Where each friend waits. */
export const FRIEND_SITES = {
  kora: { x: -6.8, z: 56.5 },
  jett: { x: 24.5, z: 54.5 },
  greta: { x: 8.2, z: 2.6 },
  gordon: { x: -29.6, z: 0.4 },
  pascal: { x: 24.6, z: 0.4 },
  ada: { x: -23.4, z: -36.6 },
  iris: { x: 12.4, z: -34.6 },
} as const;

/** Ground that must be level: a middle, and how far round it. */
export interface LevelSite extends Point2 {
  radius: number;
}

const round = (site: Point2, radius: number): LevelSite => ({ x: site.x, z: site.z, radius });

/** Level ground round everything that stands, everything that is played, and every friend. */
export const LEVEL_SITES: readonly LevelSite[] = [
  round(SPAWN, 4),
  round(SQUARE_SITE, SQUARE_SITE.radius),
  round(GEAR_WORKS_SITE, 7),
  round(SORTING_SITE, 8),
  round(ROBOT_YARD, 8.6),
  round(WORKSHOP_SITE, 4.5),
  round(TOWER_SITE, 7),
  round(BEAM_COURT, 13),
  round(HOME_SITE, 5.5),
  round(SIGNPOST_SITE, 2.5),
  round(BALLOON_SITE, 5),
  round(GLASS_GARDEN_SITE, 10.5),
  round(HANGAR_SITE, 8),
  round(BAY, 5),
  round(LETTER_HOUSE_SITE, 5),
  round(PARK_GEAR_SITE, 7),
  round(COIL_SITE, 3.5),
  round(MUSIC_SITE, 8),
  ...Object.values(FRIEND_SITES).map((site) => round(site, 3)),
];
