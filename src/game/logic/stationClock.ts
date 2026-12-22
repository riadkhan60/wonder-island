/**
 * Station Clock, with Gilbert the Rooster.
 *
 * The clock on the tower has stopped, and Gilbert has the timetable: the next
 * train comes at such a time, in words and in figures. The child turns the
 * hands to it and rings the bell, and in comes the train. Left and Right turn
 * them a little (an hour in the first round, half an hour in the second and a
 * quarter in the last), Up and Down a whole hour. A bell rung at another time
 * brings no train, only Gilbert, who says what the clock says now.
 */
import { randInt } from "@/game/core/rng";
import { ROUND, dice, lasted, needsHelp, sinceTick, startClock, type RoundClock } from "./railRound";

export const CLOCK = {
  need: 4,
  /** How far Left and Right turn the hands in each round, in minutes. */
  turn: [60, 30, 15],
  /** How long the hands take to turn, how long the bell rings, and how long the train takes to come in and go. */
  hands: 0.3,
  ring: 1.1,
  train: 3.6,
} as const;

/** Twelve hours, once round the clock. */
const ROUND_CLOCK = 720;

export type ClockPhase = "set" | "train" | "finish" | "done";
export type ClockPress = "left" | "right" | "up" | "down" | "go";

export interface StationClockState extends RoundClock {
  phase: ClockPhase;
  /** What the clock says, and what it is to say, in minutes since twelve: 0 to 719. */
  minutes: number;
  target: number;
  /** Where the hands were turned from, and since when, so they can be seen turning. */
  from: number;
  turned: number;
  busy: number;
  asked: readonly number[];
}

export type StationClockEvent =
  | { type: "ask"; target: number; first: boolean }
  | { type: "turn"; minutes: number }
  | { type: "right"; minutes: number; right: number; need: number }
  | { type: "slip"; minutes: number; target: number }
  | { type: "glow"; press: ClockPress }
  | { type: "finish" }
  | { type: "done"; passed: true };

const hourOf = (minutes: number): number => Math.floor(minutes / 60) || 12;

/** A time as it is said: "3 o'clock", "quarter past 3", "half past 3", "quarter to 4". */
export function timeWords(minutes: number): string {
  const hour = hourOf(minutes);
  switch (minutes % 60) {
    case 0:
      return `${hour} o'clock`;
    case 15:
      return `quarter past ${hour}`;
    case 30:
      return `half past ${hour}`;
    default:
      return `quarter to ${hour === 12 ? 1 : hour + 1}`;
  }
}

/** A time as a timetable has it: "3:15". */
export function timeFigures(minutes: number): string {
  return `${hourOf(minutes)}:${String(minutes % 60).padStart(2, "0")}`;
}

function time(round: number, seed: number, asked: readonly number[], now: number): number {
  const rng = dice(seed, asked.length);
  for (;;) {
    const hour = randInt(rng, 0, 11) * 60;
    // Every other train of the later rounds comes at the round's own kind of time, and never one on the clock already.
    const past = round === 1 ? 0 : round === 2 ? 30 : [15, 45][randInt(rng, 0, 1)];
    const target = hour + (asked.length === 2 && round > 1 ? (round === 2 ? 0 : 30) : past);
    if (target !== now && !asked.includes(target)) return target;
  }
}

export function startStationClock(round: number, seed: number, now: number): StationClockState {
  const clock = startClock(round, seed, now, CLOCK.need);
  const target = time(clock.round, seed, [], 0);
  return { ...clock, phase: "set", minutes: 0, target, from: 0, turned: 0, busy: 0, asked: [target] };
}

export function tickStationClock(state: StationClockState, now: number): { state: StationClockState; events: StationClockEvent[] } {
  const events: StationClockEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", target: s.target, first: true });
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(state: StationClockState, events: StationClockEvent[]): StationClockState {
  switch (state.phase) {
    case "set": {
      if (!needsHelp(state)) return state;
      const lit = { ...state, lit: true };
      events.push({ type: "glow", press: toward(lit) });
      return lit;
    }
    case "train": {
      if (!lasted(state, CLOCK.train)) return state;
      const target = time(state.round, state.seed, state.asked, state.minutes);
      events.push({ type: "ask", target, first: false });
      return { ...state, phase: "set", target, since: state.played, slips: 0, asked: [...state.asked, target] };
    }
    case "finish":
      if (!lasted(state, ROUND.cheer)) return state;
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done" };
    default:
      return state;
  }
}

/** How far on from one time another is, the shorter way round the clock: less than nothing if it is before. */
function ahead(from: number, to: number): number {
  const gap = (((to - from) % ROUND_CLOCK) + ROUND_CLOCK) % ROUND_CLOCK;
  return gap > ROUND_CLOCK / 2 ? gap - ROUND_CLOCK : gap;
}

/** The button that brings the hands nearer to the time: whole hours first, then the smaller turns, then the bell. */
function toward(state: StationClockState): ClockPress {
  const gap = ahead(state.minutes, state.target);
  if (gap === 0) return "go";
  if (Math.abs(gap) >= 60) return gap > 0 ? "up" : "down";
  return gap > 0 ? "right" : "left";
}

export const clockGlow = (state: StationClockState): ClockPress | null => (state.lit && state.phase === "set" ? toward(state) : null);

/** What the hands show at this moment, in minutes, as they turn the shorter way from one time to the next. */
export function handsAt(state: StationClockState): number {
  const share = Math.min(1, Math.max(0, (state.played - state.turned) / CLOCK.hands));
  return state.from + ahead(state.from, state.minutes) * share;
}

/** Every press turns the hands, from wherever they have got to. */
export function pressStationClock(state: StationClockState, press: ClockPress): { state: StationClockState; events: StationClockEvent[] } {
  if (state.phase !== "set" || state.played < state.busy) return { state, events: [] };
  const s = { ...state, since: state.played };
  if (press === "go") return rung(s);
  const by = press === "up" ? 60 : press === "down" ? -60 : CLOCK.turn[s.round - 1] * (press === "right" ? 1 : -1);
  const minutes = (s.minutes + by + ROUND_CLOCK) % ROUND_CLOCK;
  return { state: { ...s, minutes, from: handsAt(s), turned: s.played }, events: [{ type: "turn", minutes }] };
}

function rung(state: StationClockState): { state: StationClockState; events: StationClockEvent[] } {
  const { minutes, target } = state;
  if (minutes !== target) {
    return { state: { ...state, slips: state.slips + 1, busy: state.played + CLOCK.ring }, events: [{ type: "slip", minutes, target }] };
  }
  const right = state.right + 1;
  const events: StationClockEvent[] = [{ type: "right", minutes, right, need: state.need }];
  if (right < state.need) return { state: { ...state, right, phase: "train", lit: false }, events };
  events.push({ type: "finish" });
  return { state: { ...state, right, phase: "finish", lit: false }, events };
}
