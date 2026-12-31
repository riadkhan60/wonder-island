/**
 * Where things are in Cogwheel City: the race road, the canal, the streets,
 * and the spot of every building, friend and game. Numbers only; the ground
 * (`terrain.ts`) is shaped round them and `layout.ts` puts things on them.
 * North is -z. Everything a game is played at faces south, with room for the
 * camera in front of it.
 */
import { looking } from "../looking";
import type { RoundedCorner } from "../track";
import type { Point2 } from "../types";

/** Milo starts at the south end of the avenue, looking up it over the race road to Switch Square. */
export const SPAWN = { x: 0, z: 64, yaw: Math.PI } as const;
/** And how: his first look is towards Kora. */
export const LANDS = looking(SPAWN, -12);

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

/** The two moving pavements, as far to either side of the avenue's middle: up it on the east side and down it on the west. */
export const PAVEMENT = { x: 3.6, halfWidth: 1.2, from: 39, to: 18.4, speed: 2.4 } as const;

/** The streets: the avenue and its way on to the tower, the streets west and east of Switch Square, North Street, and the back streets behind the houses. */
export const PATHS: readonly Street[] = [
  { points: [{ x: AVENUE.x, z: AVENUE.from }, { x: AVENUE.x, z: AVENUE.to }], half: AVENUE.half },
  { points: [{ x: 0, z: -5 }, { x: 0, z: -32 }], half: 3 },
  { points: [{ x: -11, z: 5 }, { x: -40, z: 5 }], half: 3 },
  { points: [{ x: 11, z: 5 }, { x: 41, z: 5 }], half: 3 },
  { points: [{ x: -38, z: -27 }, { x: 36, z: -27 }], half: 2.6 },
  { points: [{ x: -52, z: 22 }, { x: -5, z: 22 }], half: 2 },
  { points: [{ x: 5, z: 22 }, { x: 54, z: 22 }], half: 2 },
];

/** Switch Square, in the middle of everything, with Greta's board and the city's big switch on its north side. */
export const SQUARE_SITE = { x: 0, z: 6, radius: 12 } as const;
/** Greta's board, upright, its face to the south: how wide and how high it is, and how high its bottom edge stands. */
export const SPARK_BOARD = { x: 0, z: -1.6, width: 6.4, height: 3.9, foot: 0.9 } as const;
/** The leaf that the board has at its right, with the big switch on it: its middle, and how wide it is between its posts. */
export const SWITCH_SITE = { x: 4.08, z: -1.6, width: 1.2 } as const;

/** The Gear Works, and Gordon's board of pegs on the front of it. */
export const GEAR_WORKS_SITE = { x: -36, z: -8, radius: 5.2 } as const;
/** Its walls: how far to either side of its middle they stand, and how far behind it and before it. */
export const GEAR_WORKS_WALLS = { half: 4.4, back: -3.6, front: 4.5 } as const;
export const GEAR_BOARD = { x: -36, z: -3.2, width: 8.4, height: 4.4, foot: 0.7 } as const;
/** The water wheel at the end of the canal, turning about a line that runs north and south, high enough to walk under. */
export const WHEEL_SITE = { x: -48.5, z: 4, y: 3.65, radius: 4, halfWidth: 1.3 } as const;
/** The wheelhouse, which the wheel's shaft runs through to the first of the gears, and the flower box in front of that gear. */
export const WHEELHOUSE_SITE = { x: -48.5, z: 13.9, radius: 2.3 } as const;
export const FLOWER_BOX_SITE = { x: -48.5, z: 17.1, radius: 1.4 } as const;
/** The upright sheet of air that the gears over the rooftops turn in, and the middle of the row of houses under them: far enough back from the street of the works that the camera stands before the houses, not in them. */
export const GEAR_TRAIN_Z = 16.2;
/** The copper drum the last of the gears turns, which turns the moving pavement. */
export const ENGINE_SITE = { x: -7.7, z: 17.3, radius: 1.2 } as const;

/** The Sorting House, and the belt that runs along the front of it, from the east to the gate and the two boxes. */
export const SORTING_SITE = { x: 32, z: -8, radius: 5.2 } as const;
export const SORTING_WALLS = { half: 4.5, back: -3.4, front: 3.6 } as const;
export const SORT_BELT = { z: -1.6, from: 37.4, gate: 32.6, height: 0.6 } as const;
/** The two boxes behind the end of the belt: how far to either side of the gate their middles are, how wide they are to either side of that, and how far behind the belt's own middle they begin and end. The sign with the rule on it stands behind the left one, and the lever before it. */
export const SORT_BOXES = { out: 1.32, half: 0.88, front: 0.6, end: 2.28 } as const;

/** The Robot Yard: square tiles, `cols` across from the west and `rows` down from the north. */
export const ROBOT_YARD = { x: -33, z: -45, tile: 1.8, cols: 7, rows: 6 } as const;
/** The middle of a tile of the yard: how far east its column is, and how far south its row. */
export const yardX = (col: number): number => ROBOT_YARD.x + (col - (ROBOT_YARD.cols - 1) / 2) * ROBOT_YARD.tile;
export const yardZ = (row: number): number => ROBOT_YARD.z + (row - (ROBOT_YARD.rows - 1) / 2) * ROBOT_YARD.tile;
/** The tiles on which Tock and Tick stand on their mats while nobody plays, from the first one at the back on the left, and those of the two crates that are there then. */
export const ROBOT_REST = { tock: { col: 2, row: 2 }, tick: { col: 4, row: 2 }, crates: [{ col: 0, row: 0 }, { col: 6, row: 0 }] } as const;
/** Ada's workshop, beside the yard. */
export const WORKSHOP_SITE = { x: -47.5, z: -37, radius: 3.4 } as const;

/** The Tower of Mirrors: a wide drum with a balcony all round its top, `balcony` up, a narrower crown standing on the middle of that, and the court in front of it where the lantern's light is bounced. */
export const TOWER_SITE = { x: 0, z: -60.5, radius: 5.2, balcony: 8, crown: 2.4 } as const;
export const BEAM_COURT = { x: 0, z: -44, halfX: 10, halfZ: 7.4 } as const;
/**
 * What stands in that court while nobody plays, measured from its middle as
 * the rules of the game have it: down the west side of it the lantern, whose
 * light goes north through a clear glass to a mirror, and from both of them
 * east to a flower; and two hedges across from them. The way to the tower
 * between them is free.
 */
export const COURT_REST = {
  lantern: { x: -8.4, z: 6.3, angle: -Math.PI / 2 },
  mirrors: [
    { x: -8.4, z: -5.6, glass: false, angle: Math.PI / 4 },
    { x: -8.4, z: 0.2, glass: true, angle: Math.PI / 4 },
  ],
  flowers: [
    { x: -3.4, z: -5.6 },
    { x: -3.4, z: 0.2 },
  ],
  hedges: [
    { x: 7.4, z: -5.2, radius: 1.6 },
    { x: 8.3, z: 5.6, radius: 1.2 },
  ],
} as const;

/** South of the race road: the Copper Pot, the signpost, the balloon, the Glass Garden, and Jett's hangar with its pit lane. */
export const HOME_SITE = { x: -8.5, z: 62.4, radius: 3 } as const;
export const SIGNPOST_SITE = { x: 5.8, z: 57.6 } as const;
export const BALLOON_SITE = { x: 12.6, z: 58.8 } as const;
/** The pot's saucer, which lies beside it, with a cushion in it for each of the joeys. */
export const SAUCER_SITE = { x: -14.6, z: 57.4, radius: 2 } as const;
export const GLASS_GARDEN_SITE = { x: -36, z: 63.5, radius: 8.5 } as const;
export const HANGAR_SITE = { x: 37, z: 64, radius: 6 } as const;
/** Where the racer waits to be got into, on the pit lane, facing the way the race goes. */
export const BAY = { x: 30, z: 53, yaw: Math.PI / 2 } as const;

/**
 * Where the four helper robots work, by what each of them does: by Switch
 * Square, at a tub of the Glass Garden, by the Letter House, and by the road
 * where the race begins.
 */
export const HELPER_SITES = {
  sweep: { x: -12.6, z: 1.1 },
  water: { x: GLASS_GARDEN_SITE.x + 4.6, z: GLASS_GARDEN_SITE.z - 0.98 },
  post: { x: -9.4, z: 36.4 },
  flag: { x: 10.4, z: 52.9 },
} as const;

/** The Letter House, where Milo gets into the letter tube. */
export const LETTER_HOUSE_SITE = { x: -13.5, z: 32, radius: 2.8 } as const;
/** The tall posts that carry the tube across the city. */
export const TUBE_POSTS: readonly Point2[] = [
  { x: 9.8, z: 11.6 },
  { x: 11.6, z: -4.8 },
  { x: 18.6, z: -22.6 },
  { x: 20.6, z: -38 },
  { x: 15.6, z: -56 },
];

/** The big gear that lies flat in the east park, turning slowly with whoever stands on it: once in about eighteen seconds. */
export const PARK_GEAR_SITE = { x: 27, z: 30, radius: 4.6, spin: 0.35 } as const;
/** The little round house at its edge with the wheel in the wind on top, which turns it. */
export const WIND_ENGINE_SITE = { x: 31.5, z: 34.5, radius: 1.35 } as const;
/** The coil to bounce on. */
export const COIL_SITE = { x: -27.5, z: 32.5 } as const;
/** The green hill in the corner of the race road, to look out over the rooftops from. */
export const HILL = { x: -41.5, z: 31.4, radius: 6.9, height: 2.9 } as const;
/** The music corner: the singing cogs stand on an arc round this point. */
export const MUSIC_SITE = { x: 32, z: -47, radius: 4.5 } as const;

/** How far a little house reaches either side of its middle: every one is square. */
export const HOUSE_HALF = 2.2;
/** A little house: where it is, how high its walls are, and whether its roof is flat, to walk on, or stands up in a point. */
export interface HouseSite extends Point2 {
  height: number;
  roof: "flat" | "point";
}

const house = (x: number, z: number, height: number, roof: HouseSite["roof"]): HouseSite => ({ x, z, height, roof });

/** The row of houses under the gears, whose roofs hold them up. */
export const GEAR_HOUSE_SITES: readonly HouseSite[] = [-39, -30.5, -22, -13.8].map((x) => house(x, GEAR_TRAIN_Z, 4.4, "flat"));
/** The three houses with a walk across their roofs, in the order a child comes to them. */
export const ROOF_HOUSE_SITES: readonly HouseSite[] = [house(13, -15, 4.4, "flat"), house(22, -16.5, 4.4, "flat"), house(31, -18.6, 4.4, "flat")];
/** All the other houses. */
export const OTHER_HOUSE_SITES: readonly HouseSite[] = [
  house(-13, -15, 4.2, "point"),
  house(-22, -16.4, 3.6, "point"),
  house(-48, -22, 4, "point"),
  house(14.5, 16.4, 3.8, "point"),
  house(24, 16.4, 4.4, "point"),
  house(33.5, 16.4, 3.6, "point"),
  house(12.5, 32, 4, "point"),
  house(44, 33, 4.2, "point"),
];
/** The four wooden reels of copper wire that are the way up to the roofs, the lowest first: winding stairs, with the lowest in front for a child who comes up the avenue. */
export const REEL_SITES = [
  { x: 7.4, z: -13.9, height: 0.9 },
  { x: 6.5, z: -15.85, height: 1.8 },
  { x: 8.3, z: -17, height: 2.7 },
  { x: 9.68, z: -15.35, height: 3.6 },
] as const;

/** Where the little bridge over the canal is, by the wheel. */
export const FOOTBRIDGE_X = -54.6;
/** The street lamps: at the four corners where the avenue crosses the race road, holding up the start banner between them, and along the streets. */
export const LAMP_SITES: readonly Point2[] = [
  { x: -6.4, z: 51.4 },
  { x: 6.4, z: 51.4 },
  { x: -6.4, z: 38.6 },
  { x: 6.4, z: 38.6 },
  { x: -6.4, z: 27.5 },
  { x: 6.4, z: 27.5 },
  { x: -18, z: 1 },
  { x: 18, z: 1 },
  { x: -4.4, z: -12 },
  { x: -12, z: -23.4 },
  { x: 27, z: -23.4 },
  { x: -36, z: 25.2 },
  { x: 38, z: 25.2 },
];

/** The ground a game is played on and the camera looks across: an upright box of it, where nothing may stand. */
export interface GameRoom extends Point2 {
  what: string;
  halfX: number;
  halfZ: number;
}

/** A room for each of the games that are not a race. Each is as wide as its board and reaches as far south as its camera stands. */
export const GAME_ROOMS: readonly GameRoom[] = [
  { what: "Bright Sparks", x: 0, z: 5.6, halfX: 6.6, halfZ: 6 },
  { what: "Gear Train", x: GEAR_BOARD.x, z: 4, halfX: 6, halfZ: 6 },
  { what: "the Sorting Machine", x: 31.4, z: 4, halfX: 7, halfZ: 5.6 },
  { what: "Robot Orders", x: ROBOT_YARD.x, z: -38.6, halfX: 7.4, halfZ: 12.6 },
  { what: "Bounce the Beam", x: BEAM_COURT.x, z: -38.6, halfX: 11, halfZ: 13 },
];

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
  round(WIND_ENGINE_SITE, 2.5),
  round(COIL_SITE, 3.5),
  round(SAUCER_SITE, 3.4),
  round(MUSIC_SITE, 8),
  ...Object.values(FRIEND_SITES).map((site) => round(site, 3)),
  ...Object.values(HELPER_SITES).map((site) => round(site, 1.5)),
];
