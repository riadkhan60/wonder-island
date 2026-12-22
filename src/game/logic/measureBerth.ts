/**
 * Measure the Berth of Puffin Harbour, on the east wharf with Hector.
 *
 * A boat lies along the wharf, and Milo measures it: he lays crates end to
 * end beside it, from its stern to its bow, and says when they are just as
 * long as the boat. Then he picks the berth that is that many crates long,
 * and the boat ties up there. In the second round he measures two boats and
 * says how much longer one is than the other. In the last the crates are laid
 * already, and he measures the same boat again with boxes half as long: it
 * takes twice as many, though the boat is no longer than it was.
 *
 * Crates can be put down and picked up for ever. When the row is too short or
 * too long Hector says which; after two such tries, or a quiet while, the
 * next move lights up.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import { TURN_SPREAD, movedPick, newQuay, numberChoices, stepDone, stirred, tickQuay, tried, turnDone, type QuayEvent, type QuayPress, type QuayState } from "./quayGame";

export const BERTHS = {
  turns: 2,
  /** How many more than fit can be laid. */
  extra: 2,
  /** Boxes to a crate. */
  boxes: 2,
} as const;

export type Unit = "crate" | "box";

/** One step of a turn: laying a row beside a boat, picking a berth, or saying how much longer. */
export type BerthStep = { kind: "lay"; boat: number } | { kind: "berth" } | { kind: "more" };

export interface BerthState extends QuayState {
  /** The boats to measure, each so many crates long; and which one Milo is at. */
  boats: readonly number[];
  boat: number;
  unit: Unit;
  steps: readonly BerthStep[];
  step: number;
  /** How many are laid in the row beside the boat. */
  laid: number;
  /** What the boats measured so far came to, in the unit they were measured in. */
  measured: readonly number[];
  /** The berths' lengths or the numbers to choose from. */
  choices: readonly number[];
  dealt: readonly number[];
}

export type BerthEvent =
  | { type: "ask"; round: number; unit: Unit; boat: number; first: boolean }
  | { type: "lay"; laid: number }
  | { type: "lift"; laid: number }
  | { type: "nudge"; why: "full" | "empty" }
  /** The row is not as long as the boat. */
  | { type: "short"; laid: number }
  | { type: "long"; laid: number }
  /** It is just as long. */
  | { type: "measured"; length: number; unit: Unit; boat: number }
  /** The next boat to measure. */
  | { type: "boat"; boat: number }
  | { type: "question"; what: "berth" | "more"; choices: readonly number[] }
  | { type: "other"; what: "berth" | "more"; answer: number; right: "more" | "less" }
  | { type: "right"; what: "berth" | "more"; answer: number; unit: Unit; right: number; need: number }
  | QuayEvent;

type Played = { state: BerthState; events: BerthEvent[] };

const STEPS: readonly (readonly BerthStep[])[] = [
  [{ kind: "lay", boat: 0 }, { kind: "berth" }],
  [{ kind: "lay", boat: 0 }, { kind: "lay", boat: 1 }, { kind: "more" }],
  [{ kind: "lay", boat: 0 }, { kind: "berth" }],
];

function deal(state: BerthState): BerthState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  let boats: number[];
  do {
    if (state.round === 1) boats = [randInt(rng, 3, 7)];
    else if (state.round === 2) {
      const short = randInt(rng, 2, 5);
      boats = shuffle(rng, [short, short + randInt(rng, 1, 3)]);
    } else boats = [randInt(rng, 2, 4)];
  } while (state.dealt.includes(boats[0]));
  return {
    ...state,
    boats,
    boat: 0,
    unit: state.round === 3 ? "box" : "crate",
    steps: STEPS[state.round - 1],
    step: 0,
    laid: 0,
    measured: [],
    choices: [],
    dealt: [...state.dealt, boats[0]],
  };
}

export function startBerth(round: number, seed: number, now: number): BerthState {
  const quay = newQuay(round, seed, now, BERTHS.turns);
  return deal({ ...quay, boats: [], boat: 0, unit: "crate", steps: STEPS[0], step: 0, laid: 0, measured: [], choices: [], dealt: [] });
}

export function tickBerth(state: BerthState, now: number): Played {
  return tickQuay<BerthState, BerthEvent>(state, now, (s, first) => ({ type: "ask", round: s.round, unit: s.unit, boat: s.boats[0], first }), deal);
}

/** How many of the unit the boat Milo is at is long. */
export const lengthNow = (state: Pick<BerthState, "boats" | "boat" | "unit">): number => state.boats[state.boat] * (state.unit === "box" ? BERTHS.boxes : 1);

const laying = (state: BerthState) => state.phase === "play" && state.steps[state.step].kind === "lay";

export function layUnit(state: BerthState): Played {
  if (!laying(state)) return { state, events: [] };
  if (state.laid >= lengthNow(state) + BERTHS.extra) return { state: stirred(state), events: [{ type: "nudge", why: "full" }] };
  const laid = state.laid + 1;
  return { state: { ...stirred(state), laid }, events: [{ type: "lay", laid }] };
}

export function liftUnit(state: BerthState): Played {
  if (!laying(state)) return { state, events: [] };
  if (state.laid === 0) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  const laid = state.laid - 1;
  return { state: { ...stirred(state), laid }, events: [{ type: "lift", laid }] };
}

/** What is asked once every boat is measured: the berth as long as the boat, or how much longer the longer boat is. */
function wanted(state: BerthState): number {
  return state.steps[state.step].kind === "more" ? Math.abs(state.measured[0] - state.measured[1]) : state.measured[0];
}

/** "Just as long!": the child says the row is as long as the boat. */
export function sayMeasured(state: BerthState): Played {
  if (!laying(state)) return { state, events: [] };
  const length = lengthNow(state);
  if (state.laid === 0) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  if (state.laid !== length) {
    const { state: on, events } = tried(state);
    return { state: on, events: [{ type: state.laid < length ? "short" : "long", laid: state.laid }, ...events] };
  }
  const events: BerthEvent[] = [{ type: "measured", length, unit: state.unit, boat: state.boat }];
  const on: BerthState = { ...stepDone(state), step: state.step + 1, measured: [...state.measured, length] };
  const next = on.steps[on.step];
  if (next.kind === "lay") {
    events.push({ type: "boat", boat: next.boat });
    return { state: { ...on, boat: next.boat, laid: 0 }, events };
  }
  const choices = numberChoices(createRng(state.seed + state.right * TURN_SPREAD + 43), wanted(on), 1);
  events.push({ type: "question", what: next.kind, choices });
  return { state: { ...on, choices }, events };
}

export function answerBerth(state: BerthState, answer: number): Played {
  const step = state.steps[state.step];
  if (state.phase !== "play" || step.kind === "lay" || !state.choices.includes(answer)) return { state, events: [] };
  const want = wanted(state);
  if (answer !== want) {
    const { state: on, events } = tried(state);
    return { state: on, events: [{ type: "other", what: step.kind, answer, right: want > answer ? "more" : "less" }, ...events] };
  }
  const done = turnDone(state);
  return { state: done, events: [{ type: "right", what: step.kind, answer, unit: state.unit, right: done.right, need: done.need }] };
}

/** The next move, once help is lit. */
export function berthHelp(state: BerthState): { do: "lay" | "lift" | "measured" } | { do: "answer"; answer: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  if (state.steps[state.step].kind !== "lay") return { do: "answer", answer: wanted(state) };
  const length = lengthNow(state);
  return { do: state.laid < length ? "lay" : state.laid > length ? "lift" : "measured" };
}

/** The buttons: one more laid, the last one picked up, and "Just as long!"; and once Hector asks, along the numbers and the answer. */
export function pressBerth(state: BerthState, press: QuayPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  if (!laying(state)) {
    if (press === "left" || press === "right") return { state: movedPick(state, press, state.choices.length), events: [] };
    return press === "go" ? answerBerth(state, state.choices[state.pick]) : { state, events: [] };
  }
  if (press === "right" || press === "up") return layUnit(state);
  if (press === "left" || press === "down") return liftUnit(state);
  return sayMeasured(state);
}
