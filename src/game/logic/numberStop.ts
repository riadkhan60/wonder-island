/**
 * Stop at the Number, with Clyde the Horse.
 *
 * The north side of the loop is a number line, 0 at its west end and 100 at
 * its east. Clyde asks for the engine at a number; the child drives it there
 * and stops. A heavy engine rolls on, so braking has to begin before the
 * number, and an engine that has gone past backs up just as well. In the
 * first round he asks for tens, in the second for the fives between them, and
 * in the last for any number, with only 0, 50 and 100 written on the line.
 *
 * Wherever the engine stops, Clyde says which number it is at; nothing
 * hurries the child, and after two slips or a long quiet spell a lamp lights
 * at the place.
 */
import { pick } from "@/game/core/rng";
import { NUMBER_LINE } from "@/game/world/railway/sites";
import { NUMBER_STEP, numberAt, numberX } from "@/game/world/railway/tracks";
import { nearestOnTrack } from "@/game/world/track";
import { LOOP_LINE } from "./railwaySite";
import { ENGINE, enginePose, haltingEngine, standingEngine, stepEngine, type Engine, type EngineInput } from "./railEngine";
import { ROUND, dice, lasted, needsHelp, sinceTick, startClock, type RoundClock } from "./railRound";

export const NUMBER_STOP = {
  /** How near the number counts, in numbers, in each round. */
  near: [3, 2.4, 2],
  need: 3,
  /** Each number is at least this far from where the engine stands when it is asked for. */
  apart: 15,
  /** How long the engine has to stand before the stop counts, and how long Clyde is pleased before he asks again. */
  stand: 0.6,
  rest: 2,
  /** How far past either end of the numbers the engine can go. */
  spare: 5,
  /** How far it has to move before a stop is looked at again, in numbers. */
  moved: 0.7,
} as const;

/** The stretch of line the numbers are on. The engine faces up the numbers, which is back round the loop. */
const EDGE = "loop-far";
const TRACK = LOOP_LINE.graph.edges[EDGE].track;
const alongAt = (number: number): number => nearestOnTrack(TRACK, numberX(number), NUMBER_LINE.z)!.along;
const ZERO_ALONG = alongAt(0);

/** The numbers Clyde may ask for in a round. */
export function numbersOf(round: number): number[] {
  const all = Array.from({ length: 101 }, (_, n) => n);
  if (round === 1) return all.filter((n) => n % 10 === 0 && n >= 10);
  if (round === 2) return all.filter((n) => n % 10 === 5);
  return all.filter((n) => n % 5 !== 0 && n > 8 && n < 98);
}

export type StopPhase = "drive" | "rest" | "finish" | "done";

export interface NumberStopState extends RoundClock {
  phase: StopPhase;
  engine: Engine;
  target: number;
  asked: readonly number[];
  /** Since when the engine has been standing, in seconds played, or null while it moves. */
  stood: number | null;
  /** The number it was at when a stop was last looked at. */
  looked: number;
}

export type NumberStopEvent =
  | { type: "ask"; number: number; first: boolean }
  | { type: "whistle" }
  /** The engine has stopped at the number. */
  | { type: "right"; number: number; right: number; need: number }
  /** It has stopped at another: before the number asked for, or past it. */
  | { type: "slip"; at: number; target: number; side: "before" | "past" }
  | { type: "glow"; number: number }
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The number the middle of the engine is at, with a part of one between two. */
export function engineNumber(engine: Engine): number {
  return numberAt(enginePose(engine, LOOP_LINE.graph).x);
}

function next(round: number, seed: number, asked: readonly number[], from: number): number {
  const choices = numbersOf(round).filter((n) => !asked.includes(n) && Math.abs(n - from) >= NUMBER_STOP.apart);
  return pick(dice(seed, asked.length), choices);
}

export function startNumberStop(round: number, seed: number, now: number): NumberStopState {
  const clock = startClock(round, seed, now, NUMBER_STOP.need);
  const target = next(clock.round, seed, [], 0);
  return {
    ...clock,
    phase: "drive",
    engine: standingEngine({ edge: EDGE, along: ZERO_ALONG, way: -1 }),
    target,
    asked: [target],
    stood: null,
    looked: 0,
  };
}

export function tickNumberStop(state: NumberStopState, now: number, input: EngineInput): { state: NumberStopState; events: NumberStopEvent[] } {
  const events: NumberStopEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", number: s.target, first: true });
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, dt, input, events);
  return { state: { ...s, time: now }, events };
}

/** The engine moved on, kept to the numbers: it slows and stops by itself a little way past either end of them. */
function rolled(engine: Engine, input: EngineInput, dt: number, events: NumberStopEvent[]): Engine {
  const step = stepEngine(engine, { ...input, steer: 0 }, dt, LOOP_LINE);
  if (step.events.some((event) => event.type === "whistle")) events.push({ type: "whistle" });
  const moved = { ...step.engine };
  if (moved.speed === 0) return moved;
  const at = engineNumber(moved);
  const room = (moved.speed > 0 ? 100 + NUMBER_STOP.spare - at : at + NUMBER_STOP.spare) * NUMBER_STEP;
  const most = Math.sqrt(2 * ENGINE.brake * 0.6 * Math.max(0, room));
  if (room < 0.02) return { ...engine, speed: 0, held: 0 };
  if (Math.abs(moved.speed) > most) moved.speed = Math.sign(moved.speed) * most;
  return moved;
}

function step(state: NumberStopState, dt: number, input: EngineInput, events: NumberStopEvent[]): NumberStopState {
  if (state.phase === "done") return state;
  if (state.phase !== "drive") {
    const s = { ...state, engine: rolled(state.engine, haltingEngine(state.engine), dt, events) };
    if (s.phase === "finish") {
      if (!lasted(s, ROUND.cheer)) return s;
      events.push({ type: "done", passed: true });
      return { ...s, phase: "done" };
    }
    if (!lasted(s, NUMBER_STOP.rest)) return s;
    const target = next(s.round, s.seed, s.asked, engineNumber(s.engine));
    events.push({ type: "ask", number: target, first: false });
    return { ...s, phase: "drive", target, asked: [...s.asked, target], since: s.played, slips: 0, lit: false, stood: null, looked: engineNumber(s.engine) };
  }
  const engine = rolled(state.engine, input, dt, events);
  let s: NumberStopState = { ...state, engine };
  if (input.throttle > 0.1 || input.brake > 0.1) s.since = s.played;
  if (engine.speed !== 0) s.stood = null;
  else if (s.stood === null) s.stood = s.played;
  s = stopped(s, events);
  if (s.phase !== "drive" || !needsHelp(s)) return s;
  events.push({ type: "glow", number: s.target });
  return { ...s, lit: true };
}

/** The engine has stood a moment somewhere new: at the number, or Clyde says which number it is at. */
function stopped(state: NumberStopState, events: NumberStopEvent[]): NumberStopState {
  if (state.stood === null || state.played - state.stood < NUMBER_STOP.stand) return state;
  const at = engineNumber(state.engine);
  // Run on a little past either end, it is at that end: there is nothing further on.
  const reads = Math.max(0, Math.min(100, at));
  if (Math.abs(reads - state.target) <= NUMBER_STOP.near[state.round - 1]) {
    const right = state.right + 1;
    events.push({ type: "right", number: state.target, right, need: state.need });
    const on = { ...state, right, looked: at, lit: false, since: state.played };
    if (right < state.need) return { ...on, phase: "rest" };
    events.push({ type: "finish" });
    return { ...on, phase: "finish" };
  }
  // Standing on, or shuffling about where it was, is not said again.
  if (Math.abs(at - state.looked) < NUMBER_STOP.moved) return state;
  const nearest = Math.round(reads);
  events.push({ type: "slip", at: nearest, target: state.target, side: at < state.target ? "before" : "past" });
  return { ...state, looked: at, slips: state.slips + 1 };
}

/** The number the lamp is lit at, if it is. */
export const stopGlow = (state: NumberStopState): number | null => (state.lit && state.phase === "drive" ? state.target : null);

/** How the numbers are written on the line in a round: every how many there is a mark, and a number. */
export function lineMarks(round: number): { mark: number; label: number } {
  if (round === 1) return { mark: 10, label: 10 };
  return round === 2 ? { mark: 5, label: 10 } : { mark: 10, label: 50 };
}
