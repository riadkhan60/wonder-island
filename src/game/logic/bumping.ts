/**
 * What answers when Milo bumps into it: nearly everything on an island that
 * looks like a toy, and every tree. At the first touch it swells a little and
 * makes one soft sound; then it is quiet until he has stepped away and comes
 * back. Nothing is counted, and nothing comes of it.
 */
import { PLAYER } from "@/game/config/player";
import type { Point3 } from "@/game/world/types";

export const BUMP = {
  /** From how near it counts as touched, over and above his own size and that of the thing, and how far he has to step away, in metres. */
  near: 0.25,
  away: 0.8,
  /** He is on it or beside it, and not over or under it, with his feet at most so far above its top or below its foot. */
  over: 0.4,
  under: 1,
  /** Two answers are at least so many seconds apart. */
  apart: 0.34,
  /** How long it takes to swell and be itself again, in seconds, and by how much it grows, but never by more than so many metres. */
  seconds: 0.4,
  grows: 0.06,
  most: 0.22,
} as const;

/** Something that answers: where it stands, how far it reaches from its middle, and how high. */
export interface Bumpable extends Point3 {
  radius: number;
  tall: number;
}

export interface Bumping {
  /** What he is at already and has had an answer from. */
  readonly at: Set<number>;
  /** When something answered last. */
  last: number;
  /** Nobody has looked yet: where he starts, nothing answers. */
  fresh: boolean;
}

export const newBumping = (): Bumping => ({ at: new Set(), last: -Infinity, fresh: true });

/** Which of the things answers now, or -1, with Milo's feet at (x, feet, z). Changes `state`. */
export function answerTo(state: Bumping, things: readonly Bumpable[], x: number, feet: number, z: number, now: number): number {
  let answer = -1;
  for (let i = 0; i < things.length; i++) {
    const thing = things[i];
    const dx = thing.x - x;
    const dz = thing.z - z;
    const near = thing.radius + PLAYER.radius + BUMP.near;
    const away = near + BUMP.away - BUMP.near;
    const apart = dx * dx + dz * dz;
    if (apart > away * away) {
      state.at.delete(i);
      continue;
    }
    if (answer >= 0 || apart > near * near || state.at.has(i)) continue;
    const high = feet - thing.y;
    if (high > thing.tall + BUMP.over || high < -BUMP.under) continue;
    if (state.fresh) state.at.add(i);
    else if (now - state.last >= BUMP.apart) {
      state.at.add(i);
      state.last = now;
      answer = i;
    }
  }
  state.fresh = false;
  return answer;
}

/** How much of its swelling a thing has, `since` seconds after it was touched: up to 1 and back to nothing. */
export function swell(since: number, seconds: number = BUMP.seconds): number {
  if (since <= 0 || since >= seconds) return 0;
  return Math.sin((Math.PI * since) / seconds);
}
