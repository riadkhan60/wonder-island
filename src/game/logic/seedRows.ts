/**
 * Seed Rows, in Anton's vegetable patch: seeds planted in equal rows, and
 * counted in steps of a row at a time.
 *
 * In the first round Anton asks for so many rows of so many seeds. Up and
 * down make a row more or less, left and right a seed less or more in every
 * row, and Plant plants them; then each row is counted as it is watered:
 * five, ten, fifteen. In the second round a patch is planted already, and the
 * child says how many seeds there are. In the third Anton has a handful of
 * seeds and says how many go in a row; the child finds how many rows that is.
 * There the rows are only holes until they are planted, and he plants no more
 * seeds than he has: the rows they do not reach stay empty.
 *
 * Whatever is planted is counted. If it is not what Anton asked for, he says
 * what it is and what to try, and the seeds hop back out to be planted again;
 * after two such tries, or a long quiet while, a button lights up to help.
 */
import { createRng, pick, randInt, shuffle } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** How the game is played, in seeds and seconds. */
export const PLANTING = {
  /** The patch: the most rows, and the most seeds in a row. */
  mostRows: 5,
  mostEach: 10,
  /** The rows and the seeds in a row that Anton asks for: rows of two, five or ten are easy to count in steps. */
  askRows: [2, 5],
  askEach: [2, 5, 10],
  /** In the round of sharing out, the seeds in a row. */
  shareEach: [2, 3, 4, 5],
  asks: 3,
  /** How long each row takes to count, the rest once they are counted, and the cheer. */
  row: 0.85,
  rest: 1.7,
  cheer: 2.4,
  /** Tries, and seconds without a press, before a button lights up. */
  glowAfter: 2,
  glowTime: WAIT.help,
} as const;

/** Setting the rows or choosing a number; the rows being counted; the rest before the next ask, or before trying again; the cheer. */
export type PlantPhase = "set" | "count" | "rest" | "finish" | "done";

export interface PlantAsk {
  rows: number;
  each: number;
}

export interface PlantState {
  phase: PlantPhase;
  round: number;
  seed: number;
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When a button was last pressed, or a row counted. */
  since: number;
  ask: PlantAsk;
  /** The rows laid out now, and the seeds in each. */
  rows: number;
  each: number;
  /** Rows counted so far, while they are being counted. */
  counted: number;
  /** The numbers to choose from in the second round, and those tried already. */
  choices: readonly number[];
  tried: readonly number[];
  /** Whether what is being counted is what was asked for. */
  good: boolean;
  tries: number;
  asked: readonly number[];
  right: number;
  need: number;
  said: boolean;
  lit: boolean;
}

export type PlantPress = "left" | "right" | "up" | "down" | "go";

export type PlantEvent =
  | { type: "ask"; round: number; rows: number; each: number; total: number; first: boolean }
  /** The rows were changed: there are now so many, of so many seeds. */
  | { type: "set"; rows: number; each: number }
  | { type: "nudge"; why: "rows-most" | "rows-least" | "each-most" | "each-least" }
  | { type: "plant" }
  /** The `row`th row is counted, which makes `total` so far. */
  | { type: "row"; row: number; total: number }
  | { type: "right"; rows: number; each: number; total: number; right: number; need: number }
  /** What was planted, `total` seeds, is not what was asked for. In the third round `left` seeds are over, or that many are missing if it is less than nothing. */
  | { type: "other"; rows: number; each: number; total: number; ask: PlantAsk; left: number }
  /** A number that is not how many there are: the rows are counted together. */
  | { type: "slip"; chosen: number; total: number }
  | { type: "glow"; press: PlantPress | null; answer: number | null }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: PlantState; events: PlantEvent[] };

const MAX_GAP = 0.1;
const SPREAD = 7919;

/** An ask as one number, to tell one from another. */
const key = (ask: PlantAsk) => ask.rows * 100 + ask.each;

/** The `n`th ask of a round, counting from 0; never one asked already. */
function dealt(round: number, seed: number, n: number, asked: readonly number[]): Pick<PlantState, "ask" | "rows" | "each" | "choices"> {
  const rng = createRng(seed + n * SPREAD);
  const asks: PlantAsk[] = [];
  for (let rows = PLANTING.askRows[0]; rows <= PLANTING.askRows[1]; rows++) {
    for (const each of round === 3 ? PLANTING.shareEach : PLANTING.askEach) if (!asked.includes(key({ rows, each }))) asks.push({ rows, each });
  }
  const ask = pick(rng, asks);
  if (round === 2) {
    // A row or two more or less: numbers that come of losing count of the rows, as often all more or all less as one of each.
    const least = ask.rows - randInt(rng, 0, Math.min(2, ask.rows - 1));
    return { ask, rows: ask.rows, each: ask.each, choices: shuffle(rng, [least, least + 1, least + 2].map((rows) => rows * ask.each)) };
  }
  // The patch starts with one row, short of the seeds in it that are asked for, so there is always something to do.
  return { ask, rows: 1, each: round === 3 ? ask.each : Math.max(1, ask.each - randInt(rng, 1, 2)), choices: [] };
}

/** A round of Seed Rows. A round there is none of is played as the nearest there is. */
export function startPlanting(round: number, seed: number, now: number): PlantState {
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
    counted: 0,
    tried: [],
    good: false,
    tries: 0,
    asked: [key(first.ask)],
    right: 0,
    need: PLANTING.asks,
    said: false,
    lit: false,
  };
}

const askEvent = (s: PlantState, first: boolean): PlantEvent => ({ type: "ask", round: s.round, ...s.ask, total: s.ask.rows * s.ask.each, first });

/** The game a moment on. The first tick tells of the first ask. */
export function tickPlanting(state: PlantState, now: number): Played {
  const events: PlantEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push(askEvent(s, true));
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(s: PlantState, events: PlantEvent[]): PlantState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "set":
      return waited < PLANTING.glowTime ? s : lights(s, events);
    case "count": {
      if (waited < PLANTING.row) return s;
      if (s.counted < seededRows(s)) {
        const counted = s.counted + 1;
        events.push({ type: "row", row: counted, total: counted * s.each });
        return { ...s, counted, since: s.played };
      }
      return s.good ? wellPlanted(s, events) : otherwise(s, events);
    }
    case "rest": {
      if (waited < PLANTING.rest) return s;
      if (!s.good) {
        const again: PlantState = { ...s, phase: "set", counted: 0, since: s.played };
        return again.tries >= PLANTING.glowAfter ? lights(again, events) : again;
      }
      const next = dealt(s.round, s.seed, s.asked.length, s.asked);
      const on: PlantState = { ...s, ...next, phase: "set", counted: 0, tried: [], good: false, tries: 0, since: s.played, asked: [...s.asked, key(next.ask)] };
      events.push(askEvent(on, false));
      return on;
    }
    case "finish":
      if (waited < PLANTING.cheer) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    default:
      return s;
  }
}

function wellPlanted(s: PlantState, events: PlantEvent[]): PlantState {
  const right = s.right + 1;
  events.push({ type: "right", rows: s.rows, each: s.each, total: s.rows * s.each, right, need: s.need });
  if (right < s.need) return { ...s, right, phase: "rest", since: s.played, lit: false };
  events.push({ type: "finish" });
  return { ...s, right, phase: "finish", since: s.played, lit: false };
}

/** How many of the rows laid out have seeds in them. In the third round none has until Plant is pressed, and then as many as Anton's handful fills. */
export function seededRows(s: Pick<PlantState, "round" | "phase" | "rows" | "ask">): number {
  if (s.round !== 3) return s.rows;
  return s.phase === "set" ? 0 : Math.min(s.rows, s.ask.rows);
}

function otherwise(s: PlantState, events: PlantEvent[]): PlantState {
  // In the second round the number was told of as it was chosen; now the rows have been counted together.
  if (s.round !== 2) events.push({ type: "other", rows: s.rows, each: s.each, total: seededRows(s) * s.each, ask: s.ask, left: s.ask.rows * s.ask.each - s.rows * s.each });
  return { ...s, phase: "rest", since: s.played };
}

/** The button that brings the rows nearer to what was asked for, or Plant once they are. */
export function plantToward(s: Pick<PlantState, "rows" | "each" | "ask">): PlantPress {
  if (s.rows !== s.ask.rows) return s.rows < s.ask.rows ? "up" : "down";
  if (s.each !== s.ask.each) return s.each < s.ask.each ? "right" : "left";
  return "go";
}

function lights(s: PlantState, events: PlantEvent[]): PlantState {
  if (s.lit) return s;
  events.push(s.round === 2 ? { type: "glow", press: null, answer: s.ask.rows * s.ask.each } : { type: "glow", press: plantToward(s), answer: null });
  return { ...s, lit: true };
}

/** What is lit to help: a button, or in the second round a number; or nothing. */
export function plantGlow(s: PlantState): PlantPress | number | null {
  if (!s.lit || s.phase !== "set") return null;
  return s.round === 2 ? s.ask.rows * s.ask.each : plantToward(s);
}

/** A button pressed. While the rows are being counted a press does nothing; in the second round only the numbers do anything. */
export function pressPlanting(state: PlantState, press: PlantPress): Played {
  if (state.phase !== "set" || state.round === 2) return { state, events: [] };
  const s: PlantState = { ...state, since: state.played };
  if (press === "go") {
    const good = s.rows === s.ask.rows && s.each === s.ask.each;
    return { state: { ...s, phase: "count", counted: 0, good, tries: s.tries + 1 }, events: [{ type: "plant" }] };
  }
  const nudge = (why: Extract<PlantEvent, { type: "nudge" }>["why"]): Played => ({ state: s, events: [{ type: "nudge", why }] });
  if (press === "up" || press === "down") {
    if (press === "up" && s.rows >= PLANTING.mostRows) return nudge("rows-most");
    if (press === "down" && s.rows <= 1) return nudge("rows-least");
    const rows = s.rows + (press === "up" ? 1 : -1);
    return { state: { ...s, rows }, events: [{ type: "set", rows, each: s.each }] };
  }
  // In the third round Anton has said how many go in a row.
  if (s.round === 3) return { state, events: [] };
  if (press === "right" && s.each >= PLANTING.mostEach) return nudge("each-most");
  if (press === "left" && s.each <= 1) return nudge("each-least");
  const each = s.each + (press === "right" ? 1 : -1);
  return { state: { ...s, each }, events: [{ type: "set", rows: s.rows, each }] };
}

/** A number chosen in the second round. Either way the rows are then counted, one step at a time. */
export function choosePlanting(state: PlantState, number: number): Played {
  if (state.phase !== "set" || state.round !== 2 || !state.choices.includes(number) || state.tried.includes(number)) return { state, events: [] };
  const total = state.ask.rows * state.ask.each;
  const good = number === total;
  const counting: PlantState = { ...state, phase: "count", counted: 0, good, tries: state.tries + 1, since: state.played, tried: good ? state.tried : [...state.tried, number] };
  return { state: counting, events: good ? [] : [{ type: "slip", chosen: number, total }] };
}
