/**
 * Double Dew, on Ember's two leaves by the shady pond: doubles and halves.
 *
 * In the first round some drops lie on one leaf, and the child puts as many
 * on the other: up for a drop more, down for one less, and Shine to light
 * them all up and hear the double. In the second round the leaves are the
 * same already, and the child says how many drops there are on both. In the
 * third every drop is on one leaf: left and right roll a drop across until
 * each leaf has half of them.
 *
 * Leaves that are not the same are said to be just what they are, and
 * nothing is taken away. After two tries, or a long quiet while, a button
 * lights up to help.
 */
import { createRng, randInt, shuffle } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played, in drops and seconds. */
export const DOUBLING = {
  /** Drops on the first leaf in the first round and in the second; and how many there are to share out in the third, in pairs. */
  same: [1, 5],
  doubles: [2, 10],
  halves: [2, 8],
  /** The most drops a leaf holds. */
  most: 16,
  asks: 3,
  /** How long the leaves shine before the next ask, or before another try, and the cheer. */
  shine: 2,
  cheer: 2.4,
  glowAfter: 2,
  glowTime: WAIT.help,
} as const;

export type DewPhase = "set" | "shine" | "finish" | "done";

export interface DewState {
  phase: DewPhase;
  round: number;
  seed: number;
  time: number;
  played: number;
  since: number;
  /** Drops on the leaf that Ember filled, and on the other. */
  left: number;
  right: number;
  /** What is doubled, or what each leaf gets of the halves. */
  one: number;
  choices: readonly number[];
  tried: readonly number[];
  good: boolean;
  tries: number;
  asked: readonly number[];
  /** Asks done, and the asks of a round. */
  done: number;
  need: number;
  said: boolean;
  lit: boolean;
}

export type DewPress = "left" | "right" | "up" | "down" | "go";

export type DewEvent =
  /** The first leaf holds `left` drops; in the third round they are to be halved. */
  | { type: "ask"; round: number; left: number; first: boolean }
  /** A drop more or less, or one rolled across. */
  | { type: "drop"; way: "on" | "off" | "right" | "left"; left: number; right: number }
  | { type: "nudge"; why: "full" | "empty" }
  /** Both leaves the same: one leaf's drops, and both together. */
  | { type: "right"; one: number; both: number; done: number; need: number }
  | { type: "other"; left: number; right: number }
  | { type: "slip"; chosen: number; one: number }
  | { type: "glow"; press: DewPress | null; answer: number | null }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: DewState; events: DewEvent[] };

const MAX_GAP = 0.1;
const SPREAD = 7919;

function dealt(round: number, seed: number, n: number, asked: readonly number[]): Pick<DewState, "one" | "left" | "right" | "choices"> {
  const rng = createRng(seed + n * SPREAD);
  const range = [DOUBLING.same, DOUBLING.doubles, DOUBLING.halves][round - 1];
  let one = randInt(rng, range[0], range[1]);
  while (asked.includes(one)) one = one >= range[1] ? range[0] : one + 1;
  if (round === 1) return { one, left: one, right: 0, choices: [] };
  if (round === 3) return { one, left: 2 * one, right: 0, choices: [] };
  // One leaf counted alone, or one pair too many: never less than nothing, and never the same as the answer.
  const near = rng() < 0.5 && one > 2 ? 2 * one - 2 : 2 * one + 2;
  return { one, left: one, right: one, choices: shuffle(rng, [2 * one, one, near]) };
}

/** A round of Double Dew. A round there is none of is played as the nearest there is. */
export function startDoubling(round: number, seed: number, now: number): DewState {
  const at = Math.max(1, Math.min(3, round));
  const first = dealt(at, seed, 0, []);
  return {
    phase: "set",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    ...first,
    tried: [],
    good: false,
    tries: 0,
    asked: [first.one],
    done: 0,
    need: DOUBLING.asks,
    said: false,
    lit: false,
  };
}

/** The game a moment on. The first tick tells of the first ask. */
export function tickDoubling(state: DewState, now: number): Played {
  const events: DewEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", round: s.round, left: s.left, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(s: DewState, events: DewEvent[]): DewState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "set":
      return waited < DOUBLING.glowTime ? s : lights(s, events);
    case "shine": {
      if (waited < DOUBLING.shine) return s;
      if (!s.good) {
        const again: DewState = { ...s, phase: "set", since: s.played };
        return again.tries >= DOUBLING.glowAfter ? lights(again, events) : again;
      }
      const next = dealt(s.round, s.seed, s.asked.length, s.asked);
      events.push({ type: "ask", round: s.round, left: next.left, first: false });
      return { ...s, ...next, phase: "set", since: s.played, tried: [], good: false, tries: 0, asked: [...s.asked, next.one] };
    }
    case "finish":
      if (waited < DOUBLING.cheer) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    default:
      return s;
  }
}

/** The button that brings the leaves nearer to being the same, or Shine once they are. */
export function dewToward(s: Pick<DewState, "round" | "left" | "right">): DewPress {
  if (s.left === s.right) return "go";
  if (s.round === 3) return s.left > s.right ? "right" : "left";
  return s.right < s.left ? "up" : "down";
}

function lights(s: DewState, events: DewEvent[]): DewState {
  if (s.lit) return s;
  events.push(s.round === 2 ? { type: "glow", press: null, answer: 2 * s.one } : { type: "glow", press: dewToward(s), answer: null });
  return { ...s, lit: true };
}

/** What is lit to help: a button, or in the second round a number; or nothing. */
export function dewGlow(s: DewState): DewPress | number | null {
  if (!s.lit || s.phase !== "set") return null;
  return s.round === 2 ? 2 * s.one : dewToward(s);
}

/** Both leaves the same, told of; and the last of them finishes the round. */
function shines(s: DewState): Played {
  const done = s.done + 1;
  const events: DewEvent[] = [{ type: "right", one: s.one, both: 2 * s.one, done, need: s.need }];
  if (done < s.need) return { state: { ...s, done, good: true, phase: "shine", lit: false }, events };
  events.push({ type: "finish" });
  return { state: { ...s, done, good: true, phase: "finish", lit: false }, events };
}

/** A button pressed. While the leaves shine a press does nothing, and in the second round only the numbers do anything. */
export function pressDoubling(state: DewState, press: DewPress): Played {
  if (state.phase !== "set" || state.round === 2) return { state, events: [] };
  const s: DewState = { ...state, since: state.played };
  if (press === "go") {
    if (s.left === s.right) return shines(s);
    return { state: { ...s, phase: "shine", good: false, tries: s.tries + 1 }, events: [{ type: "other", left: s.left, right: s.right }] };
  }
  if (s.round === 1) {
    if (press !== "up" && press !== "down") return { state, events: [] };
    if (press === "up" && s.right >= DOUBLING.most) return { state: s, events: [{ type: "nudge", why: "full" }] };
    if (press === "down" && s.right <= 0) return { state: s, events: [{ type: "nudge", why: "empty" }] };
    const right = s.right + (press === "up" ? 1 : -1);
    return { state: { ...s, right }, events: [{ type: "drop", way: press === "up" ? "on" : "off", left: s.left, right }] };
  }
  if (press !== "left" && press !== "right") return { state, events: [] };
  if ((press === "right" ? s.left : s.right) <= 0) return { state: s, events: [{ type: "nudge", why: "empty" }] };
  const by = press === "right" ? 1 : -1;
  const rolled: DewState = { ...s, left: s.left - by, right: s.right + by };
  return { state: rolled, events: [{ type: "drop", way: press, left: rolled.left, right: rolled.right }] };
}

/** A number chosen in the second round. */
export function chooseDoubling(state: DewState, number: number): Played {
  if (state.phase !== "set" || state.round !== 2 || !state.choices.includes(number) || state.tried.includes(number)) return { state, events: [] };
  const s: DewState = { ...state, since: state.played };
  if (number === 2 * s.one) return shines(s);
  return { state: { ...s, phase: "shine", good: false, tries: s.tries + 1, tried: [...s.tried, number] }, events: [{ type: "slip", chosen: number, one: s.one }] };
}
