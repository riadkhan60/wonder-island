/**
 * Distance checks for collecting stars and gems, meeting friends and stepping
 * on singing stones. Plain maths is cheaper than physics sensors and keeps
 * these rules easy to test.
 */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** Ids of uncollected stars within `radius` of the player's centre (3D distance), and of those that say so from so much further off. */
export function starsInReach<T extends Point3 & { id: string; wide?: number }>(
  player: Point3,
  stars: readonly T[],
  collected: readonly string[],
  radius: number,
): string[] {
  const reached: string[] = [];
  for (const star of stars) {
    const reach = radius + (star.wide ?? 0);
    const dx = star.x - player.x;
    const dy = star.y - player.y;
    const dz = star.z - player.z;
    if (dx * dx + dy * dy + dz * dz <= reach * reach && !collected.includes(star.id)) reached.push(star.id);
  }
  return reached;
}

/** Slower than this, in units a second, Milo is standing on a stone rather than passing over it: a quarter of walking pace. */
export const STANDING_SPEED = 0.9;

/**
 * Whether Milo has stopped (or all but stopped) on the ground: a stone under
 * him now is one he means to stand on, not one he is passing over.
 */
export function standingStill(player: { speed: number; grounded: boolean }): boolean {
  return player.grounded && player.speed < STANDING_SPEED;
}

/** How far above a singing stone Milo's feet may be for it to count as stood on: a small hop still does, a jump does not. */
const CHIME_LIFT = 0.35;
/** His feet sink a little way into a soft stone. */
const CHIME_SINK = 0.25;
/** On a toy that stands up out of the ground, his feet are on its top, give or take this much. */
const TOP_SINK = 0.1;

/**
 * The singing stone under Milo's feet, or null. A stone is a flat round thing
 * on the ground; where two would both do, the nearer one counts. A toy that
 * stands up out of the ground (a log, with a `top`) only counts while he is
 * up on top of it, on his feet: not beside it on the grass, nor jumping past.
 */
export function chimeUnder<T extends { x: number; y: number; z: number; radius: number; top?: number }>(
  feet: Point3 & { grounded?: boolean },
  chimes: readonly T[],
): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const chime of chimes) {
    const top = chime.top ?? 0;
    const lift = feet.y - chime.y - top;
    if (top > 0 && (feet.grounded === false || lift < -TOP_SINK)) continue;
    if (lift > CHIME_LIFT || lift < -CHIME_SINK) continue;
    const distance = Math.hypot(chime.x - feet.x, chime.z - feet.z);
    if (distance <= chime.radius && distance < bestDistance) {
      best = chime;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * The closest thing within `radius` on the ground plane, and no further than
 * that above or below; or null. So Milo is not beside a friend he is only
 * flying over.
 */
export function nearestWithin<T extends Point3>(player: Point3, things: readonly T[], radius: number): T | null {
  let best: T | null = null;
  let bestDistance = radius;
  for (const thing of things) {
    if (Math.abs(thing.y - player.y) > radius) continue;
    const d = Math.hypot(thing.x - player.x, thing.z - player.z);
    if (d <= bestDistance) {
      best = thing;
      bestDistance = d;
    }
  }
  return best;
}
