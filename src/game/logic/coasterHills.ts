/**
 * Build the Coaster at Lantern Fair, with Posy.
 *
 * A car is let go at the start and rolls over hill after hill, with nothing to
 * push it. It can never climb higher than it started, and every hill on the
 * way costs it a step: so a hill is got over when it is no higher than what
 * the car has left. In the first round three hills have to be put in order,
 * the tallest first; in the second five; in the last the hills stand, and it is
 * the start that is raised and lowered until it is just high enough.
 *
 * A car that does not get over rolls gently back and rests in the dip, Posy
 * says how high it got and how tall the hill is, and it is sent again as often
 * as the child likes. After one such run while the hills are moved about, after
 * two with the start, or after a quiet while, the next step lights up. When a
 * round with hills to move begins, they lift and settle one after another, to
 * show that they can be. When the round is won Milo rides what he built, and can get off at
 * any moment.
 */
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { newFair, tickFair, type FairEvent, type FairState } from "./fairGame";
import { TURN_SPREAD, movedPick, stirred, tried, turnDone, type QuayPress } from "./quayGame";

export const COASTER = {
  turns: [2, 2, 3],
  /** How high the car starts in the first two rounds, in steps. */
  start: 8,
  /** The rungs of the start in the last round. */
  lowest: 5,
  highest: 10,
  /** The tallest hill there is, and how many stand in the last round. */
  tallest: 7,
  standing: 4,
  /** From one hill to the next, and how tall a step is, in metres. */
  pitch: 5,
  step: 0.55,
  /** How fast the car runs for each step it has to spare, and what keeps it creeping over a hill it only just gets over. */
  push: 3.6,
  creep: 0.22,
  /** With Milo on board it runs gentler, and never faster than this. */
  gentle: 0.72,
  gentleTop: 4.6,
  /** How long it swings in the dip before it rests, and one swing to and fro. */
  settle: 2.6,
  swing: 2.1,
  /** When a round begins, how long until the first hill lifts to show it can be moved, and how long each takes to lift and settle. */
  showAfter: 1.2,
  show: 0.7,
} as const;

/** What the car has left at a hill, in steps: `hill` counts from 1. */
export const goLeft = (start: number, hill: number): number => start - hill;

/** The first hill the car does not get over, counting from 1; null when it gets over them all. */
export function tooTall(start: number, hills: readonly number[]): number | null {
  const at = hills.findIndex((height, i) => height > goLeft(start, i + 1));
  return at < 0 ? null : at + 1;
}

/** The lowest start that gets a car over these hills. */
export const lowestStart = (hills: readonly number[]): number => Math.max(...hills.map((height, i) => height + i + 1));

/** From 1 on a hilltop to 0 in a dip. */
const wave = (t: number): number => (1 + Math.cos(Math.PI * t)) / 2;

/**
 * How high the track is at a place along it, in steps. The start is at 0, the
 * hills are at 1, 2, 3 and so on with a dip half-way between, and the station
 * is one further than the last hill.
 */
export function trackAt(start: number, hills: readonly number[], at: number): number {
  if (at >= hills.length + 0.5) return 0;
  const peak = (i: number) => (i === 0 ? start : hills[i - 1]);
  const left = Math.max(0, Math.floor(at));
  const on = at - left;
  return on <= 0.5 ? peak(left) * wave(on * 2) : peak(left + 1) * wave((1 - on) * 2);
}

/** How high the car could still go at a place along the track: it loses its step on the way down to each dip. */
function spare(start: number, at: number): number {
  const left = Math.floor(at);
  return start - left - (1 - wave(Math.min(1, (at - left) * 2)));
}

/** One run of the car, worked out when it is let go. */
export interface Ride {
  /** When it comes past every place `GRAIN` apart, in seconds, and at the last place it gets to. */
  times: readonly number[];
  /** That last place: the station, or where it turns back. */
  end: number;
  /** The hill it does not get over, counting from 1. */
  stop: number | null;
  /** How long until it rests. */
  total: number;
}
const GRAIN = 1 / 40;

export function rideOf(start: number, hills: readonly number[], gentle = false): Ride {
  const stop = tooTall(start, hills);
  // On the way up to the hill that is too tall it turns where the track is as high as what it has left.
  const end = stop === null ? hills.length + 1 : stop - Math.acos((2 * Math.max(0, goLeft(start, stop))) / hills[stop - 1] - 1) / Math.PI / 2;
  const times = [0];
  let time = 0;
  for (let at = 0; at < end - 1e-9; ) {
    const next = Math.min(end, at + GRAIN);
    const middle = (at + next) / 2;
    const left = Math.max(0, spare(start, middle) - trackAt(start, hills, middle));
    const far = Math.hypot((next - at) * COASTER.pitch, (trackAt(start, hills, next) - trackAt(start, hills, at)) * COASTER.step);
    // Over a hill it always creeps on; where it turns back it slows to nothing.
    const creep = COASTER.creep * (stop === null ? 1 : Math.min(1, 0.03 + (end - middle) * 5));
    let speed = COASTER.push * Math.sqrt(left + creep);
    if (gentle) speed = Math.min(COASTER.gentleTop, speed * COASTER.gentle);
    // Into the station it is braked softly.
    if (stop === null) speed = Math.min(speed, 0.9 + (end - middle) * 9);
    time += far / speed;
    times.push(time);
    at = next;
  }
  return { times, end, stop, total: time + (stop === null ? 0 : COASTER.settle) };
}

/** Where along the track the car is, so long after it was let go. */
export function carAt(ride: Ride, after: number): number {
  const { times, end, stop } = ride;
  const last = times.length - 1;
  if (after <= 0) return 0;
  if (after < times[last]) {
    let i = 1;
    while (times[i] < after) i++;
    const from = (i - 1) * GRAIN;
    return from + (Math.min(end, i * GRAIN) - from) * ((after - times[i - 1]) / (times[i] - times[i - 1]));
  }
  if (stop === null) return end;
  // It rolls back, and to and fro in the dip, a little less each time.
  const since = Math.min(after - times[last], COASTER.settle);
  const calm = 1 - since / COASTER.settle;
  return stop - 0.5 + (end - stop + 0.5) * Math.cos((2 * Math.PI * since) / COASTER.swing) * calm * calm;
}

export interface CoasterState extends FairState {
  /** How high the car starts, in steps, and how tall the hills are, from the start on. What is picked out is the car at 0, and the hills from 1. */
  start: number;
  hills: readonly number[];
  /** Whether the hill that is picked out is lifted, to be carried along. */
  held: boolean;
  /** The car on its way, since when; it stays in the station until the next turn. */
  car: { since: number; ride: Ride } | null;
  /** The hills it has gone over on this run, and whether it has turned back. */
  over: number;
  turned: boolean;
  /** Milo is on board, once the round is won. */
  riding: boolean;
  dealt: readonly string[];
}

export type CoasterEvent =
  | { type: "ask"; round: number; first: boolean; hills: readonly number[] }
  /** A hill lifted, carried one place along, or put down. */
  | { type: "lift"; height: number; at: number }
  | { type: "swap"; height: number; at: number }
  /** A hill lifts by itself as the round begins. */
  | { type: "show"; height: number; at: number }
  | { type: "drop"; height: number; at: number }
  /** The start raised or lowered. */
  | { type: "start"; start: number }
  | { type: "nudge"; why: "end" | "top" | "bottom" }
  | { type: "send" }
  | { type: "over"; hill: number; of: number }
  /** The car turned back at this hill, this tall, having got this high. */
  | { type: "short"; hill: number; height: number; reach: number }
  /** It got over them all, and would have from a lower start too. */
  | { type: "spare"; start: number }
  | { type: "right"; right: number; need: number }
  /** Milo gets on, and is off again. */
  | { type: "ride" }
  | { type: "off" }
  | FairEvent;

type Played = { state: CoasterState; events: CoasterEvent[] };

/** Different heights from 1 up to `most`, so many of them. */
const heights = (rng: Rng, count: number, most: number): number[] => shuffle(rng, Array.from({ length: most }, (_, i) => i + 1)).slice(0, count);

/** Hills with the one at `from` carried to `to`; both count from 0. */
function carried(hills: readonly number[], from: number, to: number): number[] {
  const row = [...hills];
  row.splice(to, 0, ...row.splice(from, 1));
  return row;
}

/** Whether carrying one single hill would let the car over. */
const oneMoveAway = (start: number, hills: readonly number[]): boolean => hills.some((_, from) => hills.some((__, to) => tooTall(start, carried(hills, from, to)) === null));

/** Hills that do not stand right yet. */
function deal(state: CoasterState): CoasterState {
  const rng = createRng(state.seed + state.right * TURN_SPREAD);
  const { tallest, lowest, highest } = COASTER;
  let hills: number[];
  let start: number = COASTER.start;
  let key: string;
  do {
    if (state.round === 1) {
      // First only the tallest matters; then the one after it does as well.
      hills = shuffle(rng, state.right === 0 ? [tallest, ...heights(rng, 2, 5)] : [tallest, 6, randInt(rng, 1, 5)]);
    } else if (state.round === 2) hills = shuffle(rng, [tallest, ...heights(rng, 4, 6)]);
    else {
      const need = randInt(rng, lowest, highest);
      // Every other time it is not the tallest hill that asks for the most, but a lower one further on.
      const further = rng() < 0.5;
      do {
        hills = Array.from({ length: COASTER.standing }, (_, i) => randInt(rng, 1, Math.min(tallest, need - i - 1)));
      } while (lowestStart(hills) !== need || hills.some((height, i) => height === hills[i + 1]) || (further && Math.max(...hills.filter((height, i) => height + i + 1 === need)) === Math.max(...hills)));
      const rungs = Array.from({ length: highest - lowest + 1 }, (_, i) => lowest + i).filter((rung) => rung !== need);
      // As often too low as too high, where there is room for both.
      const under = rungs.filter((rung) => rung < need);
      const over = rungs.filter((rung) => rung > need);
      start = pick(rng, under.length === 0 ? over : over.length === 0 ? under : rng() < 0.5 ? under : over);
    }
    key = state.round === 3 ? `${lowestStart(hills)}` : [...hills].sort().join();
  } while (state.dealt.includes(key) || (state.round < 3 && tooTall(start, hills) === null) || (state.round === 2 && oneMoveAway(start, hills)));
  return { ...state, hills, start, held: false, car: null, over: 0, turned: false, dealt: [...state.dealt, key] };
}

export function startCoaster(round: number, seed: number, now: number): CoasterState {
  const fair = newFair(round, seed, now, 0);
  return deal({ ...fair, need: COASTER.turns[fair.round - 1], start: COASTER.start, hills: [], held: false, car: null, over: 0, turned: false, riding: false, dealt: [] });
}

/** Whether the car is on its way, so that there is nothing to do but watch. */
const rolling = (state: CoasterState): boolean => state.car !== null && state.played - state.car.since < state.car.ride.total;

/** Whether the game is waiting for the child. */
export const coasterFree = (state: CoasterState): boolean => state.phase === "play" && !state.car;

/**
 * How far each hill has lifted by itself, from 0 to 1, while a round begins:
 * one after another, and no more once anything is pressed.
 */
export function hillShown(state: CoasterState, at: number): number {
  if (state.round === 3 || state.right > 0 || state.since > 0 || state.phase !== "play") return 0;
  const on = (state.played - COASTER.showAfter) / COASTER.show - (at - 1);
  return on <= 0 || on >= 1 ? 0 : Math.sin(on * Math.PI);
}

export function tickCoaster(state: CoasterState, now: number): Played {
  const step = tickFair<CoasterState, CoasterEvent>(state, now, rolling(state), (s, first) => ({ type: "ask", round: s.round, first, hills: s.hills }), deal);
  const events: CoasterEvent[] = step.events;
  let s = step.state;
  if (s.phase === "finish" && state.phase !== "finish") {
    // The round is won: all aboard.
    events.push({ type: "ride" });
    s = { ...s, riding: true, car: { since: s.played, ride: rideOf(s.start, s.hills, true) }, over: 0, turned: false };
  }
  s.hills.forEach((height, i) => {
    if (hillShown(s, i + 1) > 0 && hillShown(state, i + 1) === 0) events.push({ type: "show", height, at: i + 1 });
  });
  if (!s.car || (s.phase !== "play" && !s.riding)) return { state: s, events };
  const { ride } = s.car;
  const after = s.played - s.car.since;
  const passed = ride.stop === null ? s.hills.length : ride.stop - 1;
  while (s.over < passed && after >= ride.times[Math.round((s.over + 1) / GRAIN)]) {
    s = { ...s, over: s.over + 1 };
    events.push({ type: "over", hill: s.over, of: s.hills.length });
  }
  if (ride.stop !== null && !s.turned && after >= ride.times[ride.times.length - 1]) {
    s = { ...s, turned: true };
    events.push({ type: "short", hill: ride.stop, height: s.hills[ride.stop - 1], reach: goLeft(s.start, ride.stop) });
  }
  if (after < ride.total) return { state: s, events };
  if (s.riding) return { state: { ...stirred(s), riding: false }, events };
  if (ride.stop === null && (s.round < 3 || s.start === lowestStart(s.hills))) {
    s = turnDone(s);
    events.push({ type: "right", right: s.right, need: s.need });
    return { state: s, events };
  }
  if (ride.stop === null) events.push({ type: "spare", start: s.start });
  // The big button is all that looks like one, so most children send the car first: where hills are to be moved, the one to begin with is lit at once.
  const again = tried({ ...s, car: null, over: 0, turned: false });
  if (s.round < 3 && !again.state.lit) return { state: { ...again.state, lit: true }, events: [...events, ...again.events, { type: "glow" }] };
  return { state: again.state, events: [...events, ...again.events] };
}

function sendCar(state: CoasterState): Played {
  return { state: { ...stirred(state), held: false, pick: 0, car: { since: state.played, ride: rideOf(state.start, state.hills) }, over: 0, turned: false }, events: [{ type: "send" }] };
}

function liftHill(state: CoasterState, at: number): Played {
  return { state: { ...stirred(state), pick: at, held: true }, events: [{ type: "lift", height: state.hills[at - 1], at }] };
}

function dropHill(state: CoasterState): Played {
  return { state: { ...stirred(state), held: false }, events: [{ type: "drop", height: state.hills[state.pick - 1], at: state.pick }] };
}

/** The hill that is held carried to a place, and the hills between move up. */
function carryHill(state: CoasterState, to: number): Played {
  if (to < 1 || to > state.hills.length) return { state: stirred(state), events: [{ type: "nudge", why: "end" }] };
  const height = state.hills[state.pick - 1];
  return { state: { ...stirred(state), hills: carried(state.hills, state.pick - 1, to - 1), pick: to }, events: [{ type: "swap", height, at: to }] };
}

function moveStart(state: CoasterState, by: 1 | -1): Played {
  const start = state.start + by;
  if (start > COASTER.highest) return { state: stirred(state), events: [{ type: "nudge", why: "top" }] };
  if (start < COASTER.lowest) return { state: stirred(state), events: [{ type: "nudge", why: "bottom" }] };
  return { state: { ...stirred(state), start }, events: [{ type: "start", start }] };
}

/** Milo gets off, wherever the car is. */
const getOff = (state: CoasterState): Played => ({ state: { ...stirred(state), riding: false, car: null }, events: [{ type: "off" }] });

/** The buttons: along the hills and the car, and the big one lifts a hill, puts it down or sends the car. In the last round up and down move the start. */
export function pressCoaster(state: CoasterState, press: QuayPress): Played {
  if (state.riding) return getOff(state);
  if (!coasterFree(state)) return { state, events: [] };
  if (state.round === 3) return press === "go" ? sendCar(state) : moveStart(state, press === "up" || press === "right" ? 1 : -1);
  if (press === "left" || press === "right") {
    if (state.held) return carryHill(state, state.pick + (press === "right" ? 1 : -1));
    return { state: movedPick(state, press, state.hills.length + 1), events: [] };
  }
  if (state.pick === 0) return press === "go" ? sendCar(state) : { state, events: [] };
  if (state.held) return press === "up" ? { state, events: [] } : dropHill(state);
  return press === "down" ? { state, events: [] } : liftHill(state, state.pick);
}

/** A touch on the car, at 0, or on a hill: lifted first, and put down where the next touch is. */
export function tapCoaster(state: CoasterState, place: number): Played {
  if (state.riding) return getOff(state);
  if (!coasterFree(state) || place < 0 || place > state.hills.length) return { state, events: [] };
  if (place === 0) return sendCar(state);
  if (state.round === 3) return { state, events: [] };
  if (!state.held) return liftHill(state, place);
  if (place === state.pick) return dropHill(state);
  const moved = carryHill(state, place);
  const down = dropHill(moved.state);
  return { state: down.state, events: [...moved.events, ...down.events] };
}

export type CoasterHelp = { do: "send" } | { do: "drop" } | { do: "up" } | { do: "down" } | { do: "lift"; at: number } | { do: "carry"; to: number };

/** The next step, once help is lit: the hills are brought in order from the front, the tallest first. */
export function coasterHelp(state: CoasterState): CoasterHelp | null {
  if (!state.lit || !coasterFree(state)) return null;
  if (state.round === 3) {
    const need = lowestStart(state.hills);
    return { do: state.start < need ? "up" : state.start > need ? "down" : "send" };
  }
  if (tooTall(state.start, state.hills) === null) return { do: state.held ? "drop" : "send" };
  const want = [...state.hills].sort((a, b) => b - a);
  const to = want.findIndex((height, i) => state.hills[i] !== height) + 1;
  const from = state.hills.indexOf(want[to - 1]) + 1;
  if (!state.held) return { do: "lift", at: from };
  return state.pick === from ? { do: "carry", to } : { do: "drop" };
}
