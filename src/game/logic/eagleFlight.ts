/**
 * Flying with Skye the eagle, round Breezy Peaks.
 *
 * Milo rides on Skye's back once round her loop in the sky. She flies by
 * herself: a child only steers her up or down. Before each place on the loop
 * she says where she would like to go: through the high hoop or the low one,
 * over the rainbow or under it, over the cloud or under it. That is the whole
 * lesson, the words for where things are.
 *
 * There is no clock, and nothing can go wrong. A child who has not chosen as
 * Skye comes to a place finds her hovering there, waiting, for as long as they
 * like. Once they have chosen, she glides through the middle of the hoop, or
 * well over or under the rainbow or cloud, so she never touches a thing. A
 * place passed the other way just comes round again on the next lap, with a
 * little more help. The first round is the hoops, the second the rainbows and
 * clouds, and the third all of them, landing once six are done.
 *
 * The stars in the sky are picked up on the way, whichever way she flies.
 */
import { createRng } from "@/game/core/rng";
import type { CueLevel } from "./sledRace";
import { CALL_SOON, againAfter } from "./waiting";

export type Want = "high" | "low" | "over" | "under";

/** True for the ways that go up: through the high hoop, or over. */
export function isUp(want: Want): boolean {
  return want === "high" || want === "over";
}

export type SkyKind = "hoops" | "rainbow" | "cloud" | "arch";

/** The loop a flight goes round. Distances are round the loop from where a flight joins it. */
export interface FlightCourse {
  length: number;
  /** The places on the loop, in the order Skye meets them. */
  sites: readonly { id: string; kind: SkyKind; at: number }[];
  /** Where the stars in the sky are. */
  stars: readonly number[];
  /** How far above and below the loop Skye can be steered. */
  up: number;
  down: number;
  /** How far she flies to get home to her nest from `flown` round the loop, `rise` above it. */
  home(flown: number, rise: number): number;
}

/** How Skye flies, in metres and seconds. */
export const FLIGHT = {
  /** Seconds to rise from the nest to the loop, and the shortest glide back down to it. */
  takeoff: 3,
  landing: 3,
  /** How fast she glides home on average: from further round the loop the glide takes longer. */
  homeSpeed: 8,
  /** Her speed round the loop. */
  speed: 8.5,
  /** How quickly she gathers speed again after hovering, and how gently she slows to hover. */
  accel: 3,
  slow: 2.2,
  /** How fast she climbs or dives while steered, and is eased to the height she is going through. */
  climb: 2.8,
  ease: 3.5,
  /** How fast she drifts back to the middle of her loop between places, until the child steers for the next. */
  level: 2,
  /**
   * How far above or below the loop the middle of a high or low hoop is, and
   * the way over or under: far enough apart for two hoops round Skye with
   * Milo on her back, each with room to spare.
   */
  lane: 2.6,
  /** How far before a place she asks about it, and from where she slows to hover if the child has not chosen. */
  callAhead: 30,
  decideAhead: 18,
  /** From here she is eased to the chosen height, and holds it until she is past. */
  guideAhead: 9,
  /** Within this of a place she holds her height exactly, whichever way she is steered. */
  passZone: 3,
  /** How far off the middle of the loop counts as having chosen. */
  decided: 0.35,
  /** Where she asks again of a child steering the other way. */
  remindAhead: 12,
} as const;

/** `from` moved towards `to` by at most `most`. */
function towards(from: number, to: number, most: number): number {
  return from + Math.max(-most, Math.min(most, to - from));
}

/** Places done in the third round to land. */
const THIRD_ROUND_NEEDS = 6;

/** The longest step of a flight in one go, in seconds; a longer pause is taken in steps. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

export type FlightPhase = "takeoff" | "loop" | "landing" | "done";

export interface FlightState {
  phase: FlightPhase;
  round: number;
  /** Where Skye would like to go at each place, and which places are still to do. */
  wants: readonly Want[];
  pending: readonly boolean[];
  /** How many times each place has been passed the other way. */
  misses: readonly number[];
  since: number;
  time: number;
  /** How many seconds her glide home takes: set as she heads home, longer the further she has to fly. */
  landing: number;
  /** How far round the loop she has flown since joining it, lap after lap. */
  flown: number;
  /** How far above (or below, when less than 0) the loop she is. */
  rise: number;
  speed: number;
  /** The next pass of a place: laps flown × places + the place. */
  nextPass: number;
  /** The last pass she asked about, said again, hovered at, and held her height for. */
  calledPass: number;
  remindedPass: number;
  remindedAt: number;
  /** How often she has asked again while she hovers there. */
  reminds: number;
  hoveredPass: number;
  lockPass: number;
  lockSide: -1 | 0 | 1;
  /** The pass the child last steered for, and which way: she carries on that way by herself when they let go. */
  answeredPass: number;
  answerSide: -1 | 0 | 1;
  /** Which stars in the sky she has passed this flight. */
  starsSeen: readonly boolean[];
  /** Whether she has said she is taking off. */
  said: boolean;
  /** Whether a child asked to go home while she was still rising: she turns for home as soon as she is up. */
  homeward: boolean;
}

export type FlightEvent =
  | { type: "takeoff" }
  /** Skye asks about the next place: where she would like to go, and how much help to show. */
  | { type: "call"; site: number; want: Want; cue: CueLevel }
  /** She asks again: the child is steering the other way, or she is hovering. */
  | { type: "remind"; site: number; want: Want }
  /** She is hovering in front of a place, waiting for the child to choose. */
  | { type: "hover"; site: number; want: Want }
  /** She went the way she asked. */
  | { type: "through"; site: number; want: Want }
  /** She went the other way: the place comes round again. */
  | { type: "missed"; site: number; want: Want; went: Want }
  | { type: "star"; index: number }
  /** A lap is done with places still to do: round again. */
  | { type: "lap"; lap: number }
  /** She heads home to the nest. */
  | { type: "home" }
  | { type: "landed" };

/** How much help to show at a place: the most in the first round, less after, and more each time it is missed. */
export function flightCue(round: number, misses: number): CueLevel {
  return Math.max(0, Math.min(2, 2 - (round - 1) + misses)) as CueLevel;
}

/** The places a round asks about: the hoops, then the rainbows and clouds, then all of them. */
export function roundSites(round: number, course: FlightCourse): number[] {
  const all = course.sites.map((_, i) => i);
  if (round === 1) return all.filter((i) => course.sites[i].kind === "hoops");
  if (round === 2) return all.filter((i) => course.sites[i].kind !== "hoops");
  return all;
}

/** Where Skye would like to go at each place, from a seed: in each round, some up and some down. */
export function flightCalls(seed: number, course: FlightCourse): Want[] {
  const rng = createRng(seed);
  const ups = course.sites.map(() => rng() < 0.5);
  for (const round of [1, 2]) {
    const sites = roundSites(round, course);
    if (sites.length > 1 && sites.every((i) => ups[i] === ups[sites[0]])) {
      const flip = sites[Math.floor(rng() * sites.length)];
      ups[flip] = !ups[flip];
    }
  }
  return course.sites.map((site, i) => (site.kind === "hoops" ? (ups[i] ? "high" : "low") : ups[i] ? "over" : "under"));
}

/** Sets up a flight: Milo on Skye's back in the nest, about to take off. */
export function startFlight(round: number, seed: number, now: number, course: FlightCourse): FlightState {
  const active = new Set(roundSites(round, course));
  return {
    phase: "takeoff",
    round,
    wants: flightCalls(seed, course),
    pending: course.sites.map((_, i) => active.has(i)),
    misses: course.sites.map(() => 0),
    since: now,
    time: now,
    landing: FLIGHT.landing,
    flown: 0,
    rise: 0,
    speed: FLIGHT.speed,
    nextPass: 0,
    calledPass: -1,
    remindedPass: -1,
    remindedAt: -Infinity,
    reminds: 0,
    hoveredPass: -1,
    lockPass: -1,
    lockSide: 0,
    answeredPass: -1,
    answerSide: 0,
    starsSeen: course.stars.map(() => false),
    said: false,
    homeward: false,
  };
}

/** Skye turns for home at `t`, gliding there at her gliding speed however far it is. */
function headHome(state: FlightState, t: number, course: FlightCourse): FlightState {
  const landing = Math.max(FLIGHT.landing, course.home(state.flown, state.rise) / FLIGHT.homeSpeed);
  return { ...state, phase: "landing", since: t, landing };
}

/**
 * Skye heads straight home, whenever a child would like to stop. Still
 * rising from her nest, she says so at once and rises on up to her loop,
 * where she has room to turn.
 */
export function landNow(state: FlightState, now: number, course: FlightCourse): { state: FlightState; events: FlightEvent[] } {
  if (state.phase === "landing" || state.phase === "done" || state.homeward) return { state, events: [] };
  if (state.phase === "takeoff") return { state: { ...state, homeward: true }, events: [{ type: "home" }] };
  return { state: { ...headHome(state, now, course), time: now }, events: [{ type: "home" }] };
}

/** How many places a flight needs done to land. */
function needed(state: FlightState, course: FlightCourse): number {
  const active = roundSites(state.round, course).length;
  return state.round >= 3 ? Math.min(THIRD_ROUND_NEEDS, active) : active;
}

/** Whether a flight has done all its round asks, rather than been brought home early. */
export function flightComplete(state: FlightState, course: FlightCourse): boolean {
  return state.pending.filter((p, i) => !p && roundSites(state.round, course).includes(i)).length >= needed(state, course);
}

function passPos(pass: number, course: FlightCourse): number {
  const n = course.sites.length;
  return Math.floor(pass / n) * course.length + course.sites[pass % n].at;
}

/** The next place still to do ahead of Skye: which it is, which pass of it, and how far round it is. */
export function upcomingSite(state: FlightState, course: FlightCourse): { index: number; pass: number; pos: number } | null {
  const n = course.sites.length;
  for (let pass = state.nextPass; pass < state.nextPass + n; pass++) {
    const index = pass % n;
    if (state.pending[index]) return { index, pass, pos: passPos(pass, course) };
  }
  return null;
}

/** Whether the way is shown to a child who has let her hover for a while, in whichever round: once she has asked again twice. */
export const wayShown = (state: Pick<FlightState, "hoveredPass" | "reminds">, pass: number): boolean => state.hoveredPass === pass && state.reminds >= 2;

/** Whether Skye has said which way to go at the place ahead, and is not past it yet. */
export function asksTheWay(state: Pick<FlightState, "calledPass" | "nextPass">): boolean {
  return state.calledPass >= state.nextPass;
}

/** Moves the flight on to `now`, with the child steering by `steer`: 1 up, -1 down, 0 not at all. */
export function tickFlight(state: FlightState, now: number, steer: number, course: FlightCourse): { state: FlightState; events: FlightEvent[] } {
  const events: FlightEvent[] = [];
  let s = state;
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let t = now - left;
  while (left > 1e-9) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    t += dt;
    s = step(s, t, dt, Math.max(-1, Math.min(1, steer)), course, events);
    if (s.phase === "done") break;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: FlightState, t: number, dt: number, steer: number, course: FlightCourse, events: FlightEvent[]): FlightState {
  if (state.phase === "done") return state;
  if (state.phase === "takeoff") {
    const said = state.said || (events.push({ type: "takeoff" }), true);
    if (t < state.since + FLIGHT.takeoff) return said === state.said ? state : { ...state, said };
    // Up on the loop: the rest of this step is flown round it, or home if a child asked to stop.
    const joined: FlightState = { ...state, said, phase: "loop", since: state.since + FLIGHT.takeoff };
    const next = state.homeward ? headHome(joined, joined.since, course) : joined;
    return step(next, t, t - joined.since, steer, course, events);
  }
  if (state.phase === "landing") {
    if (t < state.since + state.landing) return state;
    events.push({ type: "landed" });
    return { ...state, phase: "done", since: t };
  }

  const s: FlightState = { ...state };
  const up = upcomingSite(s, course);

  // Which way the child steers for the next place: the latest push counts.
  if (up && steer !== 0) {
    s.answeredPass = up.pass;
    s.answerSide = steer > 0 ? 1 : -1;
  }
  const answer = up && s.answeredPass === up.pass ? s.answerSide : 0;

  // Skye asks about the next place.
  if (up && s.calledPass < up.pass && s.flown >= up.pos - FLIGHT.callAhead) {
    s.calledPass = up.pass;
    events.push({ type: "call", site: up.index, want: s.wants[up.index], cue: flightCue(s.round, s.misses[up.index]) });
  }

  // Holding her height through a place: let go once she is past it.
  if (s.lockPass >= 0 && s.flown > passPos(s.lockPass, course) + FLIGHT.passZone) {
    s.lockPass = -1;
    s.lockSide = 0;
  }
  const chosen = Math.abs(s.rise) >= FLIGHT.decided;
  if (s.lockPass < 0 && up && chosen && s.flown >= up.pos - FLIGHT.guideAhead) {
    s.lockPass = up.pass;
    s.lockSide = s.rise > 0 ? 1 : -1;
  }

  // Speed: round the loop by herself, slowing to hover in front of a place while the child has not chosen.
  const holding = Boolean(up) && s.lockPass < 0 && !chosen && s.flown >= up!.pos - FLIGHT.decideAhead;
  const hoverAt = up ? up.pos - FLIGHT.guideAhead : Infinity;
  let target: number = FLIGHT.speed;
  if (holding) target = Math.min(target, Math.sqrt(2 * FLIGHT.slow * Math.max(0, hoverAt - s.flown)));
  s.speed = s.speed < target ? Math.min(target, s.speed + FLIGHT.accel * dt) : target;
  const was = s.flown;
  s.flown += s.speed * dt;
  if (holding && s.flown >= hoverAt - 1e-6) {
    s.flown = Math.max(was, Math.min(s.flown, hoverAt));
    s.speed = 0;
    if (s.hoveredPass !== up!.pass) {
      s.hoveredPass = up!.pass;
      s.remindedAt = t;
      s.reminds = 0;
      events.push({ type: "hover", site: up!.index, want: s.wants[up!.index] });
    } else if (t - s.remindedAt >= (s.reminds === 0 ? CALL_SOON : againAfter(s.reminds))) {
      s.remindedAt = t;
      s.reminds++;
      events.push({ type: "remind", site: up!.index, want: s.wants[up!.index] });
    }
  }

  // Height: steered freely, or eased to the chosen way through a place and held there.
  if (s.lockPass >= 0) {
    const goal = s.lockSide * FLIGHT.lane;
    const near = Math.abs(s.flown - passPos(s.lockPass, course)) <= FLIGHT.passZone;
    s.rise = near ? goal : s.rise + Math.max(-FLIGHT.ease * dt, Math.min(FLIGHT.ease * dt, goal - s.rise));
  } else if (steer !== 0) {
    s.rise = Math.max(-course.down, Math.min(course.up, s.rise + steer * FLIGHT.climb * dt));
  } else if (answer !== 0) {
    // A push is enough: she carries on the way the child pushed, out to that way's height.
    s.rise = towards(s.rise, answer * FLIGHT.lane, FLIGHT.climb * dt);
  } else {
    // Not yet steered for the next place: back to the middle, so she waits there for the child to choose.
    s.rise = towards(s.rise, 0, FLIGHT.level * dt);
  }

  // Asking again of a child steering the other way as she comes close.
  if (up && s.calledPass >= up.pass && s.remindedPass < up.pass && s.lockPass < 0 && s.flown >= up.pos - FLIGHT.remindAhead) {
    const astray = Math.abs(s.rise) < FLIGHT.decided || s.rise > 0 !== isUp(s.wants[up.index]);
    if (astray && s.speed > 0) {
      s.remindedPass = up.pass;
      s.remindedAt = t;
      events.push({ type: "remind", site: up.index, want: s.wants[up.index] });
    }
  }

  // Passing places.
  const n = course.sites.length;
  while (passPos(s.nextPass, course) <= s.flown) {
    const index = s.nextPass % n;
    if (s.pending[index]) {
      const want = s.wants[index];
      const wentUp = s.rise > 0;
      if (wentUp === isUp(want)) {
        s.pending = s.pending.map((p, i) => (i === index ? false : p));
        events.push({ type: "through", site: index, want });
      } else {
        s.misses = s.misses.map((m, i) => (i === index ? m + 1 : m));
        const went: Want = course.sites[index].kind === "hoops" ? (wentUp ? "high" : "low") : wentUp ? "over" : "under";
        events.push({ type: "missed", site: index, want, went });
      }
    }
    s.nextPass++;
  }

  // The stars in the sky, the first time round.
  course.stars.forEach((at, index) => {
    if (!s.starsSeen[index] && was < at && s.flown >= at) {
      s.starsSeen = s.starsSeen.map((seen, i) => (i === index ? true : seen));
      events.push({ type: "star", index });
    }
  });

  // The end of a lap: home if enough is done, round again if not.
  const lap = Math.floor(s.flown / course.length);
  if (lap > Math.floor(was / course.length)) {
    if (flightComplete(s, course)) {
      events.push({ type: "home" });
      return headHome(s, t, course);
    }
    events.push({ type: "lap", lap });
  }
  return s;
}
