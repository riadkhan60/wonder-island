/**
 * The great gears over the rooftops: the water wheel turns the first, each
 * turns the next, and the last one turns the copper drum that moves the
 * pavement. They turn in one upright sheet of air that runs from west to
 * east, and a tooth always lies in a gap (`logic/gears.ts`).
 */
import { drivenAngle, gearRadius, type GearAt } from "@/game/logic/gears";
import { WHEEL_SITE } from "./sites";

/** How much of a great gear's radius goes to each of its teeth. */
export const GREAT_TOOTH = 0.15;
/** How fast the water wheel turns, in radians a second: once in about ten seconds. */
export const WHEEL_SPIN = -0.6;

/** One of them: `x` as on the map, `y` the height of its middle, and how it stands at first and turns, seen from the south. */
export interface GreatGear extends GearAt {
  radius: number;
  angle: number;
  /** Radians a second. */
  spin: number;
}

/** The first is on the water wheel's shaft. */
const PLACES: readonly GearAt[] = [
  { x: WHEEL_SITE.x, y: WHEEL_SITE.y, teeth: 8 },
  { x: -46.6, y: 7.73, teeth: 22 },
  { x: -41.29, y: 8.7, teeth: 14 },
  { x: -35.1, y: 11, teeth: 30 },
  { x: -28.53, y: 8.9, teeth: 16 },
  { x: -22.67, y: 10.2, teeth: 24 },
  { x: -17.65, y: 8.2, teeth: 12 },
  { x: -12.1, y: 10.5, teeth: 28 },
];

export const GREAT_GEARS: readonly GreatGear[] = PLACES.reduce<GreatGear[]>((gears, place, i) => {
  const from = gears[i - 1];
  const [angle, spin] = from ? [drivenAngle(from, place, from.angle), (-from.spin * from.teeth) / place.teeth] : [0, WHEEL_SPIN];
  return [...gears, { ...place, radius: gearRadius(place.teeth, GREAT_TOOTH), angle, spin }];
}, []);

/** How a great gear stands after so many seconds. */
export const greatGearAngle = (gear: GreatGear, seconds: number): number => gear.angle + gear.spin * seconds;
