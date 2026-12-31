/**
 * Petal Cake, at Barnaby's table among the tall flowers: halves and quarters,
 * as fair shares.
 *
 * In the first round the child slides the cutter along a cake, a round one, a
 * square one and one like a leaf, and cuts it into two halves. In the second
 * the cake is in halves already, and the child turns the cutter for the cut
 * that makes four quarters. In the third round it is served: one quarter, two
 * quarters, which is a half, or three.
 *
 * Parts that are not the same size are laid side by side for the child to
 * see which is bigger, and then the cake is whole again: there is always
 * more cake. After two tries, or a long quiet while, a button lights up.
 */
import { createRng, pick, randInt, shuffle } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played. */
export const SLICING = {
  /** The places the cutter stops at, along the cake. */
  stops: 5,
  /** The turns the cutter can make for the second cut, in degrees from the first; a quarter turn makes four equal parts. */
  angles: [30, 60, 90, 120, 150],
  shapes: ["round", "square", "leaf"],
  asks: 3,
  /** The parts of a cake that is served. */
  parts: 4,
  /** How long the parts lie side by side before the next cake, and the cheer. */
  show: 2.4,
  cheer: 2.4,
  glowAfter: 2,
  glowTime: WAIT.help,
} as const;

export type CakeShape = (typeof SLICING.shapes)[number];
export type SlicePhase = "set" | "show" | "finish" | "done";

export interface SliceState {
  phase: SlicePhase;
  round: number;
  seed: number;
  time: number;
  played: number;
  since: number;
  shape: CakeShape;
  /** The stop that is over the middle of the cake in the first round, the turn that makes quarters in the second, or the quarters asked for in the third. */
  want: number;
  /** Where the cutter is: its stop, its turn as a place in the list of angles, or the quarters on the plate. */
  at: number;
  /** The shapes, middles or shares still to come this round. */
  order: readonly number[];
  good: boolean;
  tries: number;
  right: number;
  need: number;
  said: boolean;
  lit: boolean;
}

export type SlicePress = "left" | "right" | "up" | "down" | "go";

export type SliceEvent =
  /** A new cake; `want` is the quarters asked for in the third round. */
  | { type: "ask"; round: number; shape: CakeShape; want: number; first: boolean }
  /** The cutter moved, or the quarters on the plate changed. */
  | { type: "set"; at: number }
  | { type: "nudge" }
  | { type: "cut" }
  | { type: "right"; round: number; want: number; right: number; need: number }
  /** Parts that are not the same, and which side is the bigger; or a plate with other than was asked for. */
  | { type: "other"; round: number; bigger: "left" | "right" | null; at: number; want: number }
  | { type: "glow"; press: SlicePress }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: SliceState; events: SliceEvent[] };

const MAX_GAP = 0.1;
const SPREAD = 7919;
/** The place in the list of angles that makes four equal parts. */
const QUARTER_TURN = SLICING.angles.indexOf(90);

/** The `n`th cake of a round: its shape, what makes it fair, and where the cutter starts, which is never there already. */
function dealt(round: number, seed: number, n: number, order: readonly number[]): Pick<SliceState, "shape" | "want" | "at"> {
  const rng = createRng(seed + (n + 1) * SPREAD);
  if (round === 1) {
    // The cake is put down a little to one side or the other, so the middle has to be looked for.
    const want = randInt(rng, 1, SLICING.stops - 2);
    return { shape: SLICING.shapes[order[n]], want, at: want <= 2 ? SLICING.stops - 1 : 0 };
  }
  if (round === 2) return { shape: "round", want: QUARTER_TURN, at: pick(rng, [0, SLICING.angles.length - 1]) };
  return { shape: "round", want: order[n], at: 0 };
}

/** A round of Petal Cake. A round there is none of is played as the nearest there is. */
export function startSlicing(round: number, seed: number, now: number): SliceState {
  const at = Math.max(1, Math.min(3, round));
  // The first round has each shape once, and the third asks for one, two and three quarters.
  const order = shuffle(createRng(seed), at === 3 ? [1, 2, 3] : [0, 1, 2]);
  return {
    phase: "set",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    ...dealt(at, seed, 0, order),
    order,
    good: false,
    tries: 0,
    right: 0,
    need: SLICING.asks,
    said: false,
    lit: false,
  };
}

const askEvent = (s: SliceState, first: boolean): SliceEvent => ({ type: "ask", round: s.round, shape: s.shape, want: s.want, first });

/** The game a moment on. The first tick tells of the first cake. */
export function tickSlicing(state: SliceState, now: number): Played {
  const events: SliceEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push(askEvent(s, true));
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(s: SliceState, events: SliceEvent[]): SliceState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "set":
      return waited < SLICING.glowTime ? s : lights(s, events);
    case "show": {
      if (waited < SLICING.show) return s;
      if (!s.good) {
        const again: SliceState = { ...s, phase: "set", since: s.played };
        return again.tries >= SLICING.glowAfter ? lights(again, events) : again;
      }
      const next: SliceState = { ...s, ...dealt(s.round, s.seed, s.right, s.order), phase: "set", since: s.played, good: false, tries: 0 };
      events.push(askEvent(next, false));
      return next;
    }
    case "finish":
      if (waited < SLICING.cheer) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    default:
      return s;
  }
}

/** The button that brings the cutter or the plate nearer to what is fair, or Cut (or Serve) once it is. */
export function sliceToward(s: Pick<SliceState, "round" | "at" | "want">): SlicePress {
  if (s.at === s.want) return "go";
  if (s.round === 3) return s.at < s.want ? "up" : "down";
  return s.at < s.want ? "right" : "left";
}

function lights(s: SliceState, events: SliceEvent[]): SliceState {
  if (s.lit) return s;
  events.push({ type: "glow", press: sliceToward(s) });
  return { ...s, lit: true };
}

/** The button lit to help, or null. */
export function sliceGlow(s: SliceState): SlicePress | null {
  return s.lit && s.phase === "set" ? sliceToward(s) : null;
}

/** The side whose part is the bigger one for a cut that is not in the middle: a cutter to the right of the middle leaves more on the left. */
const biggerSide = (s: SliceState) => (s.at > s.want ? "left" : "right");

/**
 * A button pressed: left and right slide the cutter or turn it, up and down
 * put a quarter on the plate or take one off, and go cuts, or serves. While
 * the parts lie side by side a press does nothing.
 */
export function pressSlicing(state: SliceState, press: SlicePress): Played {
  if (state.phase !== "set") return { state, events: [] };
  const s: SliceState = { ...state, since: state.played };
  if (press === "go") {
    const cut: SliceEvent[] = s.round === 3 ? [] : [{ type: "cut" }];
    if (s.at !== s.want) {
      const other: SliceEvent = { type: "other", round: s.round, bigger: s.round === 1 ? biggerSide(s) : null, at: s.at, want: s.want };
      return { state: { ...s, phase: "show", good: false, tries: s.tries + 1 }, events: [...cut, other] };
    }
    const right = s.right + 1;
    const events: SliceEvent[] = [...cut, { type: "right", round: s.round, want: s.want, right, need: s.need }];
    if (right < s.need) return { state: { ...s, right, good: true, phase: "show", lit: false }, events };
    events.push({ type: "finish" });
    return { state: { ...s, right, good: true, phase: "finish", lit: false }, events };
  }
  const more = s.round === 3 ? "up" : "right";
  const less = s.round === 3 ? "down" : "left";
  if (press !== more && press !== less) return { state, events: [] };
  const last = s.round === 3 ? SLICING.parts : (s.round === 1 ? SLICING.stops : SLICING.angles.length) - 1;
  const at = s.at + (press === more ? 1 : -1);
  if (at < 0 || at > last) return { state: s, events: [{ type: "nudge" }] };
  return { state: { ...s, at }, events: [{ type: "set", at }] };
}
