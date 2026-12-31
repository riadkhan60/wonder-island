/** The little ones who are still hiding call softly when Milo is near: when, how loud, and how the small note over the hiding place comes and goes. */
import type { GameState } from "@/game/state/gameStore";
import type { Point2 } from "@/game/world/types";

export const CALLS = {
  /** From so near on, in metres. */
  within: 15,
  /** So many seconds from one call to the next, and as long as this before the first. */
  every: 6,
  first: 1.2,
  /** How loud from the edge of the ring, and from right beside it. */
  far: 0.22,
  near: 0.55,
  /** How long the note is to be seen, how high it is over the ground, and how far it rises. */
  note: 2.2,
  over: 1.5,
  rise: 0.5,
} as const;

/** Who is calling: `next` is the time of the next call, or null while nobody is near. */
export interface SoftCalls {
  who: number;
  next: number | null;
  /** When the last call was. */
  at: number;
}

export const newCalls = (): SoftCalls => ({ who: -1, next: null, at: -Infinity });

/** How loud a call is from so far off. */
export const loudness = (away: number): number => CALLS.far + (CALLS.near - CALLS.far) * Math.max(0, 1 - away / CALLS.within);

/** Whether there is nothing else to look at or to hear, on the screen or over it: not a talk, a game, a tune, a page, a flight or a reward card. */
export function isQuiet({ phase, dialog, minigame, activity, tune, panel, flight, celebrations }: Pick<GameState, "phase" | "dialog" | "minigame" | "activity" | "tune" | "panel" | "flight" | "celebrations">): boolean {
  return phase === "playing" && !dialog && !minigame && !activity && !tune && !panel && !flight && celebrations.length === 0;
}

/**
 * Moves the calls on to `now`: only the nearest one of those who are still
 * hiding calls. True in the moment of a call. `hidden` says who still hides;
 * while Milo is busy (`free` false) nobody calls.
 */
export function moveCalls(calls: SoftCalls, now: number, milo: Readonly<Point2>, ones: readonly Readonly<Point2>[], hidden: (i: number) => boolean, free: boolean): boolean {
  let nearest = -1;
  let away: number = CALLS.within;
  if (free) {
    for (let i = 0; i < ones.length; i++) {
      const far = Math.hypot(ones[i].x - milo.x, ones[i].z - milo.z);
      if (far >= away || !hidden(i)) continue;
      nearest = i;
      away = far;
    }
  }
  if (nearest < 0) {
    calls.next = null;
    return false;
  }
  // Never sooner after the last call than usual, whoever it was and however often Milo comes and goes.
  calls.next ??= Math.max(now + CALLS.first, calls.at + CALLS.every);
  if (now < calls.next) return false;
  calls.who = nearest;
  calls.at = now;
  calls.next = now + CALLS.every;
  return true;
}

/** How big the note is so long after a call, from 0 to 1, and how far it has risen. */
export function noteSize(since: number): number {
  if (since < 0 || since >= CALLS.note) return 0;
  const t = since / CALLS.note;
  return Math.min(1, t * 6, (1 - t) * 4);
}
