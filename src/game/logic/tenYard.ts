/**
 * Ten Truck Yard, with Pippa the Porcupine.
 *
 * A truck with some crates in it stands on the yard's front track, and four
 * more wait in the sidings, each with crates of its own. The child picks the
 * one that makes ten with it: Left and Right move along the sidings, and Go
 * rolls the truck out to be coupled on. The first round's crates can be
 * counted; in the second the trucks have numbers on; and in the last they
 * are to make twenty. A truck that does not make it rolls gently home again,
 * and Pippa says what the two of them came to.
 */
import { randInt, shuffle, type Rng } from "@/game/core/rng";
import { ROUND, dice, lasted, needsHelp, sinceTick, startClock, type RoundClock } from "./railRound";

export const YARD = {
  need: 4,
  sidings: 4,
  /** What the two trucks are to make in each round, and whether the crates are there to count or a number is on the truck. */
  goal: [10, 10, 20],
  crates: [true, false, false],
  /** How long a truck takes to roll out, or home again, and how long the pair stands before the next. */
  roll: 1.3,
  rest: 1.8,
} as const;

export type YardPhase = "choose" | "out" | "home" | "coupled" | "finish" | "done";
export type YardPress = "left" | "right" | "go";

export interface TenYardState extends RoundClock {
  phase: YardPhase;
  goal: number;
  /** What the truck on the front track holds, and what each truck in the sidings does, from the left. */
  front: number;
  trucks: readonly number[];
  /** The siding picked. */
  at: number;
  asked: readonly number[];
}

export type TenYardEvent =
  | { type: "ask"; front: number; goal: number; first: boolean }
  | { type: "move"; at: number; truck: number }
  /** Nothing further along on that side. */
  | { type: "nudge" }
  | { type: "roll"; truck: number }
  | { type: "right"; front: number; truck: number; goal: number; right: number; need: number }
  | { type: "slip"; front: number; truck: number; makes: number; goal: number }
  | { type: "glow"; at: number }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Yard = Pick<TenYardState, "goal" | "front" | "trucks">;

function dealt(round: number, seed: number, asked: readonly number[]): Yard {
  const rng: Rng = dice(seed, asked.length);
  const goal = YARD.goal[round - 1];
  let front: number;
  do front = goal - randInt(rng, 1, 9);
  while (asked.includes(front));
  const fits = goal - front;
  // Three others from one to nine, the nearest misses among them, so that a guess is not enough.
  const near = [fits - 1, fits + 1].filter((n) => n >= 1 && n <= 9);
  const rest = shuffle(rng, Array.from({ length: 9 }, (_, i) => i + 1).filter((n) => n !== fits && !near.includes(n)));
  return { goal, front, trucks: shuffle(rng, [fits, ...near, ...rest].slice(0, YARD.sidings)) };
}

export function startTenYard(round: number, seed: number, now: number): TenYardState {
  const clock = startClock(round, seed, now, YARD.need);
  const yard = dealt(clock.round, seed, []);
  return { ...clock, ...yard, phase: "choose", at: 0, asked: [yard.front] };
}

export function tickTenYard(state: TenYardState, now: number): { state: TenYardState; events: TenYardEvent[] } {
  const events: TenYardEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", front: s.front, goal: s.goal, first: true });
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

const fitting = (state: Yard): number => state.trucks.indexOf(state.goal - state.front);

function step(state: TenYardState, events: TenYardEvent[]): TenYardState {
  const { played } = state;
  switch (state.phase) {
    case "choose":
      if (!needsHelp(state)) return state;
      events.push({ type: "glow", at: fitting(state) });
      return { ...state, lit: true };
    case "out": {
      if (!lasted(state, YARD.roll)) return state;
      const { front, goal } = state;
      const truck = state.trucks[state.at];
      if (front + truck !== goal) {
        events.push({ type: "slip", front, truck, makes: front + truck, goal });
        return { ...state, phase: "home", since: played, slips: state.slips + 1 };
      }
      const right = state.right + 1;
      events.push({ type: "right", front, truck, goal, right, need: state.need });
      const on = { ...state, right, since: played, lit: false };
      if (right < state.need) return { ...on, phase: "coupled" };
      events.push({ type: "finish" });
      return { ...on, phase: "finish" };
    }
    case "home":
      // On to choosing in the same moment, so the help lights before the next press.
      return lasted(state, YARD.roll) ? step({ ...state, phase: "choose", since: played }, events) : state;
    case "coupled": {
      if (!lasted(state, YARD.rest)) return state;
      const yard = dealt(state.round, state.seed, state.asked);
      events.push({ type: "ask", front: yard.front, goal: yard.goal, first: false });
      return { ...state, ...yard, phase: "choose", at: 0, since: played, slips: 0, asked: [...state.asked, yard.front] };
    }
    case "finish":
      if (!lasted(state, ROUND.cheer)) return state;
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done" };
    default:
      return state;
  }
}

/** The siding lit, if the help is on. */
export const yardGlow = (state: TenYardState): number | null => (state.lit && state.phase === "choose" ? fitting(state) : null);

/** How far out of its siding the picked truck is: 0 at home, 1 up against the truck on the front track. */
export function truckOut(state: TenYardState): number {
  const share = Math.min(1, Math.max(0, (state.played - state.since) / YARD.roll));
  if (state.phase === "out") return share;
  if (state.phase === "home") return 1 - share;
  return state.phase === "choose" ? 0 : 1;
}

export function pressTenYard(state: TenYardState, press: YardPress): { state: TenYardState; events: TenYardEvent[] } {
  if (state.phase !== "choose") return { state, events: [] };
  const s = { ...state, since: state.played };
  if (press === "go") return { state: { ...s, phase: "out" }, events: [{ type: "roll", truck: s.trucks[s.at] }] };
  const at = s.at + (press === "right" ? 1 : -1);
  if (at < 0 || at >= s.trucks.length) return { state: s, events: [{ type: "nudge" }] };
  return { state: { ...s, at }, events: [{ type: "move", at, truck: s.trucks[at] }] };
}
