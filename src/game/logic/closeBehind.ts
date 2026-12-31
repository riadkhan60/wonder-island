/**
 * The first round of a race a child is winning: the quickest of those behind
 * keeps close, comes up beside now and then and drops back again, and leaves
 * the last stretch to the child. So it feels like a race, and whoever is in
 * front stays there.
 */
import { smoothstep } from "@/game/core/math";

/** How near and how far behind it goes, in metres, how long from one coming up to the next, in seconds, and how far before the line it stays back. */
export const CLOSE = { near: 2, far: 10, every: 16, line: 100, stays: 6, firm: 0.5, keeps: 4 } as const;

/** Which of those behind is the quickest just now: its place in the list, or -1 if nobody is. */
export function closest(own: number, others: readonly number[]): number {
  let best = -1;
  others.forEach((far, i) => {
    if (far < own && (best < 0 || far > others[best])) best = i;
  });
  return best;
}

/** How far behind it would like to be at a moment, so many metres before the line. */
export function wantBehind(clock: number, left: number): number {
  const comes = (CLOSE.near + CLOSE.far) / 2 + ((CLOSE.far - CLOSE.near) / 2) * Math.cos((clock * Math.PI * 2) / CLOSE.every);
  return Math.max(comes, CLOSE.stays * (1 - smoothstep(CLOSE.line * 0.6, CLOSE.line, left)));
}

/**
 * The speed it goes at: enough to come up to where it would like to be, and
 * not past him while he gets along. Once he goes so slowly that nobody would
 * wait behind him, it goes at its own pace again, as in any other round.
 */
export function closePace(pace: number, behind: number, want: number, his: number, most: number): number {
  if (his <= CLOSE.keeps) return pace;
  return Math.min(Math.max(pace, most), Math.max(0, his + (behind - want) * CLOSE.firm));
}
