/**
 * What the four games on Puffin Harbour's quay have in common: they go turn
 * by turn, with a rest after each turn for its cheer, and help that lights up
 * after two tries or a quiet while. Nothing hurries the child, nothing is
 * lost, and a round always ends with everything done.
 */
import { randInt, type Rng } from "@/game/core/rng";
import { WAIT } from "./waiting";

export const QUAY = {
  /** Tries at one thing that did not come out, and quiet seconds, that light the next step. */
  litAfter: 2,
  litTime: WAIT.help,
  /** How long a turn's cheer lasts before the next turn, and the round's before the game is done. */
  rest: 2,
  cheer: 2.4,
} as const;

/** The longest step a game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;
/** Spreads the seeds of a round's turns apart. */
export const TURN_SPREAD = 7919;

export type QuayPhase = "play" | "rest" | "finish" | "done";

export interface QuayState {
  phase: QuayPhase;
  round: number;
  seed: number;
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the turn came, something was last pressed, or a turn was done: the quiet while, the rest and the cheer count from it. */
  since: number;
  /** Whether the first turn has been told of. */
  said: boolean;
  /** Turns done, and the turns that finish a round. */
  right: number;
  need: number;
  /** Tries at this step that did not come out, and whether the next step is lit. */
  tries: number;
  lit: boolean;
  /** Which of the things there are to choose from is picked out, counting from 0: the arrow keys move it along, and the go button chooses it. */
  pick: number;
}

/** The buttons of the quay games: the four ways, and the big one. */
export type QuayPress = "left" | "right" | "up" | "down" | "go";

export type QuayEvent = { type: "glow" } | { type: "finish" } | { type: "done"; passed: true };

/** A round there is none of is played as the nearest there is. */
export const playedRound = (round: number): 1 | 2 | 3 => Math.max(1, Math.min(3, Math.round(round))) as 1 | 2 | 3;

export function newQuay(round: number, seed: number, now: number, need: number): QuayState {
  return { phase: "play", round: playedRound(round), seed, time: now, played: 0, since: 0, said: false, right: 0, need, tries: 0, lit: false, pick: 0 };
}

/**
 * Moves a game on to `now`. `ask` tells of the turn in front of the child
 * (`first` for the round's first), and `next` deals the turn after this one.
 */
export function tickQuay<S extends QuayState, E>(
  state: S,
  now: number,
  ask: (state: S, first: boolean) => E,
  next: (state: S) => S,
): { state: S; events: (E | QuayEvent)[] } {
  const events: (E | QuayEvent)[] = [];
  let s = state;
  if (!s.said) {
    events.push(ask(s, true));
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  s = { ...s, time: now, played: s.played + dt };
  const quiet = s.played - s.since;
  if (s.phase === "play" && !s.lit && quiet >= QUAY.litTime) {
    events.push({ type: "glow" });
    s = { ...s, lit: true };
  } else if (s.phase === "rest" && quiet >= QUAY.rest) {
    if (s.right >= s.need) {
      events.push({ type: "finish" });
      s = { ...s, phase: "finish", since: s.played };
    } else {
      s = { ...next(s), phase: "play", since: s.played, tries: 0, lit: false, pick: 0 };
      events.push(ask(s, false));
    }
  } else if (s.phase === "finish" && quiet >= QUAY.cheer) {
    events.push({ type: "done", passed: true });
    s = { ...s, phase: "done" };
  }
  return { state: s, events };
}

/** The child has done something: the quiet while starts again. */
export const stirred = <S extends QuayState>(state: S): S => ({ ...state, since: state.played });

/** What is picked out moved one along, to the left or to the right, of `count` things; it stops at each end. */
export function movedPick<S extends QuayState>(state: S, press: "left" | "right", count: number): S {
  const pick = Math.max(0, Math.min(count - 1, state.pick + (press === "right" ? 1 : -1)));
  return pick === state.pick ? state : { ...stirred(state), pick };
}

/** A try that did not come out: after two, the next step lights up. */
export function tried<S extends QuayState>(state: S): { state: S; events: QuayEvent[] } {
  const tries = state.tries + 1;
  const lit = state.lit || tries >= QUAY.litAfter;
  return { state: { ...stirred(state), tries, lit }, events: lit && !state.lit ? [{ type: "glow" }] : [] };
}

/** This turn is done: rest a moment, and then the next. */
export const turnDone = <S extends QuayState>(state: S): S => ({ ...stirred(state), phase: "rest", right: state.right + 1, tries: 0, lit: false });

/** The next step of the same turn: tries and light start afresh. */
export const stepDone = <S extends QuayState>(state: S): S => ({ ...stirred(state), tries: 0, lit: false, pick: 0 });

/**
 * Three numbers in a row to choose from, the right one among them and none
 * under `least`. It is as often the smallest or the biggest as the one
 * between, so that a child cannot come to pick it by its place.
 */
export function numberChoices(rng: Rng, right: number, least = 0): number[] {
  const first = right - randInt(rng, 0, Math.min(2, right - least));
  return [first, first + 1, first + 2];
}
