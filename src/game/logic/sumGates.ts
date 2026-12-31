/**
 * Sum Gates of Turbo Canyon, with Ozzie the ostrich.
 *
 * Rows of gates stand across the circuit, three to a row, each gate with a
 * number on it. A sum is asked, and Milo drives through the gate that shows
 * its answer. The kart is the child's to drive, geared down a little so that
 * there is time to read. Through the right gate, the next sum is asked; five
 * right, and the game is done.
 *
 * There is no clock and nothing to lose. Through another gate, the same sum
 * stays to be tried again, at the next row or at this one from the other
 * side; that number is marked on every row, and after two slips the right
 * gate lights up. A gate counts whichever way a kart goes through it.
 */
import { createRng, shuffle } from "@/game/core/rng";
import { aheadAlong, wrapAlong } from "@/game/world/track";
import { halting, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import type { DriverRoad } from "./kartDriver";
import { crossed, pastMarks, roadPlace, spotOn, type RoadSlot } from "./roadMarks";
import { makeSum, type Sum, type SumKind } from "./sums";
import { WAIT } from "./waiting";

/** Where the game is played: a road to drive, and the rows of gates across it. */
export interface GatesCourse {
  world: KartWorld;
  road: DriverRoad;
  /** How far along the road each row of gates stands. */
  rows: readonly number[];
  /** How far to the right of the middle of the road each gate of a row stands, from the left. */
  offsets: readonly number[];
  /** Where the kart starts. */
  start: RoadSlot;
}

const KINDS: readonly SumKind[] = ["add", "takeAway", "times"];

/** How the game is played, in metres and seconds. */
export const GATES = {
  /** Right answers that finish a game. */
  need: 5,
  /** The sums of each round: adding, taking away, and the times tables. */
  kinds: KINDS,
  /** How much of the kart's pace the go pedal gives here. */
  gear: 0.75,
  /** A kart goes through a gate with its middle within this of the middle of the gate. */
  reach: 1.6,
  /** A row counts for a kart within this of the middle of the road, and a kart is at a row within this far along the road of it. */
  rowReach: 10,
  rowBand: 5,
  /** After this many slips at one sum, or this long at it without getting on along the road, the right gate lights up. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** The game is done only once there has been this long for a cheer; and after this long, whether the kart has stopped or not. */
  cheer: 2.4,
  giveUp: 8,
} as const;

export type GatesPhase = "drive" | "finish" | "done";

export interface GatesState {
  phase: GatesPhase;
  round: number;
  seed: number;
  /** When this part of the game began: the driving, or the stop at the end of it. */
  since: number;
  time: number;
  kart: Kart;
  /** How far along the road the kart was a moment ago. */
  along: number;
  /** The sum being asked, and whether it has been said yet. */
  sum: Sum;
  said: boolean;
  /** Every sum asked so far, as it is written: the one being asked is the last. */
  asked: readonly string[];
  /** The number on each gate of each row. */
  shown: readonly (readonly number[])[];
  /** The wrong numbers driven through for this sum, and how many slips that has been. */
  tried: readonly number[];
  slips: number;
  /** How long the kart has stood, or gone the wrong way round, since the sum was asked. */
  waited: number;
  /** How many sums have been answered. */
  right: number;
  /** How far past each row the kart was a moment ago, for the rows it was at. */
  near: readonly (number | null)[];
  /** The gate just driven through (-1: round the side of the row), which does not count again until the kart has been away from the row. */
  spent: { row: number; gate: number } | null;
}

export type GatesEvent =
  /** A sum is asked: the first of the game, or the next after a right answer. */
  | { type: "ask"; sum: Sum; first: boolean }
  /** Through the right gate; `right` is how many that makes. */
  | { type: "right"; row: number; gate: number; answer: number; right: number; need: number }
  /** Through a gate with another number on it. */
  | { type: "slip"; row: number; gate: number; chosen: number }
  /** The right gate has lit up on every row. */
  | { type: "glow" }
  /** Past a row round the side of its gates. */
  | { type: "missed"; row: number }
  /** Something happened to the kart, for the sound of it. */
  | { type: "kart"; event: KartEvent }
  /** The last sum is answered, and the kart is being brought to a stop. */
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The longest step of the game in one go, in seconds, and the longest pause made up for. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** A sum nobody has been asked yet in this game, with its answers on every row of gates, each row in an order of its own. */
function posed(round: number, seed: number, asked: readonly string[], course: GatesCourse): { sum: Sum; shown: number[][] } {
  const rng = createRng(seed + asked.length * 7919);
  const sum = makeSum(GATES.kinds[round - 1], rng, course.offsets.length, asked);
  return { sum, shown: course.rows.map(() => shuffle(rng, sum.choices)) };
}

/** A game of Sum Gates about to begin: the kart standing at the start, and the first sum ready to be asked. */
export function startGates(round: number, seed: number, now: number, course: GatesCourse): GatesState {
  // A round there is none of is played like the nearest there is.
  const played = Math.max(1, Math.min(GATES.kinds.length, round));
  const { sum, shown } = posed(played, seed, [], course);
  return {
    phase: "drive",
    round: played,
    seed,
    since: now,
    time: now,
    kart: parkedKart(spotOn(course.road.track, course.start), course.world),
    along: wrapAlong(course.road.track, course.start.along),
    sum,
    said: false,
    asked: [sum.text],
    shown,
    tried: [],
    slips: 0,
    waited: 0,
    right: 0,
    near: course.rows.map(() => null),
    spent: null,
  };
}

/** How a game is going: how many sums are answered, and whether that finishes the round. */
export function gatesResult(state: GatesState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: GATES.need, passed: state.right >= GATES.need };
}

/** Whether the right gate is lit up. */
const lit = (state: Pick<GatesState, "slips" | "waited">): boolean => state.slips >= GATES.glowAfter || state.waited >= GATES.glowTime;

/** How a gate looks: lit up to show the way, marked as a number already tried, or plain. */
export function gateLook(state: GatesState, row: number, gate: number): "plain" | "glow" | "tried" {
  const shows = state.shown[row][gate];
  if (shows === state.sum.answer) return lit(state) ? "glow" : "plain";
  return state.tried.includes(shows) ? "tried" : "plain";
}

/** Moves the game on to `now`, with the child's pedals and wheel as they are. */
export function tickGates(state: GatesState, now: number, input: KartInput, course: GatesCourse): { state: GatesState; events: GatesEvent[] } {
  const events: GatesEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", sum: s.sum, first: true });
    s = { ...s, said: true };
  }
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let t = now - left;
  while (left > 1e-9) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    t += dt;
    s = step(s, t, dt, input, course, events);
    if (s.phase === "done") break;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: GatesState, t: number, dt: number, input: KartInput, course: GatesCourse, events: GatesEvent[]): GatesState {
  if (state.phase === "done") return state;
  const driving = state.phase === "drive";
  // The child's own pedals and wheel, with the go pedal geared down. After the last gate the kart is stopped for them, whichever way it is going.
  const hand: KartInput = driving ? { steer: input.steer, throttle: Math.min(1, input.throttle) * GATES.gear, brake: input.brake } : halting(state.kart);
  const moved = stepKart(state.kart, hand, dt, course.world, driving);
  for (const event of moved.events) events.push({ type: "kart", event });
  const kart = moved.kart;

  if (!driving) {
    const over = t - state.since;
    if ((over >= GATES.cheer && kart.speed === 0) || over >= GATES.giveUp) {
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done", since: t, kart };
    }
    return { ...state, kart };
  }

  const place = roadPlace(course.road, kart.x, kart.z, state.along);
  const near = pastMarks(course.road.track, course.rows, place, GATES.rowReach, GATES.rowBand);
  let { phase, since, sum, asked, shown, tried, slips, waited, right, spent } = state;
  // Slower round the road than a metre in a second is standing, or going back.
  if (aheadAlong(course.road.track, state.along, place.along) < dt) {
    waited += dt;
    if (!lit(state) && lit({ slips, waited })) events.push({ type: "glow" });
  }
  if (spent && near[spent.row] === null) spent = null;
  for (let row = 0; row < near.length; row++) {
    if (crossed(state.near[row], near[row]) === 0) continue;
    // The gate the middle of the kart went through: the nearest, if it was between that gate's posts.
    let gate = 0;
    for (let other = 1; other < course.offsets.length; other++) {
      if (Math.abs(place.side - course.offsets[other]) < Math.abs(place.side - course.offsets[gate])) gate = other;
    }
    if (Math.abs(place.side - course.offsets[gate]) > GATES.reach) gate = -1;
    if (spent && spent.row === row && spent.gate === gate) continue;
    spent = { row, gate };
    if (gate < 0) {
      events.push({ type: "missed", row });
      continue;
    }
    const chosen = shown[row][gate];
    if (chosen !== sum.answer) {
      slips++;
      if (!tried.includes(chosen)) tried = [...tried, chosen];
      events.push({ type: "slip", row, gate, chosen });
      if (slips === GATES.glowAfter && waited < GATES.glowTime) events.push({ type: "glow" });
      continue;
    }
    right++;
    tried = [];
    slips = 0;
    waited = 0;
    events.push({ type: "right", row, gate, answer: chosen, right, need: GATES.need });
    if (right >= GATES.need) {
      phase = "finish";
      since = t;
      events.push({ type: "finish" });
      break;
    }
    const next = posed(state.round, state.seed, asked, course);
    sum = next.sum;
    shown = next.shown;
    asked = [...asked, sum.text];
    events.push({ type: "ask", sum, first: false });
  }
  return { ...state, phase, since, kart, along: place.along, sum, asked, shown, tried, slips, waited, right, near, spent };
}
