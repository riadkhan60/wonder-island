/**
 * Friends notice Milo from further off than they can talk with him. One who
 * still wants something waves and calls as he comes nearer, once in a while,
 * and never while something else is being said; and whoever he bumps into
 * finds it funny.
 */
import type { Point3 } from "@/game/world/types";

export const CALLS = {
  /** They call to him within so many metres, but not when he is nearly there: then the talk itself comes next. */
  far: 14,
  near: 5.5,
  /** Nor from the bottom of a cliff to its top. */
  high: 5,
  /** He has to come nearer at so many metres a second. */
  coming: 0.8,
  /** So many seconds until the same friend calls again, and until anybody does. */
  again: 45,
  pause: 10,
} as const;

export interface Caller extends Point3 {
  id: string;
  /** There is something to do with them still. */
  asking: boolean;
}

export interface Calls {
  /** When each last called, and when anybody did. */
  at: Map<string, number>;
  last: number;
  /** Where Milo was a moment ago. */
  x: number;
  z: number;
}

export function newCalls(): Calls {
  return { at: new Map(), last: -Infinity, x: NaN, z: NaN };
}

/** Who calls now, if anybody. `quiet` is true while nothing is being said, and no card is up. */
export function whoCalls<T extends Caller>(calls: Calls, friends: readonly T[], milo: Point3, now: number, dt: number, quiet: boolean): T["id"] | null {
  const { x, z } = calls;
  calls.x = milo.x;
  calls.z = milo.z;
  if (Number.isNaN(x) || dt <= 0 || !quiet || now - calls.last < CALLS.pause) return null;
  let who: T["id"] | null = null;
  let nearest: number = CALLS.far;
  for (const friend of friends) {
    if (!friend.asking || Math.abs(friend.y - milo.y) > CALLS.high) continue;
    const far = Math.hypot(friend.x - milo.x, friend.z - milo.z);
    if (far > nearest || far < CALLS.near) continue;
    if ((Math.hypot(friend.x - x, friend.z - z) - far) / dt < CALLS.coming) continue;
    if (now - (calls.at.get(friend.id) ?? -Infinity) < CALLS.again) continue;
    who = friend.id;
    nearest = far;
  }
  if (who === null) return null;
  calls.at.set(who, now);
  calls.last = now;
  return who;
}

export const BUMP = {
  /** This near to the nearest he can come is a touch, in metres. */
  touches: 0.08,
  /** He came at them at more than so many metres a second. */
  speed: 1,
  /** So many seconds until they giggle again. */
  again: 4,
} as const;

export interface Bump {
  at: number;
  /** How far off he was a moment ago, and whether he has been touching them since. */
  far: number;
  touching: boolean;
}

export function newBump(): Bump {
  return { at: -Infinity, far: Infinity, touching: false };
}

/** Whether Milo has just bumped into a friend: `far` is how far off he is, and `touch` how near he can come at all. */
export function bumpedInto(bump: Bump, far: number, touch: number, now: number, dt: number): boolean {
  const speed = dt > 0 && Number.isFinite(bump.far) ? (bump.far - far) / dt : 0;
  const touching = far <= touch + BUMP.touches;
  const first = touching && !bump.touching;
  const hard = speed > BUMP.speed;
  bump.touching = touching && (bump.touching || hard);
  bump.far = far;
  if (!first || !hard || now - bump.at < BUMP.again) return false;
  bump.at = now;
  return true;
}
