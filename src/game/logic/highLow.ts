/**
 * High and Low at Skylark Airfield, with Yasmin the yak in the tower.
 *
 * Planes wait in the air beside the tall numbered mast, each as high as the
 * number on it says, two metres to the hundred, and Milo calls them down. At
 * first they have whole hundreds and the lowest comes first. Then hundreds and
 * tens, the highest first, and the planes wait in the clouds: only their
 * numbers tell how high they fly. At last four at a time have the same digits
 * in other places, and one is asked for that belongs between two others.
 *
 * A plane that is called too soon comes out of the clouds, flies as high as its
 * number, and stays there to be seen; Yasmin says whether the right one is
 * higher or lower. After two of those, or a quiet while, all of them do, and
 * the right one lights up.
 */
import { clamp } from "@/game/core/math";
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { AIRFIELD_FRIENDS } from "@/game/world/airfield/layout";
import type { NpcId } from "@/game/world/types";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, stirred, tried, turnDone, type QuayPress } from "./quayGame";

export const SKY_HIGH = {
  /** How high nothing at all would fly, and how much higher every hundred is. */
  least: 1.5,
  hundred: 2,
  /** How many wait in the first two rounds, and how many at a time in the last. */
  planes: 5,
  four: 4,
  /** How many seconds longer than usual it takes till the next four come, so that the one that was called has landed by then. */
  landing: 1.4,
} as const;

/** How high above the ground a plane with that number flies. */
export const planeUp = (n: number): number => SKY_HIGH.least + (n / 100) * SKY_HIGH.hundred;

/** Which one is to come down: the lowest or the highest of all, or the one that belongs between two that are up there already. */
export type HighLowRule = { kind: "lowest" } | { kind: "highest" } | { kind: "between"; low: number; high: number };

/** A plane in its place in the row, from the left. */
export interface WaitingPlane {
  n: number;
  /** Whether it flies as high as its number for all to see, or waits in the clouds. */
  shown: boolean;
  landed: boolean;
}

/** A question: which one is to come down, and the planes there are. */
interface Question {
  rule: HighLowRule;
  planes: readonly WaitingPlane[];
}

export interface HighLowState extends FairState, Question {
  /** The questions of the last round, turn by turn; in the others the same planes go on till all are down. */
  questions: readonly Question[];
  /** When a plane was last called down, in seconds played. */
  called: number;
}

export type HighLowEvent =
  /** So many planes are waiting. */
  | { type: "ask"; rule: HighLowRule; waiting: number; first: boolean }
  | { type: "call"; n: number }
  | { type: "land"; n: number; rule: HighLowRule; left: number }
  /** It is not that one's turn: the right one is lower, or higher. */
  | { type: "other"; n: number; rule: HighLowRule; look: "lower" | "higher" }
  | FairEvent;

type Played = { state: HighLowState; events: HighLowEvent[] };

const waiting = (numbers: readonly number[], shown: boolean): WaitingPlane[] => numbers.map((n) => ({ n, shown, landed: false }));

/** Three numbers or more in a row, but never from the lowest to the highest, or back: then their places would tell what a child is to read. */
function mixed(rng: Rng, numbers: readonly number[]): number[] {
  for (;;) {
    const row = shuffle(rng, numbers);
    const rises = row.filter((n, i) => i > 0 && n > row[i - 1]).length;
    if (rises > 0 && rises < row.length - 1) return row;
  }
}

/** Five whole hundreds. */
const hundreds = (rng: Rng): number[] => mixed(rng, shuffle(rng, Array.from({ length: 10 }, (_, i) => (i + 1) * 100)).slice(0, SKY_HIGH.planes));

/** Five numbers with hundreds and tens: two pairs with the same hundreds and one on its own, and of the pairs the lower one has the more tens. */
function tens(rng: Rng): number[] {
  const [a, b, c] = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
  const [low, high] = [Math.min(a, b), Math.max(a, b)];
  const few = randInt(rng, 1, 3);
  const many = randInt(rng, 6, 9);
  const all = [low * 100 + many * 10, low * 100 + (many - randInt(rng, 1, 2)) * 10, high * 100 + few * 10, high * 100 + (few + randInt(rng, 1, 2)) * 10, c * 100 + randInt(rng, 1, 9) * 10];
  return mixed(rng, all);
}

/** The digits of a number in all their places, lowest first; none begins with nothing. */
function places([a, b, c]: readonly number[]): number[] {
  const all = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]].filter(([first]) => first > 0).map(([h, t, u]) => h * 100 + t * 10 + u);
  return all.sort((x, y) => x - y);
}

/** Three digits, now and then with a nought among them. */
function digitsOf(rng: Rng, nought: boolean): number[] {
  const others = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  return nought ? [0, others[0], others[1]] : others.slice(0, 3);
}

/** Two whole tens with only this one of the numbers between them, and well apart; or null where there are none. */
function around(rng: Rng, numbers: readonly number[], right: number): { low: number; high: number } | null {
  const rank = numbers.indexOf(right);
  const under = rank > 0 ? numbers[rank - 1] : Math.max(90, right - 160);
  const over = rank < numbers.length - 1 ? numbers[rank + 1] : Math.min(1001, right + 160);
  const lows: number[] = [];
  const highs: number[] = [];
  for (let n = Math.ceil((under + 1) / 10) * 10; n <= right - 10; n += 10) if (n >= 100) lows.push(n);
  for (let n = Math.ceil((right + 10) / 10) * 10; n < over; n += 10) highs.push(n);
  const pairs = lows.flatMap((low) => highs.filter((high) => high - low >= 60 && high - low <= 200).map((high) => ({ low, high })));
  return pairs.length > 0 ? pick(rng, pairs) : null;
}

/** Four planes with the same digits in other places, and a rule of that kind for them. */
function sameDigits(rng: Rng, digits: readonly number[], kind: HighLowRule["kind"]): Question {
  for (;;) {
    const numbers = shuffle(rng, places(digits)).slice(0, SKY_HIGH.four).sort((a, b) => a - b);
    const planes = waiting(mixed(rng, numbers), false);
    if (kind !== "between") return { rule: { kind }, planes };
    const two = around(rng, numbers, pick(rng, numbers));
    if (two) return { rule: { kind, ...two }, planes };
  }
}

/** The last round: the lowest and the highest, whichever comes first, and twice one between two others; each time other digits, and every second time a nought among them. */
function lastRound(rng: Rng): Question[] {
  const used: string[] = [];
  return [...shuffle(rng, ["lowest", "highest"] as const), "between" as const, "between" as const].map((kind, turn) => {
    let digits = digitsOf(rng, turn % 2 === 1);
    while (used.includes([...digits].sort().join())) digits = digitsOf(rng, turn % 2 === 1);
    used.push([...digits].sort().join());
    return sameDigits(rng, digits, kind);
  });
}

export function startHighLow(at: number, seed: number, now: number): HighLowState {
  const fair = { ...newFair(at, seed, now, SKY_HIGH.planes), called: 0 };
  const rng = createRng(seed * TURN_SPREAD + fair.round);
  if (fair.round === 1) return { ...fair, rule: { kind: "lowest" }, planes: waiting(hundreds(rng), true), questions: [] };
  if (fair.round === 2) return { ...fair, rule: { kind: "highest" }, planes: waiting(tens(rng), false), questions: [] };
  const questions = lastRound(rng);
  return { ...fair, need: questions.length, ...questions[0], questions };
}

/** The place of the plane that is asked for. */
export function rightPlane({ planes, rule }: Pick<HighLowState, "planes" | "rule">): number {
  const up = planes.flatMap((p, i) => (p.landed ? [] : [{ n: p.n, i }]));
  const right =
    rule.kind === "between"
      ? up.find((p) => p.n > rule.low && p.n < rule.high)
      : up.reduce<(typeof up)[number] | undefined>((best, p) => (!best || (rule.kind === "lowest" ? p.n < best.n : p.n > best.n) ? p : best), undefined);
  return right?.i ?? -1;
}

/** Once the right one is lit, all of them fly as high as their numbers. */
const allShown = (state: HighLowState): HighLowState => (state.lit && state.planes.some((p) => !p.shown) ? { ...state, planes: state.planes.map((p) => ({ ...p, shown: true })) } : state);

export function tickHighLow(state: HighLowState, now: number): Played {
  // Where the same planes go on, the next one may be called while the last one still comes down.
  const lands = state.questions.length > 0 && state.phase === "rest" && state.played - state.called < SKY_HIGH.landing;
  const { state: went, events } = tickFair<HighLowState, HighLowEvent>(state, now, lands, (s, first) => ({ type: "ask", rule: s.rule, waiting: s.planes.filter((p) => !p.landed).length, first }), (s) => ({ ...s, ...s.questions[s.right] }));
  const s = allShown(went);
  // The place in front of the child may be empty by now.
  return { state: s.phase === "play" && s.planes[s.pick].landed ? { ...s, pick: s.planes.findIndex((p) => !p.landed) } : s, events };
}

/** The plane in that place is called down. */
export function callPlane(state: HighLowState, place: number): Played {
  const plane = state.planes[place];
  if (state.phase !== "play" || !plane || plane.landed) return { state, events: [] };
  const right = rightPlane(state);
  const events: HighLowEvent[] = [{ type: "call", n: plane.n }];
  const become = (as: Partial<WaitingPlane>): HighLowState => ({ ...state, pick: place, planes: state.planes.map((p, i) => (i === place ? { ...p, ...as } : p)) });
  if (place === right) {
    const done = turnDone({ ...become({ shown: true, landed: true }), called: state.played });
    return { state: done, events: [...events, { type: "land", n: plane.n, rule: state.rule, left: done.need - done.right }] };
  }
  const { state: on, events: more } = tried(become({ shown: true }));
  return { state: allShown(on), events: [...events, { type: "other", n: plane.n, rule: state.rule, look: state.planes[right].n < plane.n ? "lower" : "higher" }, ...more] };
}

/** The next plane that still waits, that way along the row, or the same one at the end. */
function along({ planes, pick: from }: HighLowState, way: 1 | -1): number {
  for (let i = from + way; i >= 0 && i < planes.length; i += way) if (!planes[i].landed) return i;
  return from;
}

/** The buttons: along the row, and the big one to call the plane that is picked out. */
export function pressHighLow(state: HighLowState, press: QuayPress): Played {
  if (state.phase !== "play" || press === "up" || press === "down") return { state, events: [] };
  if (press === "go") return callPlane(state, state.pick);
  const to = along(state, press === "right" ? 1 : -1);
  return { state: to === state.pick ? state : { ...stirred(state), pick: to }, events: [] };
}

/** The next step, once help is lit: along to the right plane, and call it. */
export function highLowHelp(state: HighLowState): { press: QuayPress; plane: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const plane = rightPlane(state);
  return { press: state.pick < plane ? "right" : state.pick > plane ? "left" : "go", plane };
}

// ---------------------------------------------------------------------------
// Who flies
// ---------------------------------------------------------------------------

/** Everybody but Yasmin, who calls them from the tower. */
const FLYERS: readonly NpcId[] = AIRFIELD_FRIENDS.filter((id) => id !== "yasmin");

/** Which question of the last round the planes in the air belong to: the last one that was answered, till the next is asked. In the other rounds the same planes go on. */
export const turnOf = ({ questions, right, phase }: Pick<HighLowState, "questions" | "right" | "phase">): number => (questions.length === 0 ? 0 : clamp(phase === "play" ? right : right - 1, 0, questions.length - 1));

/** Who flies the planes, from the left. With every four new ones it is somebody else in every place. */
export function crewOf(state: Pick<HighLowState, "questions" | "right" | "phase" | "seed" | "round" | "planes">): NpcId[] {
  const all = shuffle(createRng(state.seed * 53 + state.round), FLYERS);
  const first = turnOf(state) * state.planes.length;
  return state.planes.map((_, i) => all[(first + i) % all.length]);
}
