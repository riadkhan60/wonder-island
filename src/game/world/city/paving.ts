/**
 * Where the ground of Cogwheel City is paved: the streets, and the yards and
 * courts in front of what is worked and played there. The honeycomb is laid
 * wherever this says so, and the ground under it is painted to match.
 */
import { BEAM_COURT, GEAR_BOARD, GLASS_GARDEN_SITE, HANGAR_SITE, HOME_SITE, LETTER_HOUSE_SITE, MUSIC_SITE, PARK_GEAR_SITE, ROBOT_YARD, SORT_BELT, SORTING_SITE, SQUARE_SITE, TOWER_SITE, WORKSHOP_SITE } from "./sites";
import { pathDistance } from "./terrain";

/** A paved patch: a round one, or an upright box of ground. */
export type Yard = { x: number; z: number; radius: number } | { west: number; east: number; north: number; south: number };

const box = (west: number, east: number, north: number, south: number): Yard => ({ west, east, north, south });

/** How wide the border round the robots' tiles and round the light's court is. */
export const BORDER = 0.5;

/** The robots' tiles and the light's court, each with its border: they are laid in stones of their own. */
export const COURTS = {
  robots: { x: ROBOT_YARD.x, z: ROBOT_YARD.z, halfX: (ROBOT_YARD.cols * ROBOT_YARD.tile) / 2 + BORDER, halfZ: (ROBOT_YARD.rows * ROBOT_YARD.tile) / 2 + BORDER },
  light: { x: BEAM_COURT.x, z: BEAM_COURT.z, halfX: BEAM_COURT.halfX + BORDER, halfZ: BEAM_COURT.halfZ + BORDER },
} as const;

/** The yards that are laid in honeycomb like the streets. */
export const YARDS: readonly Yard[] = [
  // In front of Gordon's board, and before the Sorting House, down to the street.
  box(GEAR_BOARD.x - 6.2, GEAR_BOARD.x + 6.2, GEAR_BOARD.z - 0.4, 3),
  box(SORT_BELT.gate - 8.4, SORT_BELT.from + 1.6, SORTING_SITE.z + 3.7, 3),
  // From North Street up to the robots' yard and round it, and on to the workshop's doors.
  box(ROBOT_YARD.x - 2.4, ROBOT_YARD.x + 2.4, COURTS.robots.z + COURTS.robots.halfZ - 0.4, -28),
  box(COURTS.robots.x - COURTS.robots.halfX - 1.4, COURTS.robots.x + COURTS.robots.halfX + 1.4, COURTS.robots.z - COURTS.robots.halfZ - 1.4, COURTS.robots.z + COURTS.robots.halfZ + 1.4),
  box(WORKSHOP_SITE.x + 2.4, COURTS.robots.x - COURTS.robots.halfX, WORKSHOP_SITE.z - 1.8, WORKSHOP_SITE.z + 1.8),
  // From the end of the way north to the light's court, round the court, and on to the tower's door.
  box(-3, 3, COURTS.light.z + COURTS.light.halfZ - 0.4, -31),
  box(COURTS.light.x - COURTS.light.halfX - 1.4, COURTS.light.x + COURTS.light.halfX + 1.4, COURTS.light.z - COURTS.light.halfZ - 1.4, COURTS.light.z + COURTS.light.halfZ + 1.4),
  box(-2, 2, TOWER_SITE.z + TOWER_SITE.radius, COURTS.light.z - COURTS.light.halfZ),
  { x: TOWER_SITE.x, z: TOWER_SITE.z, radius: TOWER_SITE.radius + 1.6 },
  // The singing cogs, and the way to them from North Street.
  { x: MUSIC_SITE.x, z: MUSIC_SITE.z, radius: MUSIC_SITE.radius + 1.6 },
  box(MUSIC_SITE.x - 1.5, MUSIC_SITE.x + 1.5, MUSIC_SITE.z + 5, -28),
  // The big flat gear in the park, and the way to it from the street.
  { x: PARK_GEAR_SITE.x, z: PARK_GEAR_SITE.z, radius: PARK_GEAR_SITE.radius + 1.2 },
  box(PARK_GEAR_SITE.x - 1.4, PARK_GEAR_SITE.x + 1.4, 21, PARK_GEAR_SITE.z - PARK_GEAR_SITE.radius),
  // To the front of the Letter House, where the tube is got into.
  box(LETTER_HOUSE_SITE.x + 2, -4.4, LETTER_HOUSE_SITE.z - 1.9, LETTER_HOUSE_SITE.z + 1.9),
  // To the round door of the Copper Pot.
  box(HOME_SITE.x + 1, -4.4, HOME_SITE.z - 4.4, HOME_SITE.z - 0.8),
  // Under the glass, and in front of the hangar's door.
  { x: GLASS_GARDEN_SITE.x, z: GLASS_GARDEN_SITE.z, radius: GLASS_GARDEN_SITE.radius - 0.2 },
  box(HANGAR_SITE.x - 5.4, HANGAR_SITE.x + 5.4, 57, HANGAR_SITE.z - 3),
];

const toBox = (x: number, z: number, west: number, east: number, north: number, south: number) => {
  const [dx, dz] = [Math.max(west - x, x - east), Math.max(north - z, z - south)];
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

/** How far a point is from the edge of a yard: less than nothing inside it. */
export function yardDistance(yard: Yard, x: number, z: number): number {
  return "radius" in yard ? Math.hypot(x - yard.x, z - yard.z) - yard.radius : toBox(x, z, yard.west, yard.east, yard.north, yard.south);
}

/** How far a point is from either of the courts: less than nothing on one. */
export function courtDistance(x: number, z: number): number {
  return Math.min(...Object.values(COURTS).map((c) => toBox(x, z, c.x - c.halfX, c.x + c.halfX, c.z - c.halfZ, c.z + c.halfZ)));
}

/** How far a point is from anything paved: less than nothing on it. (The courts have yards all round and under them.) */
export function pavedDistance(x: number, z: number): number {
  let best = Math.min(pathDistance(x, z), Math.hypot(x - SQUARE_SITE.x, z - SQUARE_SITE.z) - SQUARE_SITE.radius);
  for (const yard of YARDS) best = Math.min(best, yardDistance(yard, x, z));
  return best;
}
