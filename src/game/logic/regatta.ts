/**
 * Harbour Regatta of Puffin Harbour, with Gulliver.
 *
 * Milo sails his boat round the numbered buoys, one after another, and then
 * round again, with a few little boats for company: two laps of four buoys
 * against two boats at first, then two laps of six against three, and three
 * laps in the last round. The boat is the child's to sail all the way. A buoy
 * is rounded by sailing close by it, on either side; the next one is always
 * lit, and an arrow points to it.
 *
 * There is no clock. The other boats ease off when they get well ahead, the
 * race waits for Milo for as long as he likes, and whatever place he comes in
 * is cheered: the round is finished by sailing the course. Boats only ever
 * touch softly, and nobody is shoved off their way.
 */
import { createRng, randRange, shuffle } from "@/game/core/rng";
import { COMPASS, type CompassPoint } from "@/game/world/compass";
import { mooredBoat, partBoats, stepBoat, type Boat, type BoatWater } from "./boat";
import { IDLE, halting, wrapYaw, type KartEvent, type KartInput } from "./kart";
import { readySea, seaYaw } from "./seaWay";

/** The boats that sail along, each with a gull at the tiller. */
export const REGATTA_BOATS = ["teacup", "custard", "plum"] as const;
export type RegattaBoatId = (typeof REGATTA_BOATS)[number];

interface Point {
  x: number;
  z: number;
}

/** Where a round is sailed: the water, the buoys in order, where the boats line up (Milo's place first), and where they wait once they are home. */
export interface RegattaCourse {
  water: BoatWater;
  buoys: readonly Point[];
  grid: readonly { x: number; z: number; yaw: number }[];
  home: readonly Point[];
}

export const REGATTA = {
  laps: [2, 2, 3],
  boats: [2, 3, 3],
  /** Passing this near a buoy rounds it. */
  reach: 6.5,
  /** The gap a boat leaves between itself and the middle of a buoy it rounds. */
  berth: 2.8,
  /** The share of its push the quickest boat and the gentlest sail with in the first round, and how much more in each round after. */
  quickest: 0.78,
  gentlest: 0.6,
  roundPace: 0.04,
  /** This far ahead of Milo, or further, a boat goes this much slower. */
  ease: 0.45,
  easeOver: 35,
  /** Once home, a boat sails to its waiting place this gently and is there within this. */
  homePace: 0.45,
  homeNear: 3,
  /** Another buoy than the next one is told of at most this often, in seconds. */
  tellEvery: 6,
  /** With Go down for this long and no further than this from where he was, he is told how to get off; and again after so long. The pedal stays lit until he is this far away. */
  stood: 6,
  about: 1,
  backAgain: 9,
  clearOf: 3,
  /** Slower than this the boat lies still. */
  still: 0.5,
  /** No nearer to the next buoy by this much for this long, and he is told the way to it again; then less often. */
  nearer: 3,
  quiet: 14,
  quietAgain: 20,
  /** How long the cheer lasts, once Milo is home. */
  cheer: 2.6,
} as const;

/** Gulliver's words at the start: never a countdown in numbers. */
const READY_AT = [0.5, 1.5, 2.5] as const;
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

export type RegattaPhase = "ready" | "race" | "finish" | "done";

export interface RegattaSailor {
  boat: Boat;
  /** How many buoys it has rounded since the start. */
  rounded: number;
  /** Its place at the finish, from 1, once it is home. */
  home: number | null;
}

export interface RegattaRival extends RegattaSailor {
  id: RegattaBoatId;
  pace: number;
}

export interface RegattaState {
  phase: RegattaPhase;
  round: number;
  laps: number;
  /** How many buoys there are to a lap. */
  buoys: number;
  time: number;
  played: number;
  since: number;
  /** How many of the starting words have been said. */
  words: number;
  milo: RegattaSailor;
  rivals: readonly RegattaRival[];
  /** Milo's place as the race stands, from 1. */
  place: number;
  homes: number;
  /** When Milo was last told that the buoy he is at is not the next one. */
  told: number;
  /** Which rivals were touching Milo's boat a moment ago. */
  touching: readonly boolean[];
  /** The nearest he has been to the next buoy, and since when he has come no nearer or been told of it. */
  nearest: number;
  quietSince: number;
  /** Where he has been held up, and for how long. */
  held: Point;
  stood: number;
  /** What he has been told, until it is done; and where he was then. */
  hint: RegattaHint | null;
  stuck: Point;
}

/** What Milo is told when he gets nowhere: to hold Brake and come off what he is up against, or where the next buoy lies. */
export type RegattaHint = "back" | "way";

export type RegattaEvent =
  | { type: "ready" }
  | { type: "steady" }
  /** Off they go: the first buoy, and which way it lies. */
  | { type: "go"; next: number; point: CompassPoint }
  /** Milo rounded a buoy; the next one, and which way it lies from him. Numbers count from 1. */
  | { type: "buoy"; buoy: number; next: number; point: CompassPoint }
  /** Milo is on a new lap, counted from 1. */
  | { type: "lap"; lap: number; last: boolean }
  /** Milo is at a buoy that is not the next one. */
  | { type: "astray"; at: number; next: number; point: CompassPoint }
  /** Milo is getting nowhere, and is told what to do; the next buoy, and which way it lies. */
  | { type: "hint"; hint: RegattaHint; next: number; point: CompassPoint }
  | { type: "place"; place: number; was: number }
  | { type: "nudge"; boat: RegattaBoatId; speed: number }
  | { type: "kart"; event: KartEvent }
  | { type: "home"; boat: RegattaBoatId; placing: number }
  | { type: "finish"; placing: number; boats: number }
  | { type: "done"; placing: number; passed: true };

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Which of the eight points of the compass one place lies towards from another. */
export function pointTowards(from: Point, to: Point): CompassPoint {
  // North is the way z falls, and east the way x rises: so many eighths of a turn clockwise from north.
  const eighths = Math.round(Math.atan2(to.x - from.x, -(to.z - from.z)) / (Math.PI / 4));
  return COMPASS[(eighths + COMPASS.length) % COMPASS.length];
}

/** The buoy a boat has to round next, counting from 0. */
export const nextBuoy = (state: Pick<RegattaState, "buoys">, sailor: Pick<RegattaSailor, "rounded">): number => sailor.rounded % state.buoys;

/** How far along the course a boat is, in metres: so far for every buoy rounded, less what is still to go to the next. */
function sailedSoFar(course: RegattaCourse, sailor: RegattaSailor): number {
  const { buoys } = course;
  let far = 0;
  for (let i = 1; i <= sailor.rounded; i++) far += apart(buoys[i % buoys.length], buoys[i - 1 < 0 ? 0 : (i - 1) % buoys.length]);
  return far - apart(sailor.boat, buoys[sailor.rounded % buoys.length]);
}

export function startRegatta(round: number, seed: number, now: number, course: RegattaCourse): RegattaState {
  readySea(course.water, course.buoys);
  const played = Math.max(1, Math.min(3, Math.round(round)));
  const rng = createRng(seed);
  const count = REGATTA.boats[played - 1];
  const paces = shuffle(
    rng,
    Array.from({ length: count }, (_, i) => REGATTA.quickest - ((REGATTA.quickest - REGATTA.gentlest) * i) / (count - 1) + REGATTA.roundPace * (played - 1) + randRange(rng, -0.015, 0.015)),
  );
  return {
    phase: "ready",
    round: played,
    laps: REGATTA.laps[played - 1],
    buoys: course.buoys.length,
    time: now,
    played: 0,
    since: 0,
    words: 0,
    milo: { boat: mooredBoat(course.grid[0]), rounded: 0, home: null },
    rivals: paces.map((pace, i) => ({ id: REGATTA_BOATS[i], pace, boat: mooredBoat(course.grid[i + 1]), rounded: 0, home: null })),
    place: count + 1,
    homes: 0,
    told: -Infinity,
    touching: paces.map(() => false),
    nearest: Infinity,
    quietSince: 0,
    held: { x: 0, z: 0 },
    stood: 0,
    hint: null,
    stuck: { x: 0, z: 0 },
  };
}

/** The lap Milo is on, from 1. */
export const lapNow = (state: RegattaState): number => Math.min(state.laps, Math.floor(state.milo.rounded / state.buoys) + 1);

/** Where a boat steers for a buoy: a little to one side of it, on the side away from the middle of the course, so that it goes round the outside. */
function roundingSpot(course: RegattaCourse, index: number): Point {
  const buoy = course.buoys[index];
  const n = course.buoys.length;
  const cx = course.buoys.reduce((sum, b) => sum + b.x, 0) / n;
  const cz = course.buoys.reduce((sum, b) => sum + b.z, 0) / n;
  const out = Math.hypot(buoy.x - cx, buoy.z - cz) || 1;
  return { x: buoy.x + ((buoy.x - cx) / out) * REGATTA.berth, z: buoy.z + ((buoy.z - cz) / out) * REGATTA.berth };
}

/** The wheel and the pedal for a boat that sails itself towards a spot. */
function steerFor(boat: Boat, to: Point, pace: number): KartInput {
  const off = wrapYaw(Math.atan2(to.x - boat.x, to.z - boat.z) - boat.yaw);
  // Turning the wheel right takes the heading down.
  const steer = Math.max(-1, Math.min(1, -off * 1.8));
  return { steer, throttle: pace * (Math.abs(off) > 1.2 ? 0.6 : 1), brake: 0 };
}

/** The arrow goes for a buoy to well within where passing it rounds it. */
const ARROW_WITHIN = REGATTA.reach - 2;

/** Which way to head for the next buoy, round whatever is in between, and how far off it is, for the arrow. */
export function regattaGuide(state: RegattaState, course: RegattaCourse): { yaw: number; distance: number } | null {
  if (state.phase !== "race") return null;
  const index = nextBuoy(state, state.milo);
  return { yaw: seaYaw(course.water, course.buoys, index, ARROW_WITHIN, state.milo.boat), distance: apart(state.milo.boat, course.buoys[index]) };
}

export function tickRegatta(state: RegattaState, now: number, input: KartInput, course: RegattaCourse): { state: RegattaState; events: RegattaEvent[] } {
  const events: RegattaEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let s = state;
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    s = step(s, dt, input, course, events);
    left -= dt;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: RegattaState, dt: number, input: KartInput, course: RegattaCourse, events: RegattaEvent[]): RegattaState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  if (state.phase === "ready") {
    let { words } = state;
    while (words < READY_AT.length && played >= READY_AT[words]) {
      if (words === 0) events.push({ type: "ready" });
      else if (words === 1) events.push({ type: "steady" });
      else events.push({ type: "go", next: 1, point: pointTowards(state.milo.boat, course.buoys[0]) });
      words++;
    }
    return { ...state, played, words, phase: words === READY_AT.length ? "race" : "ready" };
  }

  const racing = state.phase === "race";
  const moved = stepBoat(state.milo.boat, racing ? input : state.milo.boat.speed > 0.5 ? halting(state.milo.boat) : IDLE, dt, course.water, racing);
  for (const event of moved.events) events.push({ type: "kart", event });
  let milo: RegattaSailor = { ...state.milo, boat: moved.kart };

  const mine = sailedSoFar(course, state.milo);
  const finish = state.laps * state.buoys;
  let homes = state.homes;
  const rivals = state.rivals.map((rival): RegattaRival => {
    if (rival.home !== null) {
      const spot = course.home[(rival.home - 1) % course.home.length];
      const there = apart(rival.boat, spot) < REGATTA.homeNear;
      return { ...rival, boat: stepBoat(rival.boat, there ? IDLE : steerFor(rival.boat, spot, REGATTA.homePace), dt, course.water).kart };
    }
    const ahead = sailedSoFar(course, rival) - mine;
    const pace = rival.pace * (1 - REGATTA.ease * Math.max(0, Math.min(1, ahead / REGATTA.easeOver)));
    const index = nextBuoy(state, rival);
    const boat = stepBoat(rival.boat, steerFor(rival.boat, roundingSpot(course, index), pace), dt, course.water).kart;
    if (apart(boat, course.buoys[index]) > REGATTA.berth + 1.5) return { ...rival, boat };
    const rounded = rival.rounded + 1;
    if (rounded < finish) return { ...rival, boat, rounded };
    homes++;
    events.push({ type: "home", boat: rival.id, placing: homes });
    return { ...rival, boat, rounded, home: homes };
  });

  // Boats that touch are nudged apart: Milo's with each, and they with one another.
  const touching = rivals.map((rival, i) => {
    const met = partBoats(milo.boat, rival.boat);
    if (!met) return false;
    milo = { ...milo, boat: met.a };
    rivals[i] = { ...rival, boat: met.b };
    if (!state.touching[i]) events.push({ type: "nudge", boat: rival.id, speed: met.closing });
    return true;
  });
  for (let i = 0; i < rivals.length; i++) {
    for (let k = i + 1; k < rivals.length; k++) {
      const met = partBoats(rivals[i].boat, rivals[k].boat);
      if (!met) continue;
      rivals[i] = { ...rivals[i], boat: met.a };
      rivals[k] = { ...rivals[k], boat: met.b };
    }
  }

  const on: RegattaState = { ...state, played, milo, rivals, homes, touching };
  if (!racing) {
    if (played - state.since < REGATTA.cheer) return on;
    events.push({ type: "done", placing: milo.home!, passed: true });
    return { ...on, phase: "done" };
  }
  return placed(helped(marked(on, course, events), dt, input, course, events), course, events);
}

/** The pedal to light: Brake until he has come off what held him up, or Go for a child who has been told the way and lies still. */
export function regattaGlow({ phase, hint, milo }: Pick<RegattaState, "phase" | "hint" | "milo">): "go" | "brake" | null {
  if (phase !== "race" || hint === null) return null;
  if (hint === "back") return "brake";
  return Math.abs(milo.boat.speed) < REGATTA.still ? "go" : null;
}

/** A child who gets nowhere is told what to do, now and then: how to come off the beach, or where the next buoy lies. */
function helped(state: RegattaState, dt: number, input: KartInput, course: RegattaCourse, events: RegattaEvent[]): RegattaState {
  if (state.phase !== "race") return state;
  const { boat } = state.milo;
  const next = nextBuoy(state, state.milo);
  const far = apart(boat, course.buoys[next]);
  const moved = apart(boat, state.held) > REGATTA.about || input.brake >= 0.2;
  const pushing = input.throttle > 0.2 && input.brake < 0.2;
  // A pedal let go for a moment is still the same push.
  const stood = moved ? 0 : state.stood + (pushing ? dt : 0);
  const s: RegattaState = { ...state, stood, held: moved ? { x: boat.x, z: boat.z } : state.held };
  const tell = (hint: RegattaHint): RegattaState => {
    events.push({ type: "hint", hint, next: next + 1, point: pointTowards(boat, course.buoys[next]) });
    return { ...s, hint, stood: 0, nearest: far, quietSince: state.played, stuck: { x: boat.x, z: boat.z } };
  };
  if (state.hint === "back") {
    if (apart(boat, state.stuck) >= REGATTA.clearOf) return { ...s, hint: null, nearest: far, quietSince: state.played };
    return stood >= REGATTA.backAgain ? tell("back") : s;
  }
  if (stood >= REGATTA.stood) return tell("back");
  if (far <= state.nearest - REGATTA.nearer) return { ...s, hint: null, nearest: far, quietSince: state.played };
  return state.played - state.quietSince >= (state.hint === "way" ? REGATTA.quietAgain : REGATTA.quiet) ? tell("way") : s;
}

/** Milo at a buoy: the next one is rounded, and at any other he is told which it is. */
function marked(state: RegattaState, course: RegattaCourse, events: RegattaEvent[]): RegattaState {
  const { milo } = state;
  const next = nextBuoy(state, milo);
  if (apart(milo.boat, course.buoys[next]) > REGATTA.reach) {
    const last = (next + state.buoys - 1) % state.buoys;
    const at = course.buoys.findIndex((buoy, i) => i !== last && apart(milo.boat, buoy) <= REGATTA.reach);
    if (at < 0 || state.played - state.told < REGATTA.tellEvery) return state;
    events.push({ type: "astray", at: at + 1, next: next + 1, point: pointTowards(milo.boat, course.buoys[next]) });
    return { ...state, told: state.played, quietSince: state.played };
  }
  const rounded = milo.rounded + 1;
  if (rounded >= state.laps * state.buoys) {
    const placing = state.homes + 1;
    events.push({ type: "finish", placing, boats: state.rivals.length + 1 });
    return { ...state, phase: "finish", since: state.played, homes: placing, place: placing, milo: { ...milo, rounded, home: placing } };
  }
  const then = rounded % state.buoys;
  events.push({ type: "buoy", buoy: next + 1, next: then + 1, point: pointTowards(milo.boat, course.buoys[then]) });
  if (then === 0) {
    const lap = rounded / state.buoys + 1;
    events.push({ type: "lap", lap, last: lap === state.laps });
  }
  return { ...state, milo: { ...milo, rounded }, hint: null, nearest: Infinity, quietSince: state.played };
}

function placed(state: RegattaState, course: RegattaCourse, events: RegattaEvent[]): RegattaState {
  if (state.phase !== "race") return state;
  const mine = sailedSoFar(course, state.milo);
  // A boat has to get a little way past another to take its place, so that two side by side do not swap to and fro.
  const place = 1 + state.rivals.filter((rival) => rival.home !== null || sailedSoFar(course, rival) > mine).length;
  if (place === state.place) return state;
  const sure = state.rivals.every((rival) => rival.home !== null || Math.abs(sailedSoFar(course, rival) - mine) > 1);
  if (!sure) return state;
  events.push({ type: "place", place, was: state.place });
  return { ...state, place };
}
