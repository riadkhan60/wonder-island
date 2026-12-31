/**
 * Park It! of Turbo Canyon, with Daisy the donkey.
 *
 * Five parking bays stand in a row, each with a number on the sign behind
 * it. A sum is asked, and Milo parks in the bay that shows its answer: nose
 * in or backed in, it is all the same. The kart is the child's to drive, in
 * a low gear. Parked in the right bay, the next sum is asked and the signs
 * show new numbers; three right, and the game is done.
 *
 * There is no clock and nothing to lose. Parked in another bay, Milo is told
 * the number on its sign, which is marked, and the same sum stays to be
 * tried again. After two such stops, or a long while, the right bay lights
 * up.
 */
import { createRng, pick } from "@/game/core/rng";
import { IDLE, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { makeSum, type Sum, type SumKind } from "./sums";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

/** A parking bay: its middle, the way a kart drives into it, and how far it reaches to either side and to the front and back. */
export interface ParkBay {
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
}

/** Where the game is played: ground to drive on, the bays in a row from left to right as a driver faces them, and where the kart starts. */
export interface ParkCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  bays: readonly ParkBay[];
}

const KINDS: readonly SumKind[] = ["tensOnes", "moreLess", "doubleHalf"];

/** How the game is played, in metres and seconds. */
export const PARKING = {
  /** Sums parked at that finish a game. */
  need: 3,
  /** The sums of each round: tens and ones, ten or one more or less, and doubles and halves. */
  kinds: KINDS,
  /** How much of the kart's pace the go pedal gives in the car park. */
  gear: 0.5,
  /** A kart has pulled up when it has moved slower than this for this long: longer than a kart is slow for when it only stops to back away. */
  slow: 1,
  settle: 0.6,
  /** It is neatly parked within this of the middle line of the bay, leaning no more than this from straight, and this far inside the open end. */
  neatSide: 0.6,
  neatLean: 0.35,
  neatIn: 0.9,
  /** After this many stops in other bays at one sum, or this long with it, the right bay lights up. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** The game is done only once there has been this long for a cheer. */
  cheer: 2.4,
} as const;

export type ParkPhase = "drive" | "finish" | "done";

export interface ParkState {
  phase: ParkPhase;
  round: number;
  seed: number;
  time: number;
  /** The game's own clock, which stands still whenever the game does. */
  played: number;
  /** When this part of the game began: this sum was asked, or the last one was parked at. */
  since: number;
  kart: Kart;
  /** The sum being asked, and whether it has been said yet. */
  sum: Sum;
  said: boolean;
  /** Every sum asked so far, as it is written: the one being asked is the last. */
  asked: readonly string[];
  /** The number on the sign of each bay. */
  shown: readonly number[];
  /** The other numbers parked at for this sum, and how many such stops that has been. */
  tried: readonly number[];
  slips: number;
  /** How many sums have been parked at. */
  right: number;
  /** How long the kart has been moving slowly enough to have pulled up. */
  still: number;
  /** The bay this stop has already been taken up with: it counts for nothing more until the kart has been out of it. */
  spent: number | null;
}

export type ParkEvent =
  /** A sum is asked, and the signs show these numbers: the first of the game, or the next after one is parked at. */
  | { type: "ask"; sum: Sum; shown: readonly number[]; first: boolean }
  /** The kart is parked in the bay with the answer; `neat` if it is straight and in the middle, and `right` is how many sums that makes. */
  | { type: "parked"; bay: number; answer: number; neat: boolean; right: number; need: number }
  /** The kart is parked in another bay, with `chosen` on its sign; `slips` is how many times that makes at this sum. */
  | { type: "slip"; bay: number; chosen: number; slips: number }
  /** The right bay has lit up. */
  | { type: "glow" }
  /** Something happened to the kart, for the sound of it. */
  | { type: "kart"; event: KartEvent }
  /** The last sum is parked at. */
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The longest pause made up for, in seconds: the kart takes a long moment in short steps of its own. */
const MAX_GAP = 0.1;

/**
 * A sum that has not been asked yet in this game, and a number for every
 * sign: its answer on any sign but that of bay `not` (the one the kart is
 * standing in, so that there is always somewhere to drive to), and the near
 * misses on the others in no order.
 */
function posed(round: number, seed: number, asked: readonly string[], not: number, course: ParkCourse): { sum: Sum; shown: number[] } {
  const rng = createRng(seed + asked.length * 7919);
  const sum = makeSum(PARKING.kinds[round - 1], rng, course.bays.length, asked);
  const place = pick(rng, course.bays.map((_, bay) => bay).filter((bay) => bay !== not));
  // The answers offered come in no order already: the wrong ones keep theirs, and the right one goes where the dice say.
  const shown = sum.choices.filter((number) => number !== sum.answer);
  shown.splice(place, 0, sum.answer);
  return { sum, shown };
}

/** A game of Park It! about to begin: the kart standing on the apron in front of the bays, and the first sum ready to be asked. */
export function startPark(round: number, seed: number, now: number, course: ParkCourse): ParkState {
  // A round there is none of is played like the nearest there is.
  const played = Math.max(1, Math.min(PARKING.kinds.length, round));
  const { sum, shown } = posed(played, seed, [], -1, course);
  return {
    phase: "drive",
    round: played,
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: parkedKart(course.start, course.world),
    sum,
    said: false,
    asked: [sum.text],
    shown,
    tried: [],
    slips: 0,
    right: 0,
    still: 0,
    spent: null,
  };
}

/** How a game is going: how many sums are parked at, and whether that finishes the round. */
export function parkResult(state: ParkState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: PARKING.need, passed: state.right >= PARKING.need };
}

/** Whether the sum being asked has come to its help: the right bay lit up. */
function lit(state: ParkState): boolean {
  return state.slips >= PARKING.glowAfter || state.played - state.since >= PARKING.glowTime;
}

/** How a bay looks: lit up as the one to park in, marked as one already parked in at this sum, or plain. */
export function bayLook(state: ParkState, bay: number): "plain" | "glow" | "tried" {
  const number = state.shown[bay];
  if (number === state.sum.answer) return lit(state) ? "glow" : "plain";
  return state.tried.includes(number) ? "tried" : "plain";
}

/** Where a kart is in a bay's own terms: how far past its middle the way a kart drives in, and how far to the right of its middle line. */
function within(bay: ParkBay, kart: Kart): { ahead: number; across: number } {
  const dx = kart.x - bay.x;
  const dz = kart.z - bay.z;
  const sin = Math.sin(bay.yaw);
  const cos = Math.cos(bay.yaw);
  return { ahead: dx * sin + dz * cos, across: dz * sin - dx * cos };
}

/** Whether the middle of a kart is over a bay. */
function over(bay: ParkBay, kart: Kart): boolean {
  const { ahead, across } = within(bay, kart);
  return Math.abs(ahead) <= bay.halfDepth && Math.abs(across) <= bay.halfWidth;
}

/** Whether a kart in a bay is neatly parked: near the middle line, right inside, and straight, whichever way round. */
function neat(bay: ParkBay, kart: Kart): boolean {
  const { ahead, across } = within(bay, kart);
  const sideways = Math.abs(Math.sin(kart.yaw - bay.yaw));
  return Math.abs(across) <= PARKING.neatSide && ahead >= PARKING.neatIn - bay.halfDepth && sideways <= Math.sin(PARKING.neatLean);
}

/** Moves the game on to `now`, with the child's pedals and wheel as they are. */
export function tickPark(state: ParkState, now: number, input: KartInput, course: ParkCourse): { state: ParkState; events: ParkEvent[] } {
  const events: ParkEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", sum: s.sum, shown: s.shown, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: ParkState, dt: number, input: KartInput, course: ParkCourse, events: ParkEvent[]): ParkState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  const driving = state.phase === "drive";
  // The kart is the child's to drive, in a low gear. Once the last sum is parked at it is left to roll to a stop: it was all but standing already.
  const hand = driving ? { ...input, throttle: Math.min(1, input.throttle) * PARKING.gear } : IDLE;
  // Held up at the back of a bay it is parked there: its nose is left alone until that stop has been told of, and comes round for the way out after that.
  const there = course.bays.findIndex((each) => over(each, state.kart));
  const moved = stepKart(state.kart, hand, dt, course.world, driving && (there < 0 || there === state.spent));
  for (const event of moved.events) events.push({ type: "kart", event });
  const kart = moved.kart;

  if (!driving) {
    if (played - state.since < PARKING.cheer) return { ...state, played, kart };
    events.push({ type: "done", passed: true });
    return { ...state, phase: "done" };
  }

  // The time counts only while the kart stands, or drives away from the bay.
  const since = onItsWay(kart, course.bays[state.shown.indexOf(state.sum.answer)]) ? state.since + dt : state.since;
  // Pulled up is as good as standing, whatever the pedals are doing: a kart that the posts at the back of a bay are holding has pulled up there.
  const pace = Math.hypot(kart.x - state.kart.x, kart.z - state.kart.z) / dt;
  const still = pace < PARKING.slow ? state.still + dt : 0;
  const bay = course.bays.findIndex((each) => over(each, kart));
  const spent = bay === state.spent ? bay : null;
  const on: ParkState = { ...state, played, since, kart, still, spent };
  if (bay < 0 || spent !== null || still < PARKING.settle) return helped(state, on, events);

  const number = state.shown[bay];
  if (number !== state.sum.answer) {
    const slips = state.slips + 1;
    events.push({ type: "slip", bay, chosen: number, slips });
    const tried = state.tried.includes(number) ? state.tried : [...state.tried, number];
    return helped(state, { ...on, tried, slips, spent: bay }, events);
  }

  const right = state.right + 1;
  events.push({ type: "parked", bay, answer: number, neat: neat(course.bays[bay], kart), right, need: PARKING.need });
  const parked: ParkState = { ...on, since: played, right, tried: [], slips: 0, spent: bay };
  if (right >= PARKING.need) {
    events.push({ type: "finish" });
    return { ...parked, phase: "finish" };
  }
  const next = posed(state.round, state.seed, state.asked, bay, course);
  events.push({ type: "ask", sum: next.sum, shown: next.shown, first: false });
  return { ...parked, sum: next.sum, shown: next.shown, asked: [...state.asked, next.sum.text] };
}

/** The game a moment on, with the help that has just come to the sum told of. */
function helped(before: ParkState, after: ParkState, events: ParkEvent[]): ParkState {
  if (!lit(before) && lit(after)) events.push({ type: "glow" });
  return after;
}
