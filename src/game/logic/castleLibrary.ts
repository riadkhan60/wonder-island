/**
 * The Castle Library, in its tower with Pandora.
 *
 * Books have a word on their cover, and they stand on the shelf in the order
 * of the alphabet. First Milo puts up four that begin with four letters.
 * Then four stand there already, and he finds the place where one more
 * belongs. At last there are books that begin alike, and it is the second
 * letter that tells.
 *
 * A book put where it does not belong comes back to him, and he is told which
 * book it has to do with. After two of those, or a quiet while, the right
 * book or the right place lights up. The alphabet runs along the shelf the
 * whole time: looking things up is what a library is for.
 */
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { goesOn, mixedUp, movedAmong, newCastle, pickedNext, pressedTwice, tickCastle, triedJustNow, turnRests, type CastleEvent, type CastleState } from "./castleGame";
import { TURN_SPREAD, stepDone, tried, type QuayPress } from "./quayGame";
import { TITLES } from "./storyWords";

export const LIBRARY = {
  /** Shelves in a round. */
  turns: [2, 3, 2],
  /** Books to put up, or books on the shelf when one more comes. */
  books: 4,
  rest: 2.6,
} as const;

/** By the first letter; where one more belongs; by the second letter. */
export type LibraryTask = "first" | "gap" | "second";
const TASKS: readonly LibraryTask[] = ["first", "gap", "second"];

export interface LibraryState extends CastleState {
  task: LibraryTask;
  /** The books on the shelf, from the left. */
  shelf: readonly string[];
  /** The books still to be put up, each in its place on the trolley; null where there is none any more. */
  trolley: readonly (string | null)[];
  /** When a book was last put up and where, and which place last gave one back. */
  moved: number;
  put: number;
  shook: { place: number; at: number } | null;
  dealt: readonly string[];
}

export type LibraryEvent =
  /** `book` is the one more that is to find its place, in the second round. */
  | { type: "ask"; task: LibraryTask; book: string; first: boolean }
  | { type: "shelve"; book: string; place: number; left: number }
  /** Another of the books comes sooner than this one. */
  | { type: "later"; task: LibraryTask; book: string; sooner: string }
  /** The book belongs before the one to the left of this gap, or after the one to the right of it. */
  | { type: "gap"; book: string; side: "before" | "after"; beside: string }
  | { type: "shelved"; task: LibraryTask; shelf: readonly string[]; right: number; left: number }
  | CastleEvent;

type Played = { state: LibraryState; events: LibraryEvent[] };

/** `count` books, no two of which begin with the same `letters` letters. */
function unlike(rng: Rng, books: readonly string[], count: number, letters: number): string[] {
  const chosen: string[] = [];
  for (const book of shuffle(rng, books)) {
    if (chosen.length < count && chosen.every((other) => other.slice(0, letters) !== book.slice(0, letters))) chosen.push(book);
  }
  return chosen;
}

/** Books that begin with one letter and part at the second: three of them, or all four where there are so many. */
function alike(rng: Rng, books: readonly string[]): string[] {
  const letters = [...new Set(books.map((b) => b[0]))].map((letter) => unlike(rng, books.filter((b) => b[0] === letter), LIBRARY.books, 2)).filter((some) => some.length >= 3);
  const some = pick(rng, letters);
  if (some.length === LIBRARY.books && rng() < 0.5) return some;
  const three = some.slice(0, 3);
  return [...three, pick(rng, books.filter((b) => b[0] !== three[0][0]))];
}

function deal(state: LibraryState): LibraryState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const fresh = TITLES.filter((t) => !state.dealt.includes(t));
  const books = state.task === "gap" ? unlike(rng, fresh, LIBRARY.books + 1, 1) : state.task === "first" ? unlike(rng, fresh, LIBRARY.books, 1) : alike(rng, fresh);
  const inOrder = [...books].sort();
  const base = { ...state, moved: state.played, put: -1, shook: null, dealt: [...state.dealt, ...books] };
  if (state.task === "gap") {
    const one = randInt(rng, 0, LIBRARY.books);
    return { ...base, shelf: inOrder.filter((_, i) => i !== one), trolley: [inOrder[one]] };
  }
  return { ...base, shelf: [], trolley: mixedUp(rng, books.length).map((i) => inOrder[i]) };
}

export function startLibrary(round: number, seed: number, now: number): LibraryState {
  const fresh = newCastle(round, seed, now, 0);
  return deal({ ...fresh, need: LIBRARY.turns[fresh.round - 1], task: TASKS[fresh.round - 1], shelf: [], trolley: [], moved: 0, put: -1, shook: null, dealt: [] });
}

/** The book there is just one of, that is to find its place; "" when there are several to choose from. */
const oneMore = (state: LibraryState): string => (state.task === "gap" ? (state.trolley[0] ?? "") : "");

const ask = (state: LibraryState, first: boolean): LibraryEvent => ({ type: "ask", task: state.task, book: oneMore(state), first });

export const tickLibrary = (state: LibraryState, now: number, talking = false): Played => tickCastle<LibraryState, LibraryEvent>(state, now, ask, deal, talking);

/** The places to choose from: books on the trolley, or the gaps of the shelf, from before the first book to after the last. */
export const libraryOpen = (state: LibraryState): boolean[] => (state.task === "gap" ? [...state.shelf, ""].map(() => state.trolley[0] !== null) : state.trolley.map((book) => book !== null));

const soonest = (state: LibraryState): string => state.trolley.filter((b): b is string => b !== null).sort()[0];

/** The place that is right now, or null when there is nothing to put up. */
export function libraryNext(state: LibraryState): number | null {
  if (state.phase !== "play") return null;
  return state.task === "gap" ? state.shelf.filter((book) => book < state.trolley[0]!).length : state.trolley.indexOf(soonest(state));
}

export function chooseBook(state: LibraryState, place: number): Played {
  if (state.phase !== "play" || !libraryOpen(state)[place] || triedJustNow(state, place, state.shook)) return { state, events: [] };
  const gap = state.task === "gap";
  const book = gap ? state.trolley[0]! : state.trolley[place]!;
  const right = libraryNext(state)!;
  if (place !== right) {
    const step = tried({ ...state, pick: place, shook: { place, at: state.played } });
    const slip: LibraryEvent = !gap
      ? { type: "later", task: state.task, book, sooner: soonest(state) }
      : right < place
        ? { type: "gap", book, side: "before", beside: state.shelf[place - 1] }
        : { type: "gap", book, side: "after", beside: state.shelf[place] };
    return { state: step.state, events: [slip, ...step.events] };
  }
  const put = gap ? place : state.shelf.length;
  const at: LibraryState = { ...state, shelf: [...state.shelf.slice(0, put), book, ...state.shelf.slice(put)], trolley: state.trolley.map((b) => (b === book ? null : b)), moved: state.played, put, shook: null };
  const left = at.trolley.filter((b) => b !== null).length;
  const shelve: LibraryEvent = { type: "shelve", book, place: put, left };
  if (left > 0) return { state: pickedNext({ ...stepDone(at), pick: place }, libraryOpen(at)), events: [shelve] };
  const turns = state.right + 1;
  return { state: turnRests(at, LIBRARY.rest), events: [shelve, { type: "shelved", task: state.task, shelf: at.shelf, right: turns, left: state.need - turns }] };
}

export function pressLibrary(state: LibraryState, press: QuayPress): Played {
  if (state.phase !== "play") return press === "go" ? goesOn(state) : { state, events: [] };
  if (press === "go") return pressedTwice(state) ? { state, events: [] } : chooseBook(state, state.pick);
  if (press === "up" || press === "down") return { state, events: [] };
  return { state: movedAmong(state, press, libraryOpen(state)), events: [] };
}
