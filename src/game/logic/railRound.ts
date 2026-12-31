/**
 * What the six games of Whistle Junction have in common: a clock that a long
 * pause does not run on, help that lights up after two slips or a long quiet
 * spell, a count of what has gone right, and a cheer at the end. Every game
 * always finishes, nothing in it is ever lost, and nothing hurries the child.
 */
import { createRng, type Rng } from "@/game/core/rng";
import { WAIT } from "./waiting";

export const ROUND = {
  /** Slips, and seconds without a press, that light the help. */
  glowSlips: 2,
  glowTime: WAIT.help,
  /** How long the cheer lasts after the last one goes right, before the game is done. */
  cheer: 2.4,
} as const;

/** The longest step a game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;
/** Spreads the seeds of a round's questions apart. */
const SPREAD = 7919;

export interface RoundClock {
  round: number;
  seed: number;
  /** The game clock at the last tick, and the seconds played: the clock, less any long pause. */
  time: number;
  played: number;
  /** When the phase began or a button was last pressed, in seconds played. */
  since: number;
  /** Slips since the question was asked, and whether the help is lit. */
  slips: number;
  lit: boolean;
  /** Questions answered, and how many finish the round. */
  right: number;
  need: number;
  /** Whether the first question has been told of. */
  said: boolean;
}

export function startClock(round: number, seed: number, now: number, need: number): RoundClock {
  return { round: Math.max(1, Math.min(3, round)), seed, time: now, played: 0, since: 0, slips: 0, lit: false, right: 0, need, said: false };
}

/** How long it is since the last tick, in seconds, never more than a moment and never less than nothing. */
export const sinceTick = (state: RoundClock, now: number): number => Math.min(Math.max(0, now - state.time), MAX_GAP);

/** The dice for the `n`th question of a round: the same seed always asks the same. */
export const dice = (seed: number, n: number): Rng => createRng(seed + n * SPREAD);

/** Whether the help is to light up now: after enough slips, or a long while without a press. */
export const needsHelp = (state: RoundClock): boolean =>
  !state.lit && (state.slips >= ROUND.glowSlips || state.played - state.since >= ROUND.glowTime);

/** Whether a phase that began at `since` has lasted `seconds`. */
export const lasted = (state: RoundClock, seconds: number): boolean => state.played - state.since >= seconds;

/** How a round came out: whatever its game, a finished round is a round passed. */
export function roundResult(state: RoundClock): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}
