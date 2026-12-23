/**
 * What the castle's games of words have in common. They go turn by turn, by
 * the same clockwork as the games on Puffin Harbour's quay: a rest after each
 * turn for its cheer, help that lights up after two tries or a quiet while,
 * nothing hurried and nothing lost.
 *
 * Here the child is told again what there is to do as well, every twelve
 * seconds for as long as nothing comes of it.
 */
import { randInt, shuffle, type Rng } from "@/game/core/rng";
import { QUAY, newQuay, stirred, tickQuay, turnDone, type QuayEvent, type QuayState } from "./quayGame";

/** After this many seconds in which nothing came of anything, and as often again, the child is told what there is to do. */
export const TOLD_AGAIN = 12;
/** Not so shortly before the help lights up, which says it anyway. */
const NOT_BEFORE_HELP = 6;
/** A turn's cheer lasts at least this long, however soon the child wants to go on. */
const CHEER_LEAST = 1;
/** Young fingers press twice: for this long after a press has done something, one more on the same button is still part of it. */
const STILL_DOWN = 0.4;

export interface CastleState extends QuayState {
  /** When something was last said: the order itself, a reminder or the help. */
  told: number;
  /** When the last turn was done. */
  doneAt: number;
}

/** The clockwork's own events: what to do is told again, and all of `QuayEvent`. */
export type CastleEvent = QuayEvent | { type: "remind" };

export const newCastle = (round: number, seed: number, now: number, need: number): CastleState => ({ ...newQuay(round, seed, now, need), told: 0, doneAt: 0 });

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

/** This turn is done, and rests for `seconds`: longer than usual where there is a verse to hear or a story to look at. */
export const turnRests = <S extends CastleState>(state: S, seconds: number = QUAY.rest): S => ({ ...turnDone(state), doneAt: state.played, since: state.played + seconds - QUAY.rest });

/** The child wants to go on: a rest is over now, once its cheer has been seen. */
export const hurriedOn = <S extends CastleState>(state: S): S =>
  state.phase === "rest" && state.played - state.doneAt >= CHEER_LEAST ? { ...state, since: state.played - QUAY.rest } : state;

/** Whether a press now is only the second half of the one that last moved something: what comes next is not to be chosen unread. */
export const pressedTwice = ({ played, moved }: CastleState & { moved: number }): boolean => played - moved < STILL_DOWN;

/** What is picked out moved along to the next of the places that are `open`; it stays where it is if there is none that way. */
export function movedAmong<S extends CastleState>(state: S, press: "left" | "right", open: readonly boolean[]): S {
  const step = press === "right" ? 1 : -1;
  for (let at = state.pick + step; at >= 0 && at < open.length; at += step) if (open[at]) return { ...stirred(state), pick: at };
  return state;
}

/** The open place nearest to what was picked, now that it is taken: the next one along if there is one. */
export function pickedNext<S extends CastleState>(state: S, open: readonly boolean[]): S {
  const after = open.findIndex((free, at) => free && at > state.pick);
  const before = open.lastIndexOf(true);
  return { ...state, pick: after >= 0 ? after : Math.max(0, before) };
}

/**
 * So many things in a mixed order, counted from 0: never in their right order
 * already, and with the first of them as often at one place as at any other.
 */
export function mixedUp(rng: Rng, count: number): number[] {
  const inOrder = Array.from({ length: count }, (_, i) => i);
  const first = randInt(rng, 0, count - 1);
  let order: number[];
  do order = shuffle(rng, inOrder);
  while (order[first] !== 0 || order.every((thing, i) => thing === i));
  return order;
}
