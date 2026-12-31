/**
 * Weighbridge of Builder's Town, in the yard by the big balance.
 *
 * Mabel puts a load on one plate of the balance, and the other holds a little
 * truck. Up loads a small brick into the truck and Down takes one out, and the
 * heavier side goes down; when the two weigh the same the beam comes level,
 * rests a moment, and Mabel brings her next load. The truck keeps its bricks
 * from one load to the next, so each new load is heavier or lighter than what
 * it holds, and the child adds or takes off until the scale is level again.
 * Three loads make a round: in the first, one to five bricks to count; in the
 * second, a sack weighing four to eight; and in the third, two to four big
 * blocks, each as heavy as two small bricks.
 *
 * Nothing hurries the child, and nothing is lost. Down with the truck empty, or Up with
 * it full, only nudges; and after six presses without the scale coming level,
 * or a long while without a press, the button that brings it level lights up.
 */
import { createRng, pick, type Rng } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played, in bricks and seconds. */
export const WEIGHING = {
  /**
   * Each round's loads: how many small bricks a load weighs, from the first
   * number to the second; or, in the last round, how many big blocks it is,
   * each of two bricks. `show` is how the load looks on Mabel's plate.
   */
  rounds: [
    { weight: [1, 5], show: "bricks" },
    { weight: [4, 8], show: "sack" },
    { blocks: [2, 4], show: "blocks" },
  ],
  /** Loads balanced that finish a round. */
  loads: 3,
  /** The most bricks the truck holds. */
  most: 12,
  /** How long the beam swings after a brick goes in or comes out, and how long it rests level before the next load. */
  swing: 0.6,
  rest: 1.6,
  /** Presses without the scale coming level, and seconds without a press, that light the button that brings it level. */
  glowAfter: 6,
  glowTime: WAIT.help,
  /** How long the cheer lasts after the last load balances, before the game is done. */
  cheer: 2.4,
} as const;

/** Loading the truck, the scale resting level, and the cheer. */
export type WeighPhase = "load" | "level" | "finish" | "done";

/** The side of the beam that went down: Mabel's load on the left, the truck on the right; or neither. */
export type Side = "left" | "right" | "level";

/** How Mabel's load looks: bricks to count, a sack, or big blocks. */
export type LoadShow = "bricks" | "sack" | "blocks";

export interface WeighState {
  phase: WeighPhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the load came, a button was last pressed, or the scale balanced: the quiet spell, the rest and the cheer count from it. */
  since: number;
  /** Mabel's load, in small bricks, how it looks, and how many things it is: bricks, one sack, or big blocks. */
  weight: number;
  show: LoadShow;
  count: number;
  /** The bricks in the truck. */
  bricks: number;
  /** Presses since the load came. */
  presses: number;
  /** When the beam stops swinging, after a brick went in or came out. */
  busy: number;
  /** The weights of the loads brought so far this round, the one on the scale among them. */
  asked: readonly number[];
  /** Loads balanced, and the loads that finish the round. */
  right: number;
  need: number;
  /** Whether the first load has been told of. */
  said: boolean;
  /** Whether the button that brings the scale level is lit. */
  lit: boolean;
}

export type WeighPress = "up" | "down";

export type WeighEvent =
  /** Mabel's load is on the scale: `weight` bricks' worth, shown as `count` bricks, one sack or `count` big blocks. */
  | { type: "ask"; weight: number; show: LoadShow; count: number; first: boolean }
  /** A brick went into the truck, or came out of it, leaving `bricks` in it. */
  | { type: "add"; bricks: number }
  | { type: "take"; bricks: number }
  /** The beam swings with the heavier side down, or level. */
  | { type: "tip"; side: Side; bricks: number; weight: number }
  /** The scale has come level: `right` loads balanced of the `need`. */
  | { type: "balanced"; weight: number; right: number; need: number }
  /** Down with the truck empty, or Up with it full. */
  | { type: "nudge"; why: "empty" | "full" }
  | { type: "glow"; press: WeighPress }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: WeighState; events: WeighEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** Spreads the seeds of a round's loads apart. */
const SPREAD = 7919;

/** A whole number from the first of `range` to the second that is not among `not`. */
function fresh(rng: Rng, range: readonly [number, number], not: readonly number[]): number {
  const choices: number[] = [];
  for (let n = range[0]; n <= range[1]; n++) if (!not.includes(n)) choices.push(n);
  return pick(rng, choices);
}

/** The `n`th load of a round, counting from 0, dealt from the seed so that the same seed brings the same loads; never one brought already. */
function dealt(round: number, seed: number, n: number, asked: readonly number[]): Pick<WeighState, "weight" | "show" | "count"> {
  const rng = createRng(seed + n * SPREAD);
  const plan = WEIGHING.rounds[round - 1];
  if ("blocks" in plan) {
    const blocks = fresh(rng, plan.blocks, asked.map((weight) => weight / 2));
    return { weight: 2 * blocks, show: plan.show, count: blocks };
  }
  const weight = fresh(rng, plan.weight, asked);
  return { weight, show: plan.show, count: plan.show === "bricks" ? weight : 1 };
}

/** The side of the beam that goes down. */
export function heavier(state: Pick<WeighState, "weight" | "bricks">): Side {
  if (state.weight > state.bricks) return "left";
  return state.bricks > state.weight ? "right" : "level";
}

/** The button that brings the scale towards level. */
const toward = (state: Pick<WeighState, "weight" | "bricks">): WeighPress => (heavier(state) === "left" ? "up" : "down");

/** A round of Weighbridge: the truck empty, and Mabel's first load on the scale. A round there is none of is played as the nearest there is. */
export function startWeigh(round: number, seed: number, now: number): WeighState {
  const at = Math.max(1, Math.min(WEIGHING.rounds.length, round));
  const load = dealt(at, seed, 0, []);
  return {
    phase: "load",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    ...load,
    bricks: 0,
    presses: 0,
    busy: 0,
    asked: [load.weight],
    right: 0,
    need: WEIGHING.loads,
    said: false,
    lit: false,
  };
}

/** The game a moment on. The first tick tells of the first load. */
export function tickWeigh(state: WeighState, now: number): Played {
  const events: WeighEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", weight: s.weight, show: s.show, count: s.count, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(state: WeighState, events: WeighEvent[]): WeighState {
  switch (state.phase) {
    case "load":
      return settled(state, events);
    case "level":
      return rested(state, events);
    case "finish":
      return cheered(state, events);
    default:
      return state;
  }
}

/** The beam at rest: level, the load is balanced, and the last balanced finishes the round; otherwise, after a long while without a press, the way to level lights up. */
function settled(state: WeighState, events: WeighEvent[]): WeighState {
  if (state.played < state.busy) return state;
  if (heavier(state) !== "level") return state.played - state.since < WEIGHING.glowTime ? state : lights(state, events);
  const right = state.right + 1;
  events.push({ type: "balanced", weight: state.weight, right, need: state.need });
  const balanced: WeighState = { ...state, right, since: state.played, lit: false };
  if (right < state.need) return { ...balanced, phase: "level" };
  events.push({ type: "finish" });
  return { ...balanced, phase: "finish" };
}

/** The rest over: Mabel's next load, with the truck's bricks still in it. The presses and the glow count afresh. */
function rested(state: WeighState, events: WeighEvent[]): WeighState {
  if (state.played - state.since < WEIGHING.rest) return state;
  const load = dealt(state.round, state.seed, state.asked.length, state.asked);
  events.push({ type: "ask", ...load, first: false });
  return { ...state, ...load, phase: "load", since: state.played, presses: 0, asked: [...state.asked, load.weight] };
}

function cheered(state: WeighState, events: WeighEvent[]): WeighState {
  if (state.played - state.since < WEIGHING.cheer) return state;
  events.push({ type: "done", passed: true });
  return { ...state, phase: "done" };
}

/** The button that brings the scale level lit, unless it is lit already. */
function lights(state: WeighState, events: WeighEvent[]): WeighState {
  if (state.lit) return state;
  events.push({ type: "glow", press: toward(state) });
  return { ...state, lit: true };
}

/**
 * A button pressed. Up puts a brick into the truck and Down takes one out,
 * and the beam swings; with the truck full or empty it only nudges. Each
 * press counts towards the light, unless it brings the scale level. While the
 * beam swings, rests level or cheers, a press does nothing.
 */
export function pressWeigh(state: WeighState, press: WeighPress): Played {
  if (state.phase !== "load" || state.played < state.busy) return { state, events: [] };
  const pressed: WeighState = { ...state, presses: state.presses + 1, since: state.played };
  const events: WeighEvent[] = [];
  if (press === "down" ? state.bricks <= 0 : state.bricks >= WEIGHING.most) {
    events.push({ type: "nudge", why: press === "down" ? "empty" : "full" });
    return { state: counted(pressed, events), events };
  }
  const bricks = state.bricks + (press === "up" ? 1 : -1);
  const side = heavier({ weight: state.weight, bricks });
  events.push(press === "up" ? { type: "add", bricks } : { type: "take", bricks }, { type: "tip", side, bricks, weight: state.weight });
  const moved: WeighState = { ...pressed, bricks, busy: state.played + WEIGHING.swing };
  return { state: side === "level" ? moved : counted(moved, events), events };
}

/** Enough presses without the scale coming level light the button that brings it level. */
function counted(state: WeighState, events: WeighEvent[]): WeighState {
  return state.presses < WEIGHING.glowAfter ? state : lights(state, events);
}

/** How the round went: loads balanced, loads needed, and whether that was all of them. */
export function weighResult(state: WeighState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/**
 * The button lit while the way to level is lit: Up with Mabel's side heavier, Down with the truck's; none
 * once the beam swings level. The light goes out when the scale balances, so it is never on between loads.
 */
export function weighGlow(state: WeighState): WeighPress | null {
  if (!state.lit || heavier(state) === "level") return null;
  return toward(state);
}
