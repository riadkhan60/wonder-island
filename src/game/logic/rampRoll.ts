/**
 * Ramp Roll of Builder's Town, at Sprout's ramp in the yard.
 *
 * A barrel waits at the top of a ramp, and a cart waits out along the ground. Higher and Lower set the
 * ramp a notch at a time, and Let go sends the barrel down it and along the ground, slowing until it
 * stops: from each notch higher it rolls one step further, so the notch that matches the cart's stops the
 * barrel in it. A barrel that stops short or long rests where it stopped, then comes back up to the top,
 * and the ramp stays where the child set it. Three carts make a round: three notches in the first, with
 * the distances painted on the ground; five in the second, painted too; and five in the third, unpainted.
 *
 * Nothing hurries the child, and nothing is lost. After three barrels that miss one cart, or a long while
 * without a press, the button that brings the barrel to the cart lights up: Higher or Lower, or Let go
 * once the ramp is set right.
 */
import { createRng, pick } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played, in notches, metres and seconds. */
export const ROLLING = {
  /** Each round's notches, and whether the distances they roll to are painted on the ground. */
  rounds: [
    { notches: 3, marks: true },
    { notches: 5, marks: true },
    { notches: 5, marks: false },
  ],
  /** Carts hit that finish a round. */
  targets: 3,
  /** How far along the ground the barrel rolls from the lowest notch, and how much further from each notch higher. */
  first: 4,
  step: 3,
  /** How long the ramp is, and how fast the barrel leaves its foot from the lowest notch. */
  ramp: 2.4,
  speed: 5,
  /** How long the barrel takes to come back up to the top, after resting where it stopped. */
  back: 1.6,
  rest: 1.2,
  /** Misses at one cart, and seconds without a press, that light the button that brings the barrel to it. */
  glowAfter: 3,
  glowTime: WAIT.help,
  /** How long the cheer lasts after the last cart is hit, before the game is done. */
  cheer: 2.4,
} as const;

/** Setting the ramp, the barrel rolling, the barrel resting and coming back, and the cheer. */
export type RollPhase = "set" | "roll" | "back" | "finish" | "done";

export interface RollState {
  phase: RollPhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the barrel was let go, stopped or came back, or a button was last pressed: the roll, the way back, the quiet spell and the cheer count from it. */
  since: number;
  /** The notch the ramp is set at, and the notch whose distance the cart stands at. */
  notch: number;
  target: number;
  /** The targets asked so far this round, the one the cart stands at among them. */
  asked: readonly number[];
  /** The notch the barrel was last let go from: none before the first. */
  rolled: number;
  /** Barrels that missed the cart since it was last hit. */
  misses: number;
  /** Carts hit, and the carts that finish the round. */
  right: number;
  need: number;
  /** Whether the first target has been told of. */
  said: boolean;
  /** Whether the button that brings the barrel to the cart is lit. */
  lit: boolean;
}

export type RollPress = "up" | "down" | "go";

export type RollEvent =
  /** The cart stands at a target's distance. */
  | { type: "ask"; target: number; first: boolean }
  /** The ramp set a notch higher or lower. */
  | { type: "set"; notch: number }
  /** The barrel let go from a notch. */
  | { type: "roll"; notch: number }
  /** The barrel stopped: in the cart, or short or long of it by `by` notches. */
  | { type: "stop"; hit: boolean; short: boolean; by: number }
  | { type: "hit"; right: number; need: number }
  /** Higher at the top notch, or Lower at the bottom. */
  | { type: "nudge"; why: "top" | "bottom" }
  /** The button that brings the barrel to the cart lit: Let go once the ramp is right. */
  | { type: "glow"; press: RollPress }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: RollState; events: RollEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** Spreads the seeds of a round's targets apart. */
const SPREAD = 7919;

/** How hard the ground slows a rolling barrel, the same from every notch: just enough that, leaving the ramp from the lowest notch at `speed`, it stops `first` along. */
const SLOWING = (ROLLING.speed * ROLLING.speed) / (2 * ROLLING.first);

/** How far along the ground the barrel rolls from a notch. */
export function rollDistance(notch: number): number {
  return ROLLING.first + ROLLING.step * (notch - 1);
}

/** How fast the barrel leaves the foot of the ramp from a notch: just fast enough to roll its distance. */
const footSpeed = (notch: number) => Math.sqrt(2 * SLOWING * rollDistance(notch));

/** Seconds down the ramp from a notch, speeding up evenly, and then along the ground, slowing evenly. */
const downTime = (notch: number) => (2 * ROLLING.ramp) / footSpeed(notch);
const alongTime = (notch: number) => footSpeed(notch) / SLOWING;

/**
 * Where a barrel let go from a notch is, `t` seconds on and still rolling: on the ramp, how far short of
 * its foot; on the ground, how far past it. Once it stops, the game has it at its distance exactly.
 */
function rolledTo(notch: number, t: number): number {
  const speed = footSpeed(notch);
  const down = downTime(notch);
  if (t < down) return -ROLLING.ramp + (speed * t * t) / (2 * down);
  const on = t - down;
  return speed * on - (SLOWING * on * on) / 2;
}

/** The `n`th target of a round, counting from 0, dealt from the seed so that the same seed brings the same targets; never one asked already. */
function dealt(round: number, seed: number, n: number, asked: readonly number[]): number {
  const choices: number[] = [];
  for (let notch = 1; notch <= ROLLING.rounds[round - 1].notches; notch++) if (!asked.includes(notch)) choices.push(notch);
  return pick(createRng(seed + n * SPREAD), choices);
}

/** The button that brings the barrel to the cart: Higher or Lower, or Let go once the ramp is right. */
function toward(state: Pick<RollState, "notch" | "target">): RollPress {
  if (state.notch < state.target) return "up";
  return state.notch > state.target ? "down" : "go";
}

/** A round of Ramp Roll: the ramp at its lowest notch, and the cart at the first target. A round there is none of is played as the nearest there is. */
export function startRoll(round: number, seed: number, now: number): RollState {
  const at = Math.max(1, Math.min(ROLLING.rounds.length, round));
  const target = dealt(at, seed, 0, []);
  return {
    phase: "set",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    notch: 1,
    target,
    asked: [target],
    rolled: 0,
    misses: 0,
    right: 0,
    need: ROLLING.targets,
    said: false,
    lit: false,
  };
}

/** The game a moment on. The first tick tells of the first target. */
export function tickRoll(state: RollState, now: number): Played {
  const events: RollEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", target: s.target, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(state: RollState, events: RollEvent[]): RollState {
  switch (state.phase) {
    case "set":
      return state.played - state.since < ROLLING.glowTime ? state : lights(state, events);
    case "roll":
      return stopped(state, events);
    case "back":
      return returned(state, events);
    case "finish":
      return cheered(state, events);
    default:
      return state;
  }
}

/** The barrel at a stop: in the cart, and the last cart finishes the round; or short or long of it. */
function stopped(state: RollState, events: RollEvent[]): RollState {
  if (state.played - state.since < downTime(state.rolled) + alongTime(state.rolled)) return state;
  const hit = state.rolled === state.target;
  events.push({ type: "stop", hit, short: state.rolled < state.target, by: Math.abs(state.rolled - state.target) });
  if (!hit) return { ...state, phase: "back", since: state.played, misses: state.misses + 1 };
  const right = state.right + 1;
  events.push({ type: "hit", right, need: state.need });
  const hitting: RollState = { ...state, right, since: state.played, misses: 0, lit: false };
  if (right < state.need) return { ...hitting, phase: "back" };
  events.push({ type: "finish" });
  return { ...hitting, phase: "finish" };
}

/** The barrel back at the top of the ramp: after a hit, the cart goes to the next target; after enough misses, the way to it lights up. */
function returned(state: RollState, events: RollEvent[]): RollState {
  if (state.played - state.since < ROLLING.rest + ROLLING.back) return state;
  const ready: RollState = { ...state, phase: "set", since: state.played };
  if (state.rolled === state.target) {
    const target = dealt(state.round, state.seed, state.asked.length, state.asked);
    events.push({ type: "ask", target, first: false });
    return { ...ready, target, asked: [...state.asked, target] };
  }
  return state.misses < ROLLING.glowAfter ? ready : lights(ready, events);
}

function cheered(state: RollState, events: RollEvent[]): RollState {
  if (state.played - state.since < ROLLING.cheer) return state;
  events.push({ type: "done", passed: true });
  return { ...state, phase: "done" };
}

/** The button that brings the barrel to the cart lit, unless it is lit already. */
function lights(state: RollState, events: RollEvent[]): RollState {
  if (state.lit) return state;
  events.push({ type: "glow", press: toward(state) });
  return { ...state, lit: true };
}

/**
 * A button pressed. Higher and Lower move the ramp a notch, with a nudge at the top or the bottom, and
 * Let go sends the barrel rolling. While the barrel rolls, rests or comes back, and during the cheer, a
 * press does nothing.
 */
export function pressRoll(state: RollState, press: RollPress): Played {
  if (state.phase !== "set") return { state, events: [] };
  const pressed: RollState = { ...state, since: state.played };
  if (press === "go") return { state: { ...pressed, phase: "roll", rolled: state.notch }, events: [{ type: "roll", notch: state.notch }] };
  const notch = state.notch + (press === "up" ? 1 : -1);
  if (notch < 1 || notch > ROLLING.rounds[state.round - 1].notches) {
    return { state: pressed, events: [{ type: "nudge", why: press === "up" ? "top" : "bottom" }] };
  }
  return { state: { ...pressed, notch }, events: [{ type: "set", notch }] };
}

/**
 * Where the barrel is: `along` is how far past the foot of the ramp it is along the ground, or, on the
 * ramp, how far short of the foot (the top is `-ROLLING.ramp`); `turn` is how far its rim has rolled, in
 * metres, which over the barrel's radius is the angle it has turned. It rolls back as it comes back up.
 */
export function barrelAt(state: RollState): { along: number; turn: number } {
  const along = barrelAlong(state);
  return { along, turn: along + ROLLING.ramp };
}

function barrelAlong(state: RollState): number {
  const t = state.played - state.since;
  switch (state.phase) {
    case "roll":
      return rolledTo(state.rolled, t);
    case "back": {
      const stop = rollDistance(state.rolled);
      if (t <= ROLLING.rest) return stop;
      // Eased all the way to the top: the share of the way left falls to exactly 0 there and never below it, so the barrel stops at the top, not a hair past it.
      const home = Math.min(1, (t - ROLLING.rest) / ROLLING.back);
      return -ROLLING.ramp + (stop + ROLLING.ramp) * (1 - home * home * (3 - 2 * home));
    }
    case "finish":
    case "done":
      return rollDistance(state.rolled);
    default:
      return -ROLLING.ramp;
  }
}

/** How the round went: carts hit, carts needed, and whether that was all of them. */
export function rollResult(state: RollState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/** The button lit while the way to the cart is lit: Higher or Lower, or Let go once the ramp is right; none while the barrel is away from the top. */
export function rollGlow(state: RollState): RollPress | null {
  return state.lit && state.phase === "set" ? toward(state) : null;
}
