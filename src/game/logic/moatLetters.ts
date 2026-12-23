/**
 * Moat Letters of Storybook Castle, at the stepping stones with Cordelia.
 *
 * A picture stands on the far bank, and the stones across the moat have
 * letters on them: three rows of three. Milo spells the word for the picture
 * as he goes over, a stone from each row. First the words have three letters;
 * then two that go together at the start; and at last a word stands there
 * whole but for its middle.
 *
 * A stone that is not next dips under his foot with a plop and comes back up,
 * and he stays where he is. After two of those, or a quiet while, the right
 * one lights up. The letters that may be on the other stones are chosen for
 * each word (`storyWords.ts`), so that no way across spells anything unkind.
 */
import { createRng, pick, shuffle } from "@/game/core/rng";
import { goesOn, movedAmong, newCastle, pressedTwice, tickCastle, triedJustNow, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { TURN_SPREAD, stepDone, tried, type QuayPress } from "./quayGame";
import { SPELLED } from "./storyWords";

export const LETTERS = {
  /** Words in a round. */
  turns: [3, 3, 4],
  /** Seconds from one stone to the next. */
  hop: 0.5,
  /** The cheer for a word: time for him to come ashore, and for the word to be said. */
  rest: 3.4,
} as const;

/** The stones across the moat: rows from the near bank to the far one, and in each row from the north to the south. */
export const ROWS = 3;
export const COLUMNS = 3;
/** Where the only stone of a row stands, when the word just wants its middle. */
const ALONE = 1;

export interface LettersState extends CastleState {
  word: string;
  /** What is to be stepped on, row by row. */
  parts: readonly [string, string, string];
  /** What is on the stones, by row and column; "" where none is up. */
  stones: readonly (readonly string[])[];
  /** Rows crossed: none on the near bank, three when he is over. */
  across: number;
  /** The column he stepped on in each of those rows. */
  way: readonly number[];
  /** When he last hopped, and which stone last dipped. */
  moved: number;
  dipped: { row: number; column: number; at: number } | null;
  /** The words there have been in this round. */
  dealt: readonly string[];
}

export type LettersEvent =
  /** `lead` has the word's stones where only the middle is missing. */
  | { type: "ask"; word: string; first: boolean; lead: readonly string[] | null }
  | { type: "hop"; row: number; column: number; letters: string; left: number }
  /** Not the next letter: what was on it, and what there is of the word so far. */
  | { type: "plop"; row: number; column: number; letters: string; have: string; word: string }
  /** A stone further on: one at a time. */
  | { type: "far"; have: string }
  | { type: "spelled"; word: string; parts: readonly string[]; right: number; left: number }
  | CastleEvent;

type Played = { state: LettersState; events: LettersEvent[] };

function deal(state: LettersState): LettersState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const { parts, others } = pick(rng, SPELLED[state.round - 1].filter((w) => !state.dealt.includes(w.parts.join(""))));
  const middleOnly = state.round === 3;
  let stones: string[][];
  // The way across is never simply straight on.
  do {
    stones = parts.map((part, row) => (middleOnly && row !== 1 ? ["", part, ""] : shuffle(rng, [part, ...shuffle(rng, others[row]).slice(0, COLUMNS - 1)])));
  } while (!middleOnly && new Set(stones.map((row, at) => row.indexOf(parts[at]))).size === 1);
  const word = parts.join("");
  return { ...state, word, parts, stones, across: middleOnly ? 1 : 0, way: middleOnly ? [ALONE] : [], moved: state.played, dipped: null, dealt: [...state.dealt, word] };
}

export function startLetters(round: number, seed: number, now: number): LettersState {
  const fresh = newCastle(round, seed, now, 0);
  return deal({ ...fresh, need: LETTERS.turns[fresh.round - 1], word: "", parts: ["", "", ""], stones: [], across: 0, way: [], moved: 0, dipped: null, dealt: [] });
}

/** What there is of the word so far. */
export const spelledSoFar = (state: LettersState): string => state.parts.slice(0, state.across).join("");

const ask = (state: LettersState, first: boolean): LettersEvent => ({ type: "ask", word: state.word, first, lead: state.round === 3 ? state.parts : null });

export const tickLetters = (state: LettersState, now: number, talking = false): Played => tickCastle<LettersState, LettersEvent>(state, now, ask, deal, talking);

/** The stones there are in the row in front of him. */
export const lettersOpen = (state: LettersState): boolean[] => (state.stones[state.across] ?? []).map((letters) => letters !== "");

/** The column of the stone that is next, or null when there is none to step on. */
export const lettersNext = (state: LettersState): number | null => (state.phase === "play" ? state.stones[state.across].indexOf(state.parts[state.across]) : null);

/** He steps on a stone of the row in front of him. */
export function chooseStone(state: LettersState, column: number): Played {
  const row = state.across;
  const { dipped } = state;
  if (state.phase !== "play" || !lettersOpen(state)[column] || triedJustNow(state, column, dipped && { place: dipped.column, at: dipped.at })) return { state, events: [] };
  const letters = state.stones[row][column];
  if (letters !== state.parts[row]) {
    const step = tried({ ...state, dipped: { row, column, at: state.played } });
    return { state: step.state, events: [{ type: "plop", row, column, letters, have: spelledSoFar(state), word: state.word }, ...step.events] };
  }
  // Where only the middle was missing, the last stone is his own and he goes straight on.
  const over = row === ROWS - 1 || state.round === 3;
  const way = [...state.way, column, ...(over && row < ROWS - 1 ? [ALONE] : [])];
  const at: LettersState = { ...state, way, across: over ? ROWS : row + 1, moved: state.played, dipped: null };
  const hop: LettersEvent = { type: "hop", row, column, letters, left: ROWS - at.across };
  if (!over) return { state: stepDone(at), events: [hop] };
  const right = state.right + 1;
  return { state: turnRests(at, LETTERS.rest), events: [hop, { type: "spelled", word: state.word, parts: state.parts, right, left: state.need - right }] };
}

/** A tap on any of the nine stones, counted row by row. */
export function tapStone(state: LettersState, stone: number): Played {
  const row = Math.floor(stone / COLUMNS);
  if (state.phase !== "play" || !state.stones[row]?.[stone % COLUMNS]) return { state, events: [] };
  if (row === state.across) return chooseStone(state, stone % COLUMNS);
  return row > state.across ? { state, events: [{ type: "far", have: spelledSoFar(state) }] } : { state, events: [] };
}

/** The stones of a row lie one behind the other, so up and down pick among them as well as left and right. */
export function pressLetters(state: LettersState, press: QuayPress): Played {
  if (state.phase !== "play") return press === "go" ? goesOn(state) : { state, events: [] };
  if (press === "go") return pressedTwice(state) ? { state, events: [] } : chooseStone(state, state.pick);
  return { state: movedAmong(state, press === "left" || press === "up" ? "left" : "right", lettersOpen(state)), events: [] };
}
