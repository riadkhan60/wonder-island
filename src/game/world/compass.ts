/**
 * The compass, as every island uses it: north is the way z falls and east the
 * way x rises, so a map of an island with north at the top has its x across
 * and its z down.
 */

/** The eight points of the compass, clockwise from north. */
export const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;
export type CompassPoint = (typeof COMPASS)[number];

/** The four main points, clockwise from north. */
export const MAIN_POINTS: readonly CompassPoint[] = COMPASS.filter((_, i) => i % 2 === 0);

/** The point of the compass a way leads to, so far east and so far south. */
export function wayOf(east: number, south: number): CompassPoint {
  const eighths = Math.round(Math.atan2(east, -south) / (Math.PI / 4));
  return COMPASS[(eighths + COMPASS.length) % COMPASS.length];
}

/** The point faced after so many quarter turns from another, clockwise or anticlockwise. */
export function turned(from: CompassPoint, quarters: number, clockwise: boolean): CompassPoint {
  const steps = COMPASS.indexOf(from) + (clockwise ? 2 : -2) * quarters;
  return COMPASS[((steps % COMPASS.length) + COMPASS.length) % COMPASS.length];
}
