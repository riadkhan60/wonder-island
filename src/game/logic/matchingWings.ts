/**
 * Matching Wings, at Bert's painting board in the flowerpot village.
 *
 * One wing of a big paper butterfly is painted in squares, and the child
 * paints the other to match it across the middle: what is next to the body on
 * one side is next to the body on the other. The arrows move the brush from
 * square to square and Paint changes the colour under it, round and round
 * through the colours and back to plain; or a square is simply touched. When
 * the wings match, the butterfly flaps away by itself: nobody has to say that
 * they are done.
 *
 * Any square can be painted again as often as a child likes. After a good
 * many brush strokes, or a long quiet while, a square that does not match yet
 * lights up.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played. */
export const MIRRORING = {
  /** Each round's wing: its rows from the top, its columns out from the body, its colours, the squares painted, and the butterflies. */
  rounds: [
    { rows: 3, cols: 2, colors: 1, painted: [2, 4], wings: 3 },
    { rows: 3, cols: 3, colors: 2, painted: [4, 5], wings: 2 },
    { rows: 4, cols: 3, colors: 3, painted: [5, 7], wings: 2 },
  ],
  /** How long a butterfly takes to fly away, and the cheer. */
  flap: 2.6,
  cheer: 2.4,
  /** The light comes after this many strokes for each painted square, and a few more; and after this long without one. */
  strokes: 3,
  spare: 4,
  glowTime: WAIT.help,
} as const;

export type WingPhase = "paint" | "flap" | "finish" | "done";

export interface WingState {
  phase: WingPhase;
  round: number;
  seed: number;
  time: number;
  played: number;
  since: number;
  rows: number;
  cols: number;
  /** How many colours there are, besides plain. */
  colors: number;
  /**
   * Bert's wing and the child's, square by square, 0 for plain. Both count
   * from the top and from the body outwards, so the wings match when the two
   * lists are the same.
   */
  pattern: readonly number[];
  wing: readonly number[];
  /** The square under the brush. */
  at: number;
  strokes: number;
  flown: number;
  need: number;
  said: boolean;
  lit: boolean;
}

export type WingPress = "left" | "right" | "up" | "down" | "go";

export type WingEvent =
  | { type: "ask"; colors: number; first: boolean }
  | { type: "move"; cell: number }
  /** A square was painted, and whether it is now the same as the one across from it. */
  | { type: "paint"; cell: number; color: number; same: boolean }
  | { type: "match"; flown: number; need: number }
  | { type: "glow"; cell: number }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: WingState; events: WingEvent[] };

const MAX_GAP = 0.1;
const SPREAD = 7919;

/**
 * The `n`th wing of a round. Every colour is in it; it is not the same upside
 * down, nor the same with its columns turned about, so a wing painted the
 * wrong way round never matches by luck.
 */
export function wingPattern(round: number, seed: number, n: number): number[] {
  const plan = MIRRORING.rounds[round - 1];
  const cells = plan.rows * plan.cols;
  const rng = createRng(seed + n * SPREAD);
  for (;;) {
    const painted = randInt(rng, plan.painted[0], plan.painted[1]);
    const colors = Array.from({ length: cells }, (_, i) => (i < painted ? (i % plan.colors) + 1 : 0));
    const wing = shuffle(rng, colors);
    const turned = wing.map((_, i) => wing[Math.floor(i / plan.cols) * plan.cols + (plan.cols - 1 - (i % plan.cols))]);
    const upsideDown = wing.map((_, i) => wing[(plan.rows - 1 - Math.floor(i / plan.cols)) * plan.cols + (i % plan.cols)]);
    const same = (other: readonly number[]) => other.every((color, i) => color === wing[i]);
    if (!same(turned) && !same(upsideDown)) return wing;
  }
}

/** A round of Matching Wings. A round there is none of is played as the nearest there is. */
export function startWings(round: number, seed: number, now: number): WingState {
  const at = Math.max(1, Math.min(MIRRORING.rounds.length, round));
  const { rows, cols, colors, wings } = MIRRORING.rounds[at - 1];
  return {
    phase: "paint",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    rows,
    cols,
    colors,
    pattern: wingPattern(at, seed, 0),
    wing: Array.from({ length: rows * cols }, () => 0),
    at: 0,
    strokes: 0,
    flown: 0,
    need: wings,
    said: false,
    lit: false,
  };
}

/** The game a moment on. The first tick tells of the first butterfly. */
export function tickWings(state: WingState, now: number): Played {
  const events: WingEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", colors: s.colors, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(s: WingState, events: WingEvent[]): WingState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "paint":
      return waited < MIRRORING.glowTime ? s : lights(s, events);
    case "flap": {
      if (waited < MIRRORING.flap) return s;
      events.push({ type: "ask", colors: s.colors, first: false });
      return { ...s, phase: "paint", since: s.played, pattern: wingPattern(s.round, s.seed, s.flown), wing: s.wing.map(() => 0), at: 0, strokes: 0 };
    }
    case "finish":
      if (waited < MIRRORING.cheer) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    default:
      return s;
  }
}

/** The first square, from the top, that does not match yet; or -1. */
const unlike = (s: WingState) => s.pattern.findIndex((color, i) => s.wing[i] !== color);

function lights(s: WingState, events: WingEvent[]): WingState {
  if (s.lit) return s;
  events.push({ type: "glow", cell: unlike(s) });
  return { ...s, lit: true };
}

/** The square lit to help, or null. It moves on by itself as squares come to match. */
export function wingGlow(s: WingState): number | null {
  return s.lit && s.phase === "paint" ? unlike(s) : null;
}

function painted(state: WingState, cell: number): Played {
  const color = (state.wing[cell] + 1) % (state.colors + 1);
  const wing = state.wing.map((was, i) => (i === cell ? color : was));
  const s: WingState = { ...state, wing, at: cell, strokes: state.strokes + 1, since: state.played };
  const events: WingEvent[] = [{ type: "paint", cell, color, same: color === s.pattern[cell] }];
  if (unlike(s) >= 0) {
    const plenty = MIRRORING.strokes * s.pattern.filter((c) => c > 0).length + MIRRORING.spare;
    return { state: s.strokes < plenty ? s : lights(s, events), events };
  }
  const flown = s.flown + 1;
  events.push({ type: "match", flown, need: s.need });
  if (flown < s.need) return { state: { ...s, flown, phase: "flap", lit: false }, events };
  events.push({ type: "finish" });
  return { state: { ...s, flown, phase: "finish", lit: false }, events };
}

/** A square touched: painted the next colour. While a butterfly flies away nothing is painted. */
export function tapWings(state: WingState, cell: number): Played {
  if (state.phase !== "paint" || !Number.isInteger(cell) || cell < 0 || cell >= state.wing.length) return { state, events: [] };
  return painted(state, cell);
}

/**
 * An arrow moves the brush over the child's wing, which is the one on the
 * right, so right is out from the body; at an edge it stays. Paint paints the
 * square under it.
 */
export function pressWings(state: WingState, press: WingPress): Played {
  if (state.phase !== "paint") return { state, events: [] };
  if (press === "go") return painted(state, state.at);
  const row = Math.floor(state.at / state.cols);
  const col = state.at % state.cols;
  const toRow = Math.max(0, Math.min(state.rows - 1, row + (press === "down" ? 1 : press === "up" ? -1 : 0)));
  const toCol = Math.max(0, Math.min(state.cols - 1, col + (press === "right" ? 1 : press === "left" ? -1 : 0)));
  const at = toRow * state.cols + toCol;
  if (at === state.at) return { state, events: [] };
  return { state: { ...state, at, since: state.played }, events: [{ type: "move", cell: at }] };
}
