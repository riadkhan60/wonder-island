/**
 * The ABC Climb, with Gus the goat, on the climbing rock of Breezy Peaks.
 *
 * The rock has seven rows of handholds, three to a row, each hold with a
 * letter on it. Milo climbs it in alphabet order: on each row a child picks
 * the hold with the next letter, by tapping it or steering to it, and Milo
 * climbs up to it. At the top he rings the bell and slides back down.
 *
 * Each climb is seven letters: A to G, then H to N, then O to U, and for fun
 * T to Z, so the whole alphabet is climbed in the end. The other two holds on
 * a row carry letters close by in the alphabet, to think about.
 *
 * Nothing is ever lost and there is no clock. A wrong hold only wobbles while
 * Gus says which letter it is and which one comes next; the child tries again
 * as often as they like, and after two wrong picks on a row the right hold
 * glows. Milo never slips.
 */
import { createRng, type Rng } from "@/game/core/rng";
import type { CueLevel } from "./sledRace";
import { WAIT } from "./waiting";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The letters of each climb, in order. */
const CLIMBS = ["ABCDEFG", "HIJKLMN", "OPQRSTU", "TUVWXYZ"] as const;

export const CLIMB = {
  rows: 7,
  columns: 3,
  /** Seconds: from setting off to the first question, to climb up to a hold, to ring the bell at the top, and to slide down. */
  startTime: 1.2,
  climbTime: 0.9,
  topTime: 2.4,
  slideTime: 2.2,
  /** Wrong picks on a row before the right hold glows. */
  hintAfter: 2,
  /** Quiet seconds on a row before it does. */
  hintTime: WAIT.help,
  /** How far apart in the alphabet the other letters on a row may be from the right one. */
  near: 4,
} as const;

/** The letters a climb goes up, in order: seven at a time, round the alphabet. */
export function climbLetters(round: number): string[] {
  return [...CLIMBS[(Math.max(1, round) - 1) % CLIMBS.length]];
}

/** How much help to show: the alphabet with the next letter lit, then the alphabet alone, then none. */
export function climbCue(round: number): CueLevel {
  return Math.max(0, Math.min(2, 3 - round)) as CueLevel;
}

export interface ClimbRow {
  /** The letters on the row's holds, left to right. */
  letters: readonly string[];
  /** Which hold has the next letter. */
  answer: number;
}

/** The longest pause made up for, in seconds. */
const MAX_GAP = 0.1;

export type ClimbPhase = "ready" | "choose" | "climbing" | "top" | "down" | "done";

export interface ClimbState {
  phase: ClimbPhase;
  round: number;
  cue: CueLevel;
  rows: readonly ClimbRow[];
  /** How many holds Milo has climbed: the row he reaches for next. */
  row: number;
  /** Which column he is in: 1, the middle, at the foot of the rock. */
  column: number;
  since: number;
  time: number;
  /** Wrong picks on this row. */
  wrongs: number;
  /** How long nothing has been picked on this row, and whether that has made the right hold glow. */
  quiet: number;
  lit: boolean;
}

export type ClimbEvent =
  /** Gus asks for the next letter. */
  | { type: "ask"; row: number; letter: string }
  /** The child picked the right hold: Milo climbs up to it. */
  | { type: "reach"; row: number; column: number; letter: string }
  /** The child picked another hold: it wobbles, and Gus names both letters. */
  | { type: "nope"; row: number; column: number; letter: string; want: string }
  /** The right hold glows for a child who has gone quiet. */
  | { type: "glow" }
  /** Milo is at the top, ringing the bell. */
  | { type: "top" }
  /** He slides back down. */
  | { type: "down" }
  | { type: "done" };

/** The other letters for a row: different ones, close by in the alphabet. */
function otherLetters(rng: Rng, letter: string, count: number): string[] {
  const at = ALPHABET.indexOf(letter);
  const nearby = [...ALPHABET].filter((other, i) => other !== letter && Math.abs(i - at) <= CLIMB.near);
  const picked: string[] = [];
  while (picked.length < count) {
    const candidate = nearby[Math.floor(rng() * nearby.length)];
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
}

/** The rows of a climb: the right letter moves about, never in the same place three rows running. */
function makeRows(round: number, seed: number): ClimbRow[] {
  const rng = createRng(seed);
  const rows: ClimbRow[] = [];
  for (const letter of climbLetters(round)) {
    let answer = Math.floor(rng() * CLIMB.columns);
    const [a, b] = [rows[rows.length - 1], rows[rows.length - 2]];
    if (a && b && a.answer === answer && b.answer === answer) answer = (answer + 1 + Math.floor(rng() * (CLIMB.columns - 1))) % CLIMB.columns;
    const others = otherLetters(rng, letter, CLIMB.columns - 1);
    const letters = Array.from({ length: CLIMB.columns }, (_, c) => (c === answer ? letter : others.pop()!));
    rows.push({ letters, answer });
  }
  return rows;
}

/** Sets up a climb: Milo at the foot of the rock, Gus beside it. */
export function startClimb(round: number, seed: number, now: number): ClimbState {
  return { phase: "ready", round, cue: climbCue(round), rows: makeRows(round, seed), row: 0, column: 1, since: now, time: now, wrongs: 0, quiet: 0, lit: false };
}

/** The hold that glows to help, after a few wrong picks on a row. */
export function climbHint(state: ClimbState): number | null {
  return state.phase === "choose" && (state.lit || state.wrongs >= CLIMB.hintAfter) ? state.rows[state.row].answer : null;
}

/** The child picks a hold on the row Milo is reaching for. */
export function pickHold(state: ClimbState, column: number, now: number): { state: ClimbState; events: ClimbEvent[] } {
  if (state.phase !== "choose") return { state, events: [] };
  const row = state.rows[state.row];
  const letter = row.letters[column];
  if (column === row.answer) {
    return {
      state: { ...state, phase: "climbing", column, since: now, time: now, wrongs: 0, quiet: 0, lit: false },
      events: [{ type: "reach", row: state.row, column, letter }],
    };
  }
  return {
    state: { ...state, wrongs: state.wrongs + 1, quiet: 0, time: now },
    events: [{ type: "nope", row: state.row, column, letter, want: row.letters[row.answer] }],
  };
}

/** Moves the climb on to `now`: the first question, the end of a climb up, the bell at the top, the slide down. */
export function tickClimb(state: ClimbState, now: number): { state: ClimbState; events: ClimbEvent[] } {
  const ask = (row: number): ClimbEvent => ({ type: "ask", row, letter: state.rows[row].letters[state.rows[row].answer] });
  switch (state.phase) {
    case "ready":
      if (now < state.since + CLIMB.startTime) break;
      return { state: { ...state, phase: "choose", since: now, time: now }, events: [ask(0)] };
    case "climbing": {
      if (now < state.since + CLIMB.climbTime) break;
      const row = state.row + 1;
      if (row >= state.rows.length) return { state: { ...state, row, phase: "top", since: now, time: now }, events: [{ type: "top" }] };
      return { state: { ...state, row, phase: "choose", since: now, time: now }, events: [ask(row)] };
    }
    case "top":
      if (now < state.since + CLIMB.topTime) break;
      return { state: { ...state, phase: "down", since: now, time: now }, events: [{ type: "down" }] };
    case "down":
      if (now < state.since + CLIMB.slideTime) break;
      return { state: { ...state, phase: "done", since: now, time: now }, events: [{ type: "done" }] };
    case "choose": {
      const quiet = state.quiet + Math.min(Math.max(0, now - state.time), MAX_GAP);
      const lit = state.lit || quiet >= CLIMB.hintTime;
      return { state: { ...state, quiet, lit, time: now }, events: lit && !state.lit && state.wrongs < CLIMB.hintAfter ? [{ type: "glow" }] : [] };
    }
    case "done":
      break;
  }
  return { state, events: [] };
}
