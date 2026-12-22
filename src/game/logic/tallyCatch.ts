/**
 * Tally the Catch of Puffin Harbour, at the fish market with Flora.
 *
 * Things come ashore along the market table one at a time: fish-shaped
 * biscuits, shells and seaweed. For each one Milo makes a mark beside its
 * picture on Flora's board, and every fifth mark crosses the four before it.
 * When the last is marked the tallies turn into a picture chart, and Flora
 * asks two things about it: which there are most of, which fewest, how many
 * of one, or how many more of one than of another.
 *
 * The table waits for as long as a child likes. A mark beside another picture
 * is not made: Flora says what the thing on the table is. After two such
 * tries, or a quiet while, the right button lights up.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import { movedPick, newQuay, numberChoices, stepDone, tickQuay, tried, turnDone, type QuayEvent, type QuayPress, type QuayState } from "./quayGame";

/** What comes ashore. */
export const CATCH = ["biscuit", "shell", "weed"] as const;
export type Catch = (typeof CATCH)[number];

export const TALLYING = {
  /** How many of each there are in each round, in some order. */
  counts: [
    [
      [4, 3, 1],
      [5, 2, 1],
      [4, 2, 1],
    ],
    [
      [6, 4, 2],
      [5, 3, 2],
      [6, 3, 1],
    ],
    [
      [7, 4, 2],
      [6, 5, 2],
      [7, 3, 2],
    ],
  ],
  questions: 2,
  /** How long the next thing takes to come along the table. */
  along: 0.45,
} as const;

/** What Flora asks about the chart. `of` and `than` are places in `CATCH`. */
export type TallyQuestion = { what: "most" } | { what: "fewest" } | { what: "many"; of: number } | { what: "more"; of: number; than: number };

export interface TallyState extends QuayState {
  /** Everything that comes ashore, in order, and how many are marked. */
  catch: readonly Catch[];
  marked: number;
  /** The marks beside each picture. */
  marks: readonly number[];
  /** When the thing on the table is there to be marked. */
  ready: number;
  questions: readonly TallyQuestion[];
  /** The question in front of the child, or none while things are still coming ashore. */
  asking: number | null;
  /** Numbers to choose from, for a question whose answer is a number. */
  choices: readonly number[];
}

export type TallyEvent =
  | { type: "ask"; count: number; first: boolean }
  /** The next thing is on the table. */
  | { type: "next"; item: Catch }
  | { type: "mark"; item: Catch; marks: number }
  /** A mark was made for something that is not on the table. */
  | { type: "other"; item: Catch; pressed: Catch }
  /** Everything is marked, and the tallies are a picture chart. */
  | { type: "chart"; marks: readonly number[] }
  | { type: "question"; question: TallyQuestion; choices: readonly number[] }
  | { type: "wrong"; question: TallyQuestion; answer: number }
  | { type: "right"; question: TallyQuestion; answer: number; right: number; need: number }
  | QuayEvent;

type Played = { state: TallyState; events: TallyEvent[] };

export function startTally(round: number, seed: number, now: number): TallyState {
  const quay = newQuay(round, seed, now, TALLYING.questions);
  const rng = createRng(seed);
  const sets = TALLYING.counts[quay.round - 1];
  const counts = shuffle(rng, sets[randInt(rng, 0, sets.length - 1)]);
  const things = shuffle(rng, counts.flatMap((n, i) => Array.from({ length: n }, () => CATCH[i])));
  const order = [0, 1, 2].sort((a, b) => counts[b] - counts[a]);
  const middle = order[1];
  const questions: readonly TallyQuestion[] = [
    [{ what: "most" }, { what: "many", of: middle }],
    [{ what: "fewest" }, { what: "many", of: order[0] }],
    [
      { what: "more", of: order[0], than: middle },
      { what: "more", of: order[0], than: order[2] },
    ],
  ][quay.round - 1] as TallyQuestion[];
  return { ...quay, catch: things, marked: 0, marks: [0, 0, 0], ready: 0, questions, asking: null, choices: [] };
}

/** The thing on the table, or none once they are all marked. */
export const onTable = (state: Pick<TallyState, "catch" | "marked">): Catch | null => state.catch[state.marked] ?? null;

/** The answer to a question: a place in `CATCH`, or a number. */
export function tallyAnswer(question: TallyQuestion, marks: readonly number[]): number {
  switch (question.what) {
    case "most":
      return marks.indexOf(Math.max(...marks));
    case "fewest":
      return marks.indexOf(Math.min(...marks));
    case "many":
      return marks[question.of];
    case "more":
      return marks[question.of] - marks[question.than];
  }
}

/** Whether a question is answered with a picture rather than a number. */
export const byPicture = (question: TallyQuestion): boolean => question.what === "most" || question.what === "fewest";

function asked(state: TallyState, index: number): { state: TallyState; event: TallyEvent } {
  const question = state.questions[index];
  const choices = byPicture(question) ? [0, 1, 2] : numberChoices(createRng(state.seed + 101 * (index + 1)), tallyAnswer(question, state.marks), 1);
  return { state: { ...state, asking: index, choices, pick: 0 }, event: { type: "question", question, choices } };
}

export function tickTally(state: TallyState, now: number): Played {
  return tickQuay<TallyState, TallyEvent>(
    state,
    now,
    (s, first) => (first ? { type: "ask", count: s.catch.length, first } : asked(s, s.right).event),
    (s) => asked(s, s.right).state,
  );
}

/** A mark beside a picture, or an answer: which it is depends on where the game has got to. */
export function pressTally(state: TallyState, number: number): Played {
  if (state.phase !== "play") return { state, events: [] };
  if (state.asking === null) return mark(state, number);
  const question = state.questions[state.asking];
  if (!state.choices.includes(number)) return { state, events: [] };
  if (number !== tallyAnswer(question, state.marks)) {
    const { state: on, events } = tried(state);
    return { state: on, events: [{ type: "wrong", question, answer: number }, ...events] };
  }
  const done = turnDone(state);
  return { state: done, events: [{ type: "right", question, answer: number, right: done.right, need: done.need }] };
}

function mark(state: TallyState, kind: number): Played {
  const item = onTable(state);
  const pressed = CATCH[kind];
  // A press while the next thing is still on its way waits for nothing and does nothing.
  if (!item || !pressed || state.played < state.ready) return { state, events: [] };
  if (pressed !== item) {
    const { state: on, events } = tried(state);
    return { state: on, events: [{ type: "other", item, pressed }, ...events] };
  }
  const marks = state.marks.map((n, i) => (i === kind ? n + 1 : n));
  const on: TallyState = { ...stepDone(state), pick: state.pick, marks, marked: state.marked + 1, ready: state.played + TALLYING.along };
  const events: TallyEvent[] = [{ type: "mark", item, marks: marks[kind] }];
  const next = onTable(on);
  if (next) return { state: on, events: [...events, { type: "next", item: next }] };
  const first = asked(on, 0);
  return { state: first.state, events: [...events, { type: "chart", marks }, first.event] };
}

/** The number to press next, once help is lit. */
export function tallyHelp(state: TallyState): number | null {
  if (!state.lit || state.phase !== "play") return null;
  if (state.asking !== null) return tallyAnswer(state.questions[state.asking], state.marks);
  const item = onTable(state);
  return item ? CATCH.indexOf(item) : null;
}

/** The buttons: along the pictures or the numbers, and the big one for a mark or the answer. */
export function steerTally(state: TallyState, press: QuayPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  if (press === "left" || press === "right") return { state: movedPick(state, press, CATCH.length), events: [] };
  if (press !== "go") return { state, events: [] };
  return pressTally(state, state.asking === null ? state.pick : state.choices[state.pick]);
}
