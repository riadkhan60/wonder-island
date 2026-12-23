/**
 * What the castle's games of words have in common. They go turn by turn, by
 * the same clockwork as the games on Puffin Harbour's quay: a rest after each
 * turn for its cheer, help that lights up after two tries or a quiet while,
 * nothing hurried and nothing lost.
 *
 * Here the child is told again what there is to do as well, every twelve
 * seconds for as long as nothing comes of it.
 */
import { QUAY, newQuay, tickQuay, type QuayEvent, type QuayState } from "./quayGame";

/** After this many seconds in which nothing came of anything, and as often again, the child is told what there is to do. */
export const TOLD_AGAIN = 12;
/** Not so shortly before the help lights up, which says it anyway. */
const NOT_BEFORE_HELP = 6;

export interface CastleState extends QuayState {
  /** When something was last said: the order itself, a reminder or the help. */
  told: number;
}

/** The clockwork's own events: what to do is told again, and all of `QuayEvent`. */
export type CastleEvent = QuayEvent | { type: "remind" };

export const newCastle = (round: number, seed: number, now: number, need: number): CastleState => ({ ...newQuay(round, seed, now, need), told: 0 });

/**
 * Moves a game on to `now`. `ask` tells of the turn in front of the child
 * (`first` for the round's first), and `next` deals the turn after this one.
 */
export function tickCastle<S extends CastleState, E>(state: S, now: number, ask: (state: S, first: boolean) => E, next: (state: S) => S): { state: S; events: (E | CastleEvent)[] } {
  const { state: s, events } = tickQuay(state, now, ask, next);
  if (events.length > 0) return { state: { ...s, told: s.played }, events };
  if (s.phase !== "play" || s.played - Math.max(s.told, s.since) < TOLD_AGAIN) return { state: s, events };
  if (!s.lit && QUAY.litTime - (s.played - s.since) < NOT_BEFORE_HELP) return { state: s, events };
  return { state: { ...s, told: s.played }, events: [{ type: "remind" }] };
}
