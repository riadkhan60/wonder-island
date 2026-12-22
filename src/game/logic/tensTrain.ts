/**
 * Tens and Ones Train, with Maggie the Magpie.
 *
 * So many friends are waiting on the platform, and the train is to have just
 * enough seats: a coach has ten, and a little truck has one. Up couples a
 * coach on and Down takes one off; Right couples a truck on and Left takes
 * one off; and Go blows the whistle to see if it fits. The first round asks
 * for up to 29, the second for any number up to 99, and in the last some
 * friends are aboard already, so the seats are for them and those waiting
 * together.
 */
import { randInt } from "@/game/core/rng";
import { ROUND, dice, lasted, needsHelp, sinceTick, startClock, type RoundClock } from "./railRound";

export const TENS = {
  need: 3,
  /** The most coaches and trucks there are: nine of each make any number up to 99. */
  most: 9,
  /** How long a coach or a truck takes to couple on or off, how long a look at the seats takes, and the train to leave. */
  couple: 0.35,
  look: 1.2,
  away: 3.6,
} as const;

export type TensPhase = "build" | "away" | "finish" | "done";
export type TensPress = "left" | "right" | "up" | "down" | "go";

/** How many friends there are to seat: waiting on the platform, and aboard already. */
export interface Party {
  waiting: number;
  aboard: number;
}

export interface TensTrainState extends RoundClock, Party {
  phase: TensPhase;
  coaches: number;
  trucks: number;
  /** Until when buttons are let go by, in seconds played. */
  busy: number;
  /** What everybody asked for so far came to. */
  asked: readonly number[];
}

export type TensTrainEvent =
  | ({ type: "ask"; first: boolean } & Party)
  | { type: "couple"; what: "coach" | "truck"; on: boolean; seats: number }
  /** There are no more to couple on, or none to take off. */
  | { type: "nudge"; what: "coach" | "truck"; why: "full" | "empty" }
  | { type: "right"; seats: number; right: number; need: number }
  /** So many seats are too few, or too many, for so many friends. */
  | { type: "slip"; seats: number; friends: number; why: "few" | "many" }
  | { type: "glow"; press: TensPress }
  | { type: "finish" }
  | { type: "done"; passed: true };

export const seatsOf = (state: Pick<TensTrainState, "coaches" | "trucks">): number => state.coaches * 10 + state.trucks;
export const friendsOf = (party: Party): number => party.waiting + party.aboard;

function party(round: number, seed: number, asked: readonly number[]): Party {
  const rng = dice(seed, asked.length);
  for (;;) {
    // Always some tens and some ones, so that both kinds are needed.
    const tens = round === 1 ? randInt(rng, 1, 2) : randInt(rng, 3, 9);
    const ones = randInt(rng, 1, round === 2 ? 9 : 8);
    const friends = tens * 10 + ones;
    if (asked.includes(friends) || (round === 3 && ones < 2)) continue;
    if (round !== 3) return { waiting: friends, aboard: 0 };
    // Tens and ones both split, and neither carries over.
    const aboard = randInt(rng, 1, tens - 1) * 10 + randInt(rng, 1, ones - 1);
    return { waiting: friends - aboard, aboard };
  }
}

export function startTensTrain(round: number, seed: number, now: number): TensTrainState {
  const clock = startClock(round, seed, now, TENS.need);
  const first = party(clock.round, seed, []);
  return { ...clock, ...first, phase: "build", coaches: 0, trucks: 0, busy: 0, asked: [friendsOf(first)] };
}

export function tickTensTrain(state: TensTrainState, now: number): { state: TensTrainState; events: TensTrainEvent[] } {
  const events: TensTrainEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", waiting: s.waiting, aboard: s.aboard, first: true });
    s = { ...s, said: true };
  }
  const dt = sinceTick(state, now);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(state: TensTrainState, events: TensTrainEvent[]): TensTrainState {
  switch (state.phase) {
    case "build": {
      if (!needsHelp(state)) return state;
      const lit = { ...state, lit: true };
      events.push({ type: "glow", press: toward(lit) });
      return lit;
    }
    case "away": {
      if (!lasted(state, TENS.away)) return state;
      const next = party(state.round, state.seed, state.asked);
      events.push({ type: "ask", ...next, first: false });
      return { ...state, ...next, phase: "build", coaches: 0, trucks: 0, busy: 0, since: state.played, slips: 0, lit: false, asked: [...state.asked, friendsOf(next)] };
    }
    case "finish":
      if (!lasted(state, ROUND.cheer)) return state;
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done" };
    default:
      return state;
  }
}

/** The button that brings the train nearer to right: the tens first, then the ones, then Go. */
function toward(state: TensTrainState): TensPress {
  const friends = friendsOf(state);
  const tens = Math.floor(friends / 10);
  if (state.coaches !== tens) return state.coaches < tens ? "up" : "down";
  const ones = friends % 10;
  if (state.trucks !== ones) return state.trucks < ones ? "right" : "left";
  return "go";
}

export const tensGlow = (state: TensTrainState): TensPress | null => (state.lit && state.phase === "build" ? toward(state) : null);

const PRESSES = {
  up: { what: "coach", by: 1 },
  down: { what: "coach", by: -1 },
  right: { what: "truck", by: 1 },
  left: { what: "truck", by: -1 },
} as const;

export function pressTensTrain(state: TensTrainState, press: TensPress): { state: TensTrainState; events: TensTrainEvent[] } {
  if (state.phase !== "build" || state.played < state.busy) return { state, events: [] };
  const s = { ...state, since: state.played };
  if (press === "go") return looked(s);
  const { what, by } = PRESSES[press];
  const key = what === "coach" ? "coaches" : "trucks";
  const count = s[key] + by;
  if (count < 0 || count > TENS.most) return { state: s, events: [{ type: "nudge", what, why: count < 0 ? "empty" : "full" }] };
  const moved = { ...s, [key]: count, busy: s.played + TENS.couple };
  return { state: moved, events: [{ type: "couple", what, on: by > 0, seats: seatsOf(moved) }] };
}

function looked(state: TensTrainState): { state: TensTrainState; events: TensTrainEvent[] } {
  const seats = seatsOf(state);
  const friends = friendsOf(state);
  if (seats !== friends) {
    return {
      state: { ...state, slips: state.slips + 1, busy: state.played + TENS.look },
      events: [{ type: "slip", seats, friends, why: seats < friends ? "few" : "many" }],
    };
  }
  const right = state.right + 1;
  const events: TensTrainEvent[] = [{ type: "right", seats, right, need: state.need }];
  if (right < state.need) return { state: { ...state, right, phase: "away", lit: false }, events };
  events.push({ type: "finish" });
  return { state: { ...state, right, phase: "finish", lit: false }, events };
}
