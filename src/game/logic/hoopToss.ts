/**
 * Hoop Toss at Lantern Fair, with Tulip.
 *
 * Four pegs are worth 2, 3, 5 and 10. Tulip names a number, and Milo throws
 * hoops until the pegs they are on make it exactly. In the first round it takes
 * as many hoops as he likes; in the second just three; in the last he makes a
 * number, and then the same number another way.
 *
 * Every hoop lands on the peg it is thrown at: there is no luck in it, and
 * nothing to win but the number. When the hoops come to more than they should,
 * Tulip says by how much, and the last one is taken back. After two such tries,
 * or a quiet while, the next peg lights up.
 */
import { createRng, pick } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, movedPick, stirred, tried, turnDone, type QuayPress } from "./quayGame";

export const PEGS = [2, 3, 5, 10] as const;

export const HOOPS = {
  turns: [3, 3, 4],
  /** How long a hoop is in the air. */
  flight: 0.75,
  /** The hoops of the second round. */
  three: 3,
  /** The most that can ever be on the pegs at once. */
  most: 9,
} as const;

/** The numbers asked for, turn by turn. In the last round each has more than two ways to it. */
const TOTALS: readonly (readonly (readonly number[])[])[] = [
  [
    [6, 7, 8, 9, 12, 13],
    [11, 12, 13, 14, 15],
    [14, 16, 17, 18],
  ],
  [
    [10, 11, 12, 13],
    [9, 14, 15, 16],
    [17, 18, 20],
  ],
  [
    [8, 9, 11],
    [12, 13, 14, 15, 16],
  ],
];

export const hoopTotal = (pegs: readonly number[]): number => pegs.reduce((sum, peg) => sum + peg, 0);
const inOrder = (pegs: readonly number[]): string => [...pegs].sort((a, b) => a - b).join();

/**
 * The hoops that make `total`, as few as there can be, the biggest peg first:
 * just `count` of them when that is set, and never the ones `not` allows not.
 * Null when there is no way.
 */
function wayTo(total: number, most: number, count: number | null, not: (pegs: readonly number[]) => boolean): number[] | null {
  let ways: number[][] = [[]];
  for (let hoops = 0; hoops <= most; hoops++) {
    if (count === null || hoops === count) {
      const done = ways.find((pegs) => hoopTotal(pegs) === total && !not(pegs));
      if (done) return done;
    }
    // One hoop more, on no bigger a peg than the last: every handful of hoops comes up once.
    ways = ways.flatMap((pegs) => [...PEGS].reverse().filter((peg) => peg <= (pegs[pegs.length - 1] ?? Infinity) && hoopTotal(pegs) + peg <= total).map((peg) => [...pegs, peg]));
  }
  return null;
}

/** The fewest hoops that make a number; null when none do. */
export const fewestHoops = (total: number): number | null => (total < 0 ? null : (wayTo(total, HOOPS.most, null, () => false)?.length ?? null));

export interface HoopState extends FairState {
  total: number;
  /** The pegs the hoops are on, in the order they were thrown. What is picked out is the peg to throw at. */
  over: readonly number[];
  flying: { since: number; peg: number } | null;
  /** When the same number is asked for again: how it was made the first time. */
  before: readonly number[] | null;
  dealt: readonly number[];
  /** Whether a hoop was refused since the last one was taken back: then the button that takes one back is lit. */
  refused: boolean;
}

export type HoopEvent =
  | { type: "ask"; round: number; first: boolean; total: number; again: boolean }
  | { type: "throw"; peg: number }
  | { type: "land"; peg: number; sum: number; left: number }
  | { type: "take"; peg: number; sum: number }
  /** What cannot be done just now: throw when the hoops are over the number, or make it already, or three are on; take one back when none is on. */
  | { type: "nudge"; why: "over" | "there" | "three" | "empty" }
  /** The hoops come to more than they should, by so many. */
  | { type: "over"; sum: number; by: number }
  /** Three are on, and they come to less. */
  | { type: "short"; sum: number; by: number }
  /** The number is there, but not with three hoops. */
  | { type: "count"; hoops: number }
  /** The number is there, but the same way as before. */
  | { type: "same"; pegs: readonly number[] }
  | { type: "right"; pegs: readonly number[]; total: number; right: number; need: number }
  | FairEvent;

type Played = { state: HoopState; events: HoopEvent[] };

function deal(state: HoopState): HoopState {
  if (state.round === 3 && state.right % 2 === 1) return { ...state, before: state.over, over: [], flying: null };
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const turn = state.round === 3 ? state.right / 2 : state.right;
  const total = pick(rng, TOTALS[state.round - 1][turn].filter((n) => !state.dealt.includes(n)));
  return { ...state, total, over: [], flying: null, before: null, dealt: [...state.dealt, total] };
}

export function startHoops(round: number, seed: number, now: number): HoopState {
  const fair = newFair(round, seed, now, 0);
  return deal({ ...fair, need: HOOPS.turns[fair.round - 1], total: 0, over: [], flying: null, before: null, dealt: [], refused: false });
}

/** Whether the game is waiting for the child. */
export const hoopsFree = (state: HoopState): boolean => state.phase === "play" && !state.flying;

export function tickHoops(state: HoopState, now: number): Played {
  const step = tickFair<HoopState, HoopEvent>(state, now, state.flying !== null, (s, first) => ({ type: "ask", round: s.round, first, total: s.total, again: s.before !== null }), deal);
  const events: HoopEvent[] = step.events;
  let s = step.state;
  if (!s.flying || s.played - s.flying.since < HOOPS.flight) return { state: s, events };
  const { peg } = s.flying;
  s = { ...stirred(s), flying: null, over: [...s.over, peg] };
  const sum = hoopTotal(s.over);
  events.push({ type: "land", peg, sum, left: Math.max(0, s.total - sum) });
  const three = s.round === 2;
  if (sum === s.total) {
    if (three && s.over.length < HOOPS.three) events.push({ type: "count", hoops: s.over.length });
    else if (s.before && inOrder(s.before) === inOrder(s.over)) events.push({ type: "same", pegs: s.over });
    else {
      s = turnDone(s);
      events.push({ type: "right", pegs: s.over, total: s.total, right: s.right, need: s.need });
      return { state: s, events };
    }
  } else if (sum > s.total) events.push({ type: "over", sum, by: sum - s.total });
  else if (three && s.over.length === HOOPS.three) events.push({ type: "short", sum, by: s.total - sum });
  else return { state: s, events };
  const again = tried(s);
  return { state: again.state, events: [...events, ...again.events] };
}

/** What keeps another hoop from being tossed, so that one has to be taken back first: they come to too many, or to the number already, or three are on where it is to be three. */
export function tossStop(state: Pick<HoopState, "over" | "total" | "round">): "over" | "there" | "three" | null {
  const sum = hoopTotal(state.over);
  if (sum >= state.total) return sum === state.total ? "there" : "over";
  return state.round === 2 && state.over.length >= HOOPS.three ? "three" : null;
}

/** A hoop thrown at a peg. */
export function throwHoop(state: HoopState, peg: number): Played {
  if (!hoopsFree(state) || !PEGS.some((p) => p === peg)) return { state, events: [] };
  const why = tossStop(state);
  if (why) return { state: { ...stirred(state), refused: true }, events: [{ type: "nudge", why }] };
  return { state: { ...stirred(state), flying: { since: state.played, peg } }, events: [{ type: "throw", peg }] };
}

/** The last hoop taken back. */
export function takeHoop(state: HoopState): Played {
  if (!hoopsFree(state)) return { state, events: [] };
  if (state.over.length === 0) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  const over = state.over.slice(0, -1);
  return { state: { ...stirred(state), over, refused: false }, events: [{ type: "take", peg: state.over[over.length], sum: hoopTotal(over) }] };
}

/** The buttons: along the pegs, a throw at the one picked out, and the last hoop back. */
export function pressHoops(state: HoopState, press: QuayPress): Played {
  if (!hoopsFree(state)) return { state, events: [] };
  if (press === "left" || press === "right") return { state: movedPick(state, press, PEGS.length), events: [] };
  return press === "down" ? takeHoop(state) : throwHoop(state, PEGS[state.pick]);
}

/** A touch on a peg, counted from 0. */
export function tapHoops(state: HoopState, place: number): Played {
  if (!hoopsFree(state) || !(place in PEGS)) return { state, events: [] };
  return throwHoop({ ...state, pick: place }, PEGS[place]);
}

/** The next step, once help is lit: a peg to throw at, or one hoop back when no more hoops can make it right. */
export function hoopHelp(state: HoopState): { do: "throw"; peg: number } | { do: "take" } | null {
  if (!state.lit || !hoopsFree(state)) return null;
  const { over, total, round, before } = state;
  const count = round === 2 ? HOOPS.three - over.length : null;
  const same = before && inOrder(before);
  const on = wayTo(total - hoopTotal(over), HOOPS.most - over.length, count, (pegs) => same !== null && inOrder([...over, ...pegs]) === same);
  return on && on.length > 0 ? { do: "throw", peg: on[0] } : { do: "take" };
}
