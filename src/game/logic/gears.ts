/**
 * Gears that turn each other: how big one is, whether two of them touch, and
 * how the second stands when the first has turned so far. The great gears
 * over the roofs of Cogwheel City go by this, and the small ones on Gordon's
 * board, so that a tooth always lies in a gap.
 *
 * They are seen from the front: x to the right, y up, and an angle in radians
 * grows against the way a clock goes. At 0 a gear has a tooth pointing right.
 */
export interface GearAt {
  x: number;
  y: number;
  teeth: number;
}

/** The radius of a gear where it meets another: so much for each of its teeth. */
export const gearRadius = (teeth: number, per: number): number => teeth * per;

/** How far a tooth reaches beyond the circle where two gears meet, and how much deeper the gap beside it is, for the same measure of each tooth. */
export const GEAR_TOOTH = { tip: 1.6, gap: 2 } as const;

/** The room between two gears: nothing when they turn each other, and less than nothing when there is no room for both. */
export function gearGap(a: GearAt, b: GearAt, per: number): number {
  return Math.hypot(b.x - a.x, b.y - a.y) - gearRadius(a.teeth + b.teeth, per);
}

/** The angle a gear stands at when the one that turns it stands at `angle`: the other way round, tooth for tooth. */
export function drivenAngle(from: GearAt, to: GearAt, angle: number): number {
  const towards = Math.atan2(to.y - from.y, to.x - from.x);
  return towards + Math.PI - Math.PI / to.teeth + ((towards - angle) * from.teeth) / to.teeth;
}
