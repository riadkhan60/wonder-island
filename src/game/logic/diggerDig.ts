/**
 * Digger Dig of Builder's Town, at the sand pile by the building site.
 *
 * A truck backs up to the site with its boxes showing, and Milo fills it with
 * the digger: drive to the sand pile and press Scoop to fill the bucket, then
 * drive to the truck and press Scoop again to tip it in. The truck counts each
 * scoop on from what it held already, and drives away the moment it is full;
 * then the next one comes. The first round's three trucks take one to three
 * scoops, the second's two take four to six, and in the third two ten-box
 * trucks come already holding a few, so the counting goes on to ten.
 *
 * There is no clock and nothing to lose. Scoop pressed away from the pile and
 * the truck, or with the bucket the wrong way for where it is, only nudges; a
 * full truck takes no more; and for the first scoop of all, after two nudges,
 * or a long while without a scoop, the way to the pile or the truck lights up.
 */
import { createRng, pick, type Rng } from "@/game/core/rng";
import { halting, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

/**
 * Where the game is played: ground to drive on, where the digger starts, the
 * sand pile, and where the trucks stand. `reach` is how near the digger's
 * middle must be for its arm to reach.
 */
export interface DigCourse {
  world: KartWorld;
  start: { x: number; z: number; yaw: number };
  pile: { x: number; z: number; reach: number };
  truck: { x: number; z: number; yaw: number; reach: number };
}

/** How the game is played, in scoops, metres and seconds. */
export const DIGGING = {
  /**
   * Each round's trucks: how many of them finish it, and how many scoops an empty truck takes, from the first
   * number to the second; or, in the last round, how many boxes the truck has
   * and how many of them hold sand when it comes.
   */
  rounds: [
    { trucks: 3, need: [1, 3] },
    { trucks: 2, need: [4, 6] },
    { trucks: 2, fill: 10, already: [3, 7] },
  ],
  /** The digger's low gear: the share of the go pedal it passes on. */
  gear: 0.6,
  /** How long the bucket takes to come up full from the pile, and to tip into the truck. */
  scoopTime: 0.8,
  tipTime: 0.8,
  /** The share of a scoop by which the bucket has come up full, and of a tip by which the sand is in the truck: what is drawn and what is heard both keep to it. */
  pour: 0.55,
  /** How long a full truck takes to drive away before the next one is there. */
  leave: 2.2,
  /** How long without a scoop before the way lights up. */
  glowTime: WAIT.help,
  /** Nudges since the last scoop that light the way at once. */
  nudges: 2,
  /** How long the cheer lasts after the last truck, before the game is done. */
  cheer: 2.4,
} as const;

export type DigPhase = "dig" | "finish" | "done";

/** The digger's bucket: empty, going into the pile, full, or tipping into the truck. */
export type Bucket = "empty" | "scooping" | "full" | "tipping";

/** The truck at the site: its boxes, how many held sand when it came, how many hold sand now, and when it set off, once it is full and driving away. */
export interface DigTruck {
  boxes: number;
  already: number;
  load: number;
  leaving: number | null;
}

export interface DigState {
  phase: DigPhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the last scoop was, or the last truck came or filled up: the glow and the cheer count from it. */
  since: number;
  kart: Kart;
  bucket: Bucket;
  /** When the bucket stops moving, while it is scooping or tipping. */
  busy: number;
  truck: DigTruck;
  /** Trucks filled, and the trucks that finish the round. */
  right: number;
  need: number;
  /** Whether the first truck has been told of. */
  said: boolean;
  /** Trucks that have come so far, the one at the site among them. */
  asked: number;
  /** Nudges since the last scoop, or since the truck at the site came. */
  nudges: number;
  /** Whether the way to the pile or the truck is lit. */
  lit: boolean;
}

export type DigEvent =
  /** A truck has come, with `boxes` in all and sand in `already` of them. */
  | { type: "ask"; boxes: number; already: number; first: boolean }
  /** The bucket went into the pile. */
  | { type: "scoop" }
  /** A bucketful went into the truck, which now has sand in `load` of its `boxes`. */
  | { type: "tip"; load: number; boxes: number }
  /** The truck is full and drives away: `right` trucks filled of the `need`. */
  | { type: "full"; right: number; need: number }
  /** Scoop was pressed where it could do nothing: away from the pile and the truck, at the pile with the bucket full, or at the truck with it empty. */
  | { type: "nudge"; why: "far" | "bucketFull" | "bucketEmpty" }
  | { type: "glow" }
  | { type: "kart"; event: KartEvent }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: DigState; events: DigEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** Spreads the seeds of a round's trucks apart. */
const SPREAD = 7919;

const moving = (bucket: Bucket) => bucket === "scooping" || bucket === "tipping";

/** A whole number from the first of `range` to the second, other than `not`. */
function choose(rng: Rng, range: readonly [number, number], not: number | undefined): number {
  const choices: number[] = [];
  for (let n = range[0]; n <= range[1]; n++) if (n !== not) choices.push(n);
  return pick(rng, choices);
}

/**
 * The `n`th truck of a round, counting from 0, dealt from the seed so that the
 * same seed brings the same trucks. It never takes as many scoops as the truck
 * before it.
 */
function dealt(round: number, seed: number, n: number, before: DigTruck | null): DigTruck {
  const rng = createRng(seed + n * SPREAD);
  const plan = DIGGING.rounds[round - 1];
  if ("fill" in plan) {
    const already = choose(rng, plan.already, before?.already);
    return { boxes: plan.fill, already, load: already, leaving: null };
  }
  const boxes = choose(rng, plan.need, before?.boxes);
  return { boxes, already: 0, load: 0, leaving: null };
}

/** Whether the digger is near enough to a place for its arm to reach it. The arm swings round, so the way the digger faces does not matter. */
function near(kart: Kart, place: { x: number; z: number; reach: number }): boolean {
  return Math.hypot(kart.x - place.x, kart.z - place.z) <= place.reach;
}

/** A round of Digger Dig: the digger at its start with its bucket empty, and the first truck waiting at the site. A round there is none of is played as the nearest there is. */
export function startDig(round: number, seed: number, now: number, course: DigCourse): DigState {
  const at = Math.max(1, Math.min(DIGGING.rounds.length, round));
  return {
    phase: "dig",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: parkedKart(course.start, course.world),
    bucket: "empty",
    busy: 0,
    truck: dealt(at, seed, 0, null),
    right: 0,
    need: DIGGING.rounds[at - 1].trucks,
    said: false,
    asked: 1,
    nudges: 0,
    lit: false,
  };
}

/** The game a moment on, with the digger driven as the child drives it. The first tick tells of the first truck. */
export function tickDig(state: DigState, now: number, input: KartInput, course: DigCourse): Played {
  const events: DigEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", boxes: s.truck.boxes, already: s.truck.already, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: DigState, dt: number, input: KartInput, course: DigCourse, events: DigEvent[]): DigState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  // The digger is the child's to drive, in its low gear; it stands still while the bucket moves, and once the last truck is full.
  const free = state.phase === "dig" && !moving(state.bucket);
  const hand = free ? { ...input, throttle: Math.min(1, input.throttle) * DIGGING.gear } : halting(state.kart);
  // At the pile with the bucket empty, or at the truck with it full, it is where it should be: its nose stays where it is, however long Go is held.
  const moved = stepKart(state.kart, hand, dt, course.world, free && scoopWould(state, course) === null);
  for (const event of moved.events) events.push({ type: "kart", event });
  // The light waits while the digger is on its way to where it is wanted.
  const goal = state.bucket === "full" ? course.truck : course.pile;
  const since = free && onItsWay(moved.kart, goal) ? state.since + dt : state.since;
  const on: DigState = { ...state, played, since, kart: moved.kart };

  if (state.phase === "finish") {
    if (played - state.since < DIGGING.cheer) return on;
    events.push({ type: "done", passed: true });
    return { ...on, phase: "done" };
  }
  const settled = stilled(on, events);
  if (settled.phase !== "dig") return settled;
  return helped(arrived(settled, events), events);
}

/** The bucket at the end of its scoop or its tip. A tip that fills the truck sends it away, and the last truck filled finishes the round. */
function stilled(state: DigState, events: DigEvent[]): DigState {
  if (!moving(state.bucket) || state.played < state.busy) return state;
  if (state.bucket === "scooping") return { ...state, bucket: "full" };
  const emptied: DigState = { ...state, bucket: "empty" };
  if (state.truck.load < state.truck.boxes) return emptied;
  const right = state.right + 1;
  events.push({ type: "full", right, need: state.need });
  const sent: DigState = { ...emptied, right, since: state.played, truck: { ...state.truck, leaving: state.played } };
  if (right < state.need) return sent;
  events.push({ type: "finish" });
  return { ...sent, phase: "finish", lit: false };
}

/** The next truck, once the full one has driven away. It is a fresh start: the glow and the nudges count again from it. */
function arrived(state: DigState, events: DigEvent[]): DigState {
  const { leaving } = state.truck;
  if (leaving === null || state.played - leaving < DIGGING.leave) return state;
  const truck = dealt(state.round, state.seed, state.asked, state.truck);
  events.push({ type: "ask", boxes: truck.boxes, already: truck.already, first: false });
  return { ...state, truck, asked: state.asked + 1, since: state.played, nudges: 0, lit: false };
}

/** The way lit, after a long while without a scoop. */
function helped(state: DigState, events: DigEvent[]): DigState {
  if (state.lit || state.played - state.since < DIGGING.glowTime) return state;
  events.push({ type: "glow" });
  return { ...state, lit: true };
}

/** The bucket set moving. That is a scoop: the glow and the nudges count again from it. */
function dug(state: DigState, bucket: "scooping" | "tipping", takes: number, event: DigEvent): Played {
  return { state: { ...state, bucket, busy: state.played + takes, since: state.played, nudges: 0, lit: false }, events: [event] };
}

/** Scoop pressed where it can do nothing. Enough of these since the last scoop light the way. */
function nudged(state: DigState, why: "far" | "bucketFull" | "bucketEmpty"): Played {
  const nudges = state.nudges + 1;
  const events: DigEvent[] = [{ type: "nudge", why }];
  if (state.lit || nudges < DIGGING.nudges) return { state: { ...state, nudges }, events };
  events.push({ type: "glow" });
  return { state: { ...state, nudges, lit: true }, events };
}

/**
 * Scoop pressed. With the bucket empty at the pile it goes in for sand; with
 * it full at the truck it tips in. Anywhere else it nudges. While the bucket
 * is still moving, or the truck is full and driving away, it does nothing.
 */
export function scoopDig(state: DigState, course: DigCourse): Played {
  if (state.phase !== "dig" || moving(state.bucket)) return { state, events: [] };
  const atPile = near(state.kart, course.pile);
  const atTruck = near(state.kart, course.truck);
  if (state.bucket === "empty") {
    if (atPile) return dug(state, "scooping", DIGGING.scoopTime, { type: "scoop" });
    return nudged(state, atTruck ? "bucketEmpty" : "far");
  }
  if (!atTruck) return nudged(state, atPile ? "bucketFull" : "far");
  // A truck takes no more than it has room for: a full one is already on its way.
  if (state.truck.leaving !== null || state.truck.load >= state.truck.boxes) return { state, events: [] };
  const load = state.truck.load + 1;
  return dug({ ...state, truck: { ...state.truck, load } }, "tipping", DIGGING.tipTime, { type: "tip", load, boxes: state.truck.boxes });
}

/**
 * What Scoop would do where the digger stands: go in for sand, tip into the
 * truck, or neither. The Scoop button on screen glows by it while the way is
 * lit, so a child led to the pile or the truck sees the moment to press.
 */
export function scoopWould(state: DigState, course: DigCourse): "scoop" | "tip" | null {
  if (state.phase !== "dig" || moving(state.bucket)) return null;
  if (state.bucket === "empty") return near(state.kart, course.pile) ? "scoop" : null;
  if (!near(state.kart, course.truck)) return null;
  return state.truck.leaving !== null || state.truck.load >= state.truck.boxes ? null : "tip";
}

/** How the round went: trucks filled, trucks needed, and whether that was all of them. */
export function digResult(state: DigState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/** The first bucketful of the game: the way lights from the start for it, to show once where the sand is and where it goes. */
const isFirst = (state: DigState) => state.round === 1 && state.asked === 1 && state.truck.load === 0 && state.said;

/** Where the light points while the way is lit: to the truck with the bucket full, and to the pile otherwise. */
export function digGlow(state: DigState): "pile" | "truck" | null {
  if (state.phase !== "dig" || !(state.lit || isFirst(state))) return null;
  return state.bucket === "full" ? "truck" : "pile";
}

/**
 * The way to the place that is lit, from where the digger stands: its
 * heading, as a kart's is, and how far off it is. The light itself is out of
 * sight whenever the digger is turned away from it, so an arrow on Digby's
 * card points along this way; there is none while nothing is lit. The site
 * is open ground, so the way is a straight line.
 */
export function digGuide(state: DigState, course: DigCourse): { yaw: number; distance: number } | null {
  const lit = digGlow(state);
  if (!lit) return null;
  const place = lit === "truck" ? course.truck : course.pile;
  const x = place.x - state.kart.x;
  const z = place.z - state.kart.z;
  return { yaw: Math.atan2(x, z), distance: Math.hypot(x, z) };
}
