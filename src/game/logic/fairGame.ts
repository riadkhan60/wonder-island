/**
 * What the five games of Lantern Fair that are played standing still have in
 * common. They go turn by turn, as the games on Puffin Harbour's quay do, and
 * besides that the friend speaks up after every quiet while: what to do is told
 * again, and the button to press lights up. Nothing hurries the child, nothing
 * is lost, and a round always ends with everything done.
 */
import { newQuay, tickQuay, type QuayEvent, type QuayState } from "./quayGame";

export const FAIR = {
  /** What to do is told again after this many quiet seconds, and after as many more. */
  remindAfter: 11,
} as const;

export interface FairState extends QuayState {
  /** When what to do was last told again, in seconds played. */
  reminded: number;
}

export type FairEvent = QuayEvent | { type: "remind" };

export const newFair = (round: number, seed: number, now: number, need: number): FairState => ({ ...newQuay(round, seed, now, need), reminded: 0 });

/** Whether the button to press is lit: once help is, or while a quiet while lasts in which the child has been told again. */
export const beckons = (state: FairState): boolean => state.phase === "play" && (state.lit || state.reminded > state.since);

/**
 * Moves a game on to `now`, as `tickQuay` does. While `busy`, when something
 * is rolling or turning and the child can only watch, no quiet while goes by.
 */
export function tickFair<S extends FairState, E>(
  state: S,
  now: number,
  busy: boolean,
  ask: (state: S, first: boolean) => E,
  next: (state: S) => S,
): { state: S; events: (E | FairEvent)[] } {
  const step = tickQuay<S, E>(busy ? { ...state, since: state.played } : state, now, ask, next);
  const events: (E | FairEvent)[] = step.events;
  const s = step.state;
  if (busy || s.phase !== "play" || s.played - Math.max(s.since, s.reminded) < FAIR.remindAfter) return { state: s, events };
  events.push({ type: "remind" });
  return { state: { ...s, reminded: s.played }, events };
}
