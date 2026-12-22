/**
 * The music box's copy-the-tune game, in every world.
 *
 * The music box plays a little tune, and as it plays each singing stone it
 * names lights up and sings. Then it is Milo's turn: he hops on the same
 * stones in the same order. There is no clock, and nothing is ever lost: a
 * wrong stone only means the box plays the very same tune again, as often as
 * a child needs. Each tune keeps the notes of the one before and adds one more,
 * so a child learns the start and listens for what is new.
 *
 * Copying a world's three tunes earns its sticker. Like the helping jobs, the
 * tunes came in a later update: they give no points, and a world is finished
 * without them.
 */
import { createRng } from "@/game/core/rng";

/** Tunes to copy in each world for its sticker. */
export const TUNE_ROUNDS = 3;

/** Notes in a round's tune: two, then three, then four. A tune played just for fun, after the sticker, has four. */
export function tuneLength(round: number): number {
  return Math.min(round, TUNE_ROUNDS - 1) + 2;
}

/**
 * Seconds: before the first note, from one note to the next, of cheering once
 * a tune is copied, and of quiet after a wrong stone before the tune again.
 */
export const TUNE_TIMING = { lead: 0.9, gap: 0.8, cheer: 2.6, retry: 1.4 } as const;

/** How far Milo can wander from the music box before a tune stops by itself. */
export const TUNE_REACH = 14;

/**
 * A tune over a world's stones, by note: never the same stone twice in a row,
 * so every note is a new hop. A longer tune from the same seed starts with the
 * shorter one.
 */
export function makeTune(stones: number, length: number, seed: number): number[] {
  const rng = createRng(seed);
  const tune: number[] = [];
  for (let i = 0; i < length; i++) {
    if (i === 0) {
      tune.push(Math.floor(rng() * stones));
      continue;
    }
    // Any stone but the last one.
    const other = Math.floor(rng() * (stones - 1));
    tune.push(other >= tune[i - 1] ? other + 1 : other);
  }
  return tune;
}

export type TunePhase = "listen" | "copy" | "cheer";

export interface TuneState {
  phase: TunePhase;
  /** Which of the world's tunes this is, from 0; TUNE_ROUNDS for one played just for fun. */
  round: number;
  /** The tune, by note: the stones to hop on, in order. */
  notes: readonly number[];
  /** While listening, the notes played so far; while copying, the notes copied so far. */
  index: number;
  /** Game time at which this phase began. */
  since: number;
  /** How many times this tune has been played. */
  plays: number;
  /** Where this game's tunes come from: one seed, so each tune grows from the one before. */
  seed: number;
}

export type TuneEvent =
  /** The music box plays a note, and its stone lights up. */
  | { type: "note"; note: number; index: number }
  /** The tune is over: now Milo copies it. */
  | { type: "turn" }
  /** Milo hopped on the right stone. */
  | { type: "right"; note: number; index: number }
  /** Milo hopped on another stone: the box plays the tune again. */
  | { type: "wrong"; note: number }
  /** Milo copied the whole tune. */
  | { type: "copied"; round: number }
  /** A longer tune begins. */
  | { type: "next"; round: number }
  /** The game is over until Milo plays the music box again. */
  | { type: "end" };

/** The music box starts a tune: a round of the world's tunes, or one just for fun. */
export function startTune(round: number, stones: number, seed: number, now: number): TuneState {
  return { phase: "listen", round, notes: makeTune(stones, tuneLength(round), seed), index: 0, since: now, plays: 1, seed };
}

/** The music box plays the tune from the beginning: asked for again at the box, or after a wrong stone. */
export function replayTune(state: TuneState, now: number): TuneState {
  return { ...state, phase: "listen", index: 0, since: now, plays: state.plays + 1 };
}

/** Moves the game on to `now`: the notes that are due, Milo's turn, the next tune. */
export function tickTune(state: TuneState, now: number, stones: number): { state: TuneState | null; events: TuneEvent[] } {
  if (state.phase === "listen") {
    const events: TuneEvent[] = [];
    let index = state.index;
    while (index < state.notes.length && now >= state.since + TUNE_TIMING.lead + index * TUNE_TIMING.gap) {
      events.push({ type: "note", note: state.notes[index], index });
      index++;
    }
    if (index >= state.notes.length && now >= state.since + TUNE_TIMING.lead + state.notes.length * TUNE_TIMING.gap) {
      events.push({ type: "turn" });
      return { state: { ...state, phase: "copy", index: 0, since: now }, events };
    }
    return events.length === 0 ? { state, events } : { state: { ...state, index }, events };
  }
  if (state.phase === "cheer" && now >= state.since + TUNE_TIMING.cheer) {
    const next = state.round + 1;
    if (next >= TUNE_ROUNDS) return { state: null, events: [{ type: "end" }] };
    return { state: startTune(next, stones, state.seed, now), events: [{ type: "next", round: next }] };
  }
  return { state, events: [] };
}

/** Once the music box has played a tune this many times, the next stone to hop on glows softly. */
export const TUNE_HINT_AFTER = 3;

/**
 * The stone that glows to help a child who has heard the tune a few times,
 * after wrong stones or by asking for it again; only ever on Milo's turn.
 */
export function tuneHint(state: TuneState): number | null {
  if (state.phase !== "copy" || state.plays < TUNE_HINT_AFTER) return null;
  return state.notes[state.index] ?? null;
}

/**
 * Milo is on a singing stone, `still` once he stands on it rather than
 * passing over it. Only counted while it is his turn, and kindly:
 *
 * - the right stone counts the moment he is on it;
 * - a wrong one only once he stops on it, so a stone he crosses on his way to
 *   the right one (the stones lie close together) just sings;
 * - going back onto the stone he has just hopped on never counts, as a tune
 *   never asks for the same stone twice in a row: he only ran a little past it.
 *
 * `settled` is false while the step could still count: the stone asks again
 * for as long as he stays on it. Once true, it waits until he steps off and on.
 */
export function stepOnStone(
  state: TuneState,
  note: number,
  now: number,
  still = true,
): { state: TuneState; events: TuneEvent[]; settled: boolean } {
  if (state.phase !== "copy") return { state, events: [], settled: true };
  if (note !== state.notes[state.index]) {
    if (state.index > 0 && note === state.notes[state.index - 1]) return { state, events: [], settled: true };
    if (!still) return { state, events: [], settled: false };
    // A wrong stone: a moment for a gentle word, then the same tune from the beginning.
    return { state: replayTune(state, now + TUNE_TIMING.retry), events: [{ type: "wrong", note }], settled: true };
  }
  const index = state.index + 1;
  const events: TuneEvent[] = [{ type: "right", note, index: state.index }];
  if (index < state.notes.length) return { state: { ...state, index }, events, settled: true };
  events.push({ type: "copied", round: state.round });
  return { state: { ...state, phase: "cheer", index, since: now }, events, settled: true };
}
