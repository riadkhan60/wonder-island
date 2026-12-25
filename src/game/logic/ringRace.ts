/**
 * The Ring Race of Skylark Airfield, with Amelia the goose.
 *
 * Milo flies Buttercup round the island against all seven friends, each in a
 * plane of their own, with the five little gliders aboard with Suki. The child
 * has her the whole way, left and right, up and down: two low laps over the
 * World Garden, then two with climbs and dives round the lighthouse and the
 * windmill, then three with both hangars to fly through.
 *
 * Rings hang on the way. One that is flown through gives her a push, and one
 * that is missed costs nothing but the push. A child who misses two one after
 * another has the next ones called, and is drawn in more gently still. One who
 * lets go of everything for a while is brought back to the course when she
 * strays from it, so that everybody can fly the race to its end.
 *
 * The friends fly by themselves. Each has a place in the race where it likes to
 * be, some ahead of Milo and some behind, and the more of the rings he flies
 * through, the further back that is: so there is somebody to chase at any pace,
 * the rings are what wins the race, and nobody wins it by cutting the corners.
 * They make way for him and never push him. A plane cannot stop in the air:
 * when he is not coming they gather a little way ahead and fly round and round
 * in one great wheel, one behind the other, where he can see them from afar,
 * and go on when he comes. There is no clock. Whatever place he comes in, the
 * round is finished and everybody is cheered.
 */
import { TAU, angleDelta, clamp, smoothstep, wrapAngle } from "@/game/core/math";
import { createRng, randRange, shuffle } from "@/game/core/rng";
import { COURSES, RINGS, RING_REACH, type RingSpec } from "@/game/world/airfield/courses";
import { AIRFIELD_FRIENDS, type AirfieldFriendId } from "@/game/world/airfield/layout";
import { HANGAR, HANGARS } from "@/game/world/airfield/sites";
import { aheadAlong, bendAt, nearestNear, nearestOnTrack, poseAt, wrapAlong, type Track } from "@/game/world/track";
import type { Point3 } from "@/game/world/types";
import { handsAlong, handsTowards, leftAlone, steered, type WayPoint } from "./pilot";
import { PLANE, asPlane, pushedOn, stepPlane, type AirSpace, type Plane, type PlaneEvent, type PlaneInput, type PlanePose } from "./plane";

/** How the race is run, in metres and seconds. */
export const RING_RACE = {
  laps: [2, 2, 3],
  /** Everybody flies up to the line together: for how long, and how fast. */
  ready: 3,
  upTo: 10,
  /** The cheer after the end, which she flies on for by herself. */
  cheer: 3.6,
  /** Where they fly when the word is given: how far before the line each row is, and how far apart two of a row are. */
  rows: [4, 11, 18],
  apart: 4.4,
  /** From this near a ring draws her in if she would pass no further outside it than so much: till she is so far from its middle, and no faster than this. */
  drawFrom: 20,
  outside: 2.4,
  inside: 3,
  draw: 2.2,
  /** While the rings are called she is drawn in so many times as fast, and rises or sinks to them by herself from this near. */
  drawCalled: 2,
  levelFrom: 28,
  /** Rings missed one after another before the next are called, how many have to be caught then, and how many seconds ahead one is called. */
  callAfter: 2,
  callFor: 2,
  callAhead: 2.3,
  /** Left alone for this long, and she finds her own way when she has to; a tap does not put that off. That is so far beside the course, above it or below it, or pointing so far away from it. By herself she keeps to the left of it, where she passes the rings by: those are for whoever flies her. */
  handsOff: 2,
  lane: -6.6,
  strayed: { beside: 9.5, above: 4, away: 0.6 },
  onCourse: { beside: 2, above: 1, away: 0.2 },
  /** Left alone for this long, or for so long since it was last told, and the child is told how to steer. */
  idleTold: 6,
  idleAgain: 14,
  /** What she flies this far from the course is no part of the race. Whoever has been shown the way back is on it again this near to the ring he left out. */
  corridor: 20,
  found: 14,
  /** No further round for this long, and the way is shown; and told again after so long. */
  astrayAfter: 3,
  astrayAgain: 12,
  /** Whoever has got no further round than so far in so long is stuck, whatever is pressed: then she takes him so far by herself, and as far again if he is stuck once more so much sooner after. */
  stuck: { under: 60, after: 25, takes: 150, sooner: 8 },
  /** How far ahead of Milo each friend likes to be, from the first to the last; and how much that comes and goes, and over how long, so that the order keeps changing. */
  gaps: [34, 22, 12, 3, -8, -19, -30],
  mood: 12,
  moodOver: [18, 32],
  /** How much further ahead of a child who flies through no ring they like to be, and how much further behind one who flies through them all, in each round. */
  forNone: 16,
  forAll: [-45, -44, -43],
  /** How good a child is taken for at the start, from 0 to 1, and how much each ring changes that. */
  skillFirst: 0.45,
  skillStep: 0.18,
  /** How soon a friend gets to where it likes to be. Nobody stays close behind Milo: whoever goes by him, or falls back from beside him, does it in one go, at least so much faster or slower than he is. */
  closes: 0.12,
  goesBy: 3,
  /** Over how long Milo's own pace is reckoned, what it is taken for at the start, and over how long whether he is coming at all. */
  usualOver: 10,
  usualFirst: 15.2,
  comingOver: 1.6,
  /** No plane flies slower than this, and none of the friends' faster than that. */
  least: 9,
  most: 21,
  /** Slower than this Milo is not coming, and faster than that he is again. */
  coming: { not: 8.5, again: 10.5 },
  /** Nobody gets out of sight. While he is not coming they gather this far ahead of him or a little beyond whoever is first, and go on once he is so near. */
  wait: { ahead: 62, beyond: 8, till: 34 },
  /** The wheel they fly there, every other one of them in an upper row: how wide it is, how much higher on the far side, how far beside the course and above it the rows are, and how fast they come to it from so far off, one so far behind the other. On it each flies a little faster or slower till they are evenly spread. */
  wheel: { wide: 9, high: 5, side: -4.4, rows: [0.6, 3], to: 12, from: 40, apart: 8, quicker: 1.25, slower: 0.8 },
  /** How quickly a friend picks up speed and slows. */
  pickUp: 3.5,
  slow: 5,
  /** How fast one moves to the side and up or down, and how quickly it starts to. */
  across: 4.5,
  acrossStart: 12,
  rise: 3,
  riseStart: 10,
  /** The room one leaves another beside it, and above or below it. */
  beside: 4.2,
  above: 1.9,
  /** Two planes nearer than this, along the way, beside and above each other, all but touch. */
  touch: { along: 3.8, beside: 3.8, above: 1.6 },
  /** Behind Milo nobody hides him from whoever looks over his shoulder: how far back that reaches, how far to each side of him and how far below him, and from how far back a friend moves out for it. Beside that it follows him so far to one side. */
  wake: { long: 14, wide: 3.5, below: 1.7, from: 23, beside: 4.6 },
  /** How unwillingly one crosses over from one side of him to the other close by. */
  crossing: 5,
  /** A friend he passes is named if none has been for this long. */
  nameEvery: 5,
} as const;

/** One of the friends in a plane of its own, somewhere along the course. */
export interface RingRider {
  id: AirfieldFriendId;
  /** How far it has flown, in metres from the line: less than nothing before it. */
  progress: number;
  /** How far to the right of the middle of the course it is, and how far above it; and how fast it moves that way. */
  side: number;
  up: number;
  drift: number;
  rise: number;
  speed: number;
  /** Its place among the seven, from the quickest (0) to the gentlest, how far ahead of Milo it likes to be, and a draw of its own for how that comes and goes. */
  rank: number;
  gap: number;
  dice: number;
  /** Where in a ring it likes to be. */
  likes: { side: number; up: number };
  /** The circles it flies on the wheel: how far round, and whether it goes round once more after this one. */
  circle: { turned: number; more: boolean } | null;
  /** Whether it is in front of Milo. */
  ahead: boolean;
  /** Its place at the finish, once it is home. */
  home: number | null;
}

export type RingRacePhase = "ready" | "race" | "finish" | "done";

export interface RingRaceState {
  phase: RingRacePhase;
  round: number;
  time: number;
  /** How long the race has been going, and when this phase began. */
  played: number;
  since: number;
  /** Buttercup, with Milo in her. */
  plane: Plane;
  /** How far round he has flown since the line, all laps together. */
  progress: number;
  /** When he last got any further, and whether he has been shown the way since; and when he was last told. */
  moved: number;
  astray: boolean;
  told: number;
  /** How fast he has been getting round over the last while, and just now. */
  usual: number;
  coming: number;
  /** How many of the rings he has been flying through lately, from none (0) to all (1). */
  skill: number;
  riders: readonly RingRider[];
  /** How far round the friends gather while Milo is not coming, and where those who are home do. */
  wheel: number | null;
  rest: number | null;
  /** How many are home, and Milo's place once he is, from 1. */
  homes: number;
  place: number | null;
  /** The ring he flies to next, counted through all the laps; how many he has flown through one after another, and missed one after another. */
  next: number;
  row: number;
  missed: number;
  /** Whether the rings are being called, how many he has caught since that began, and which was called last. */
  calling: boolean;
  caught: number;
  called: number;
  /** How long she has been left alone, more or less, how long something has been held just now, whether she finds her own way, and how long she had been left alone when that was last spoken of. */
  idle: number;
  press: number;
  led: boolean;
  idleTold: number;
  /** From where round the course, and from when, he is to have got a good way further; and how far she takes him by herself whatever is pressed, once he has not. */
  mark: number;
  marked: number;
  till: number;
  /** When a friend he passed was last named. */
  named: number;
  said: boolean;
}

/** Whether she takes him along by herself just now, because he was getting nowhere. Nothing is asked of him then: no button would do anything but a Loop. */
export const isTaken = (s: RingRaceState): boolean => s.phase === "race" && s.progress < s.till;

export type RingWay = "up" | "down" | "left" | "right" | "ahead";

export type RingRaceEvent =
  | { type: "ready" }
  | { type: "go" }
  /** Something Buttercup did: a loop, a waggle of her wings, the wind at the edge of the sky. */
  | { type: "plane"; event: PlaneEvent }
  /** A ring flown through, the `row`th one after another; and one missed. */
  | { type: "ring"; row: number }
  | { type: "miss" }
  /** Amelia calls which way the next ring is. */
  | { type: "call"; way: RingWay }
  /** A lap flown; `left` are still to fly. */
  | { type: "lap"; lap: number; left: number }
  | { type: "passed"; rider: AirfieldFriendId }
  /** He flies somewhere else, and is shown the way. */
  | { type: "astray" }
  /** Nobody has flown her for a while. */
  | { type: "waiting" }
  | { type: "home"; rider: AirfieldFriendId; place: number }
  | { type: "finish"; place: number }
  | { type: "done"; passed: true };

type Played = { state: RingRaceState; events: RingRaceEvent[] };

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** Past the next ring by this much, it is missed; and so far past it she is looked for. */
const PAST = 3;
const BEYOND = 12;
/** A friend has to be this much in front, or behind, to change places with Milo: side by side nobody does. */
const SWAP = 1;
/** So many seconds ahead the friends reckon where Milo will be. */
const SOON = 0.9;
/** In front of Milo a friend stays at least so far ahead. */
const AHEAD = 4;
/** How far ahead on the course she looks when she finds her own way. */
const LOOK = 20;
/** Where a friend looks for room. */
const SIDES = [-4.4, -2.2, 0, 2.2, 4.4];
const UPS = [-1, 0.8, 2.8];
const SLOTS = SIDES.flatMap((side) => UPS.map((up) => ({ side, up })));
/** Those it likes best, all of them well inside a ring. */
const LIKED = SLOTS.filter(({ side, up }) => Math.hypot(side, up) < 2.6);
/** How far to the side of the course a friend flies at the most. */
const REACH = 6;
/** Under a hangar's roof there is only so much room, from this far before it to this far behind it. */
const ROOFED = { side: 2.4, up: 0.8, from: 8 } as const;
/** Those who are home gather so far past the line. */
const HOME = 34;
/** Over so many radians of a circle's beginning, and of its end, a friend leans into it and out of it. */
const LEAN_IN = 0.9;

const indexOf = (round: number) => clamp(round, 1, RING_RACE.laps.length) - 1;
/** The course a round is flown on. */
export const courseOf = (round: number): Track => COURSES[indexOf(round)];
const ringsOf = (round: number): readonly RingSpec[] => RINGS[indexOf(round)];
const lapsOf = (s: Pick<RingRaceState, "round">) => RING_RACE.laps[indexOf(s.round)];
/** How far the whole race is. */
const whole = (s: Pick<RingRaceState, "round">) => lapsOf(s) * courseOf(s.round).length;

/** The ring flown to next, or null once the last is behind him. */
export function nextRing(s: RingRaceState): RingSpec | null {
  const rings = ringsOf(s.round);
  return s.next < rings.length * lapsOf(s) ? rings[s.next % rings.length] : null;
}

/** How far round the whole race the next ring hangs; once there is none, the line. */
function nextAt(s: RingRaceState): number {
  const ring = nextRing(s);
  return ring ? Math.floor(s.next / ringsOf(s.round).length) * courseOf(s.round).length + ring.along : whole(s);
}

/** A round of the Ring Race: everybody in the air, the quicker friends in front and Milo in the last row. A round there is none of is flown as the nearest there is. */
export function startRingRace(round: number, seed: number, now: number): RingRaceState {
  const at = indexOf(round);
  const rng = createRng(seed);
  const order = shuffle(rng, AIRFIELD_FRIENDS);
  const { rows, apart } = RING_RACE;
  const row = (behind: number, across: readonly number[]) => shuffle(rng, across).map((k) => ({ progress: -behind, side: k * apart }));
  const back = row(rows[2], [-1, 0, 1]);
  const mine = back.pop()!;
  const places = [...row(rows[0], [-1, 0, 1]), ...row(rows[1], [-0.5, 0.5]), ...back];
  const before = RING_RACE.ready * RING_RACE.upTo;
  const riders = order.map((id, rank): RingRider => ({
    id,
    progress: places[rank].progress - before,
    side: places[rank].side,
    up: 0,
    drift: 0,
    rise: 0,
    speed: RING_RACE.upTo,
    rank,
    gap: RING_RACE.gaps[rank] + randRange(rng, -4, 4),
    dice: randRange(rng, 0, 100),
    likes: LIKED[Math.floor(rng() * LIKED.length)],
    circle: null,
    ahead: true,
    home: null,
  }));
  const progress = mine.progress - before;
  return {
    phase: "ready",
    round: at + 1,
    time: now,
    played: 0,
    since: 0,
    plane: flownUp(courseOf(round), progress, mine.side),
    progress,
    moved: 0,
    astray: false,
    told: -Infinity,
    usual: RING_RACE.usualFirst,
    coming: RING_RACE.usualFirst,
    skill: RING_RACE.skillFirst,
    riders,
    wheel: null,
    rest: null,
    homes: 0,
    place: null,
    next: 0,
    row: 0,
    missed: 0,
    calling: true,
    caught: 0,
    called: -1,
    idle: 0,
    press: 0,
    led: false,
    idleTold: 0,
    mark: progress,
    marked: 0,
    till: -Infinity,
    named: -Infinity,
    said: false,
  };
}

/** Buttercup on her way up to the line, in her place among the others. */
function flownUp(course: Track, progress: number, side: number): Plane {
  const { x, y, z, dirX, dirZ, climb } = poseAt(course, progress);
  // The right of the way along is (-dirZ, dirX).
  return asPlane({ x: x - dirZ * side, y, z: z + dirX * side, yaw: Math.atan2(dirX, dirZ), speed: RING_RACE.upTo, steer: 0, lift: climb * RING_RACE.upTo, airborne: true, leftX: x, leftZ: z, held: 0, touching: false });
}

/** Milo's place as the race stands, from 1. */
export function placeNow(s: RingRaceState): number {
  return s.place ?? 1 + s.riders.filter((r) => r.ahead).length;
}

/** The lap Milo is on, of the round's laps: the first already on his way up to the line, and still the last once he is over it. */
export const lapNow = (s: RingRaceState): { lap: number; laps: number } => ({ lap: clamp(Math.floor(s.progress / courseOf(s.round).length) + 1, 1, lapsOf(s)), laps: lapsOf(s) });

/** The way on: a place a little further along the course, or, for a child who flies somewhere else, the ring to come back to. */
export function ringGuide(s: RingRaceState): Point3 {
  const ring = nextRing(s);
  if (s.astray && ring) return { x: ring.x, y: ring.y, z: ring.z };
  const { x, y, z } = poseAt(courseOf(s.round), Math.min(s.progress + 16, Math.max(nextAt(s), s.progress + 6)));
  return { x, y, z };
}

// ---------------------------------------------------------------------------
// The friends' planes as they are drawn
// ---------------------------------------------------------------------------

/** Which of the riders a friend is: they line up in another order for every race. */
export const riderNamed = (s: RingRaceState, id: AirfieldFriendId): number => s.riders.findIndex((r) => r.id === id);

/** Where one of the friends is, and how its plane is turned. */
export function riderPose(s: RingRaceState, index: number): PlanePose {
  const r = s.riders[index];
  const course = courseOf(s.round);
  const { x, y, z, dirX, dirZ, climb } = poseAt(course, r.progress);
  const pose: PlanePose = {
    x: x - dirZ * r.side,
    y: y + r.up,
    z: z + dirX * r.side,
    yaw: Math.atan2(dirX, dirZ) - Math.atan2(r.drift, Math.max(RING_RACE.least, r.speed)),
    pitch: Math.atan2(climb * r.speed + r.rise, r.speed),
    lean: clamp((bendAt(course, r.progress, 5) * r.speed + r.drift * 0.12) * PLANE.lean, -PLANE.leanMost, PLANE.leanMost),
  };
  if (!r.circle) return pose;
  // Round to the left and back to where it left the course, higher on the far side.
  const { turned, more } = r.circle;
  const round = turned % TAU;
  const { wide, high } = RING_RACE.wheel;
  const [sin, cos] = [Math.sin(round), Math.cos(round)];
  const into = smoothstep(0, LEAN_IN, turned) * (more ? 1 : smoothstep(0, LEAN_IN, TAU - round));
  return {
    x: pose.x + dirZ * wide * (1 - cos) + dirX * wide * sin,
    y: pose.y + (high * (1 - cos)) / 2,
    z: pose.z - dirX * wide * (1 - cos) + dirZ * wide * sin,
    yaw: pose.yaw + round,
    pitch: pose.pitch * (1 - into) + Math.atan2((high / 2) * sin, wide),
    lean: pose.lean * (1 - into) - ((r.speed / wide) * PLANE.lean + 0.1) * into,
  };
}

// ---------------------------------------------------------------------------
// The race
// ---------------------------------------------------------------------------

/** Moves the race on to `now`. `hands` is null while the child's hands are busy with something else. */
export function tickRingRace(state: RingRaceState, now: number, hands: PlaneInput | null, sky: AirSpace): Played {
  const events: RingRaceEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (left === 0) return { state, events };
  let s = state;
  if (!s.said) {
    events.push({ type: "ready" });
    s = { ...s, said: true };
  }
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    left -= dt;
    s = step({ ...s, played: s.played + dt }, dt, hands, sky, events);
  }
  return { state: { ...s, time: now }, events };
}

function step(s: RingRaceState, dt: number, hands: PlaneInput | null, sky: AirSpace, events: RingRaceEvent[]): RingRaceState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "ready": {
      const on = RING_RACE.upTo * dt;
      const { side } = nearestOnTrack(courseOf(s.round), s.plane.x, s.plane.z)!;
      const progress = s.progress + on;
      const up: RingRaceState = {
        ...s,
        progress,
        // A Loop already held at the word go is no wish for one.
        plane: { ...flownUp(courseOf(s.round), progress, side), pressed: hands?.hop ?? false },
        riders: s.riders.map((r) => ({ ...r, progress: r.progress + on })),
      };
      if (waited < RING_RACE.ready - 1e-9) return up;
      events.push({ type: "go" });
      return { ...up, phase: "race", since: s.played, moved: s.played, mark: progress, marked: s.played };
    }
    case "race":
      return raced(s, dt, hands, sky, events);
    case "finish":
    case "done": {
      // Once it is all over everybody flies on, and not a word is said of it.
      const told = s.phase === "done" ? [] : events;
      const course = courseOf(s.round);
      const { x, z } = poseAt(course, s.progress + LOOK);
      const plane = flown(s.plane, handsTowards(s.plane, { x, y: poseAt(course, s.progress + LOOK / 2).y, z }), dt, sky, told);
      const on = othersOn({ ...s, plane, progress: s.progress + gotOn(s, plane) }, dt, sky, told);
      if (s.phase === "done" || waited < RING_RACE.cheer - 1e-9) return on;
      events.push({ type: "done", passed: true });
      return { ...on, phase: "done" };
    }
  }
}

/** Buttercup a moment on, by her own rules. */
function flown(plane: Plane, hands: PlaneInput, dt: number, sky: AirSpace, events: RingRaceEvent[]): Plane {
  const { plane: next, events: told } = stepPlane(plane, hands, dt, sky);
  for (const event of told) events.push({ type: "plane", event });
  return next;
}

/** Nobody is stuck for ever, and least of all a small child who holds a button and never lets go of it. */
function unstuck(s: RingRaceState): RingRaceState {
  const { under, after, takes, sooner } = RING_RACE.stuck;
  if (isTaken(s)) return { ...s, mark: s.progress, marked: s.played - (after - sooner) };
  if (s.progress >= s.mark + under) return { ...s, mark: s.progress, marked: s.played };
  return s.played - s.marked < after ? s : { ...s, till: s.progress + takes, idle: Math.max(s.idle, RING_RACE.handsOff) };
}

function raced(state: RingRaceState, dt: number, held: PlaneInput | null, sky: AirSpace, events: RingRaceEvent[]): RingRaceState {
  const before = unstuck(state);
  const hands = isTaken(before) && held ? { steer: 0, throttle: 0, brake: 0, hop: held.hop } : held;
  let s = heldBy(before, hands, dt, events);
  // Whoever taps a button still turns her for as long as the tap lasts, and she loops for them either way.
  const input = s.led && !steered(hands) ? { ...handsAlong(s.plane, byHerself(s)), hop: hands?.hop } : (hands ?? { steer: 0, throttle: 0, brake: 0 });
  s = { ...s, plane: drawnIn(s, levelled(s, flown(s.plane, input, dt, sky, events), input), dt) };
  s = further(s, dt, events);
  s = ringed(before.plane, s, events);
  s = called(s, events);
  s = othersOn(s, dt, sky, events);
  if (s.progress < whole(s)) return s;
  const place = s.homes + 1;
  events.push({ type: "finish", place });
  return { ...s, phase: "finish", place, homes: place, since: s.played, calling: false, astray: false, led: false };
}

// ---------------------------------------------------------------------------
// Milo's plane, and the hands that help
// ---------------------------------------------------------------------------

/** Where she is beside the course, looked for between where she got to and just past the next ring: so nobody is ever a lap further on for having flown across. */
function besideCourse(s: RingRaceState, plane: Plane): { on: number; distance: number; side: number; up: number; away: number } {
  const course = courseOf(s.round);
  const from = s.progress - 4;
  const to = Math.max(s.progress, nextAt(s)) + BEYOND;
  const near = nearestNear(course, plane.x, plane.z, wrapAlong(course, (from + to) / 2), (to - from) / 2);
  const here = poseAt(course, near.along);
  return {
    on: aheadAlong(course, wrapAlong(course, s.progress), near.along),
    distance: near.distance,
    side: near.side,
    up: plane.y - here.y,
    away: Math.abs(angleDelta(plane.yaw, Math.atan2(here.dirX, here.dirZ))),
  };
}

/** How much further round she is than she was: nothing if she is far from the course, or flies it the wrong way. */
function gotOn(s: RingRaceState, plane: Plane): number {
  const { on, distance, away } = besideCourse(s, plane);
  return distance > RING_RACE.corridor || away > 1.7 ? 0 : Math.max(0, on);
}

/** Whether a child has her, or she finds her own way: which she does only when she has been left alone for a while, and only till she is on the course again. */
function heldBy(s: RingRaceState, hands: PlaneInput | null, dt: number, events: RingRaceEvent[]): RingRaceState {
  const { idle, press } = leftAlone(s, steered(hands), dt, RING_RACE.handsOff);
  if (idle < RING_RACE.handsOff) return { ...s, idle, press, led: false, idleTold: 0 };
  const to = byHerself(s);
  const off = Math.abs(angleDelta(s.plane.yaw, Math.atan2(to.x - s.plane.x, to.z - s.plane.z)));
  const { side, distance, up } = besideCourse(s, s.plane);
  const { beside, above, away } = s.led ? RING_RACE.onCourse : RING_RACE.strayed;
  const led = (s.led ? Math.abs(side - laneAt(s, s.progress)) : distance) > beside || Math.abs(up) > above || off > away;
  if (idle < RING_RACE.idleTold || (s.idleTold > 0 && idle - s.idleTold < RING_RACE.idleAgain) || isTaken(s)) return { ...s, idle, press, led };
  events.push({ type: "waiting" });
  return { ...s, idle, press, led, idleTold: idle };
}

/** How far to the side of the course she keeps by herself: past the rings, but through the middle of a hangar. */
const laneAt = (s: RingRaceState, progress: number) => (roofed(s, progress, 34) ? 0 : RING_RACE.lane);

/** Where she flies to by herself: a place a little further round, and which way the course goes there. */
function byHerself(s: RingRaceState): WayPoint {
  const course = courseOf(s.round);
  const { x, z, dirX, dirZ } = poseAt(course, s.progress + LOOK);
  const side = laneAt(s, s.progress + LOOK);
  return { x: x - dirZ * side, y: poseAt(course, s.progress + LOOK / 2).y, z: z + dirX * side, dirX, dirZ };
}

/** The height she keeps to while neither Up nor Down is pressed: in the first round that of the course, and else that of a called ring as it comes near. */
function levelled(s: RingRaceState, plane: Plane, input: PlaneInput): Plane {
  if (input.throttle > 0 || input.brake > 0) return plane;
  if (s.round === 1) return { ...plane, level: poseAt(courseOf(1), s.progress + LOOK / 2).y };
  const ring = nextRing(s);
  return s.calling && ring && s.idle < RING_RACE.handsOff && nextAt(s) - s.progress < RING_RACE.levelFrom ? { ...plane, level: ring.y } : plane;
}

/** A ring draws in gently whoever flies up to it and would only just miss it. */
function drawnIn(s: RingRaceState, plane: Plane, dt: number): Plane {
  const ring = nextRing(s);
  const far = nextAt(s) - s.progress;
  if (!ring || far > RING_RACE.drawFrom || far < 0 || s.idle >= RING_RACE.handsOff) return plane;
  const { side, away } = besideCourse(s, plane);
  const up = plane.level - ring.y;
  const reach = RING_REACH + RING_RACE.outside;
  if (Math.abs(side) > reach || Math.abs(up) > reach || away > 0.8) return plane;
  const { inside } = RING_RACE;
  const most = RING_RACE.draw * (s.calling ? RING_RACE.drawCalled : 1);
  const over = clamp((clamp(side, -inside, inside) - side) * 2, -most, most) * dt;
  return { ...plane, x: plane.x - ring.dirZ * over, z: plane.z + ring.dirX * over, level: ring.y + clamp(up, -inside, inside) };
}

/** How far round he is now, and what is to be said of it. */
function further(s: RingRaceState, dt: number, events: RingRaceEvent[]): RingRaceState {
  const on = gotOn(s, s.plane);
  const pace = Math.min(RING_RACE.most, on / dt);
  const usual = s.usual + (pace - s.usual) * Math.min(1, dt / RING_RACE.usualOver);
  const coming = s.coming + (pace - s.coming) * Math.min(1, dt / RING_RACE.comingOver);
  if (on <= 1e-4) {
    const still = { ...s, usual, coming };
    const ring = nextRing(s);
    // Back at the ring he left out, and past it, from whichever side, he flies on from there.
    if (s.astray && ring && besideRing(s.plane, ring)) return { ...gotTo(s, Math.max(s.progress, nextAt(s) + PAST), events), usual, coming };
    // One who has let go is on her way back by herself.
    const lost = s.played - s.moved >= RING_RACE.astrayAfter && s.idle < RING_RACE.handsOff;
    if (!lost || (s.astray && s.played - s.told < RING_RACE.astrayAgain)) return still;
    events.push({ type: "astray" });
    return { ...still, astray: true, told: s.played };
  }
  return { ...gotTo(s, s.progress + on, events), usual, coming };
}

/** Whether she flies past a ring close by, and has it behind her. */
function besideRing(plane: Plane, ring: RingSpec): boolean {
  const [dx, dz] = [ring.x - plane.x, ring.z - plane.z];
  return Math.hypot(dx, dz) < RING_RACE.found && dx * Math.sin(plane.yaw) + dz * Math.cos(plane.yaw) < 0;
}

/** He has got so far. */
function gotTo(s: RingRaceState, progress: number, events: RingRaceEvent[]): RingRaceState {
  const { length } = courseOf(s.round);
  const lap = Math.floor(progress / length);
  if (lap > Math.floor(s.progress / length) && lap >= 1 && lap < lapsOf(s)) events.push({ type: "lap", lap, left: lapsOf(s) - lap });
  return { ...s, progress, moved: s.played, astray: false };
}

/** Whether she has just flown through the next ring, or past it. One who comes back to it may fly through it from the other side. */
function ringed(from: Plane, s: RingRaceState, events: RingRaceEvent[]): RingRaceState {
  const ring = nextRing(s);
  if (!ring) return s;
  const { plane } = s;
  const { skillStep, callAfter, callFor } = RING_RACE;
  const ahead = (at: Plane) => (at.x - ring.x) * ring.dirX + (at.z - ring.z) * ring.dirZ;
  const [was, is] = [ahead(from), ahead(plane)];
  if (was < 0 !== is < 0) {
    const share = was / (was - is);
    const between = (a: number, b: number) => a + (b - a) * share;
    const off = Math.hypot(between(from.x, plane.x) - ring.x, between(from.y, plane.y) - ring.y, between(from.z, plane.z) - ring.z);
    if (off <= RING_REACH) {
      const row = s.row + 1;
      const caught = s.caught + 1;
      events.push({ type: "ring", row });
      // From whichever side he caught it, he has got as far as the ring, and is on the course again.
      const got = gotTo(s, Math.max(s.progress, nextAt(s)), events);
      return { ...got, plane: pushedOn(plane), next: s.next + 1, row, missed: 0, caught, calling: s.calling && caught < callFor, skill: s.skill + (1 - s.skill) * skillStep };
    }
  }
  if (s.progress < nextAt(s) + PAST) return s;
  events.push({ type: "miss" });
  const missed = s.missed + 1;
  const plenty = missed >= callAfter;
  return { ...s, next: s.next + 1, row: 0, missed: plenty ? 0 : missed, caught: plenty ? 0 : s.caught, calling: s.calling || plenty, skill: s.skill * (1 - skillStep) };
}

/** Which way the next ring is: to the side if she has to turn for it, up or down if it hangs much higher or lower. */
function wayTo(s: RingRaceState): RingWay {
  const { plane } = s;
  const { x, z } = poseAt(courseOf(s.round), Math.min(s.progress + LOOK, Math.max(nextAt(s), s.progress + 8)));
  const right = -angleDelta(plane.yaw, Math.atan2(x - plane.x, z - plane.z));
  const up = (nextRing(s)?.y ?? plane.y) - (plane.y + plane.lift * 0.4);
  if (Math.abs(right) > 0.5) return right > 0 ? "right" : "left";
  if (Math.abs(up) > 1.6) return up > 0 ? "up" : "down";
  if (Math.abs(right) > 0.25) return right > 0 ? "right" : "left";
  return "ahead";
}

/** The button that glows: while the rings are called, the one that takes her to the next, and while the way back is shown, the one that takes her there, after the last ring to the line. */
export function raceGlow(s: RingRaceState): Exclude<RingWay, "ahead"> | null {
  if (s.phase !== "race" || isTaken(s) || !(s.astray || (s.calling && nextRing(s)))) return null;
  const way = wayTo(s);
  return way === "ahead" ? null : way;
}

/** The way to the ring that has been called, for as long as it is still in front of him: which way she has to be flown just now. */
export const calledWay = (s: RingRaceState): RingWay | null => (s.calling && s.called === s.next && !isTaken(s) && nextRing(s) ? wayTo(s) : null);

/** Amelia calls the next ring when it is time, once, while he still wants it. */
function called(s: RingRaceState, events: RingRaceEvent[]): RingRaceState {
  if (!s.calling || isTaken(s) || s.called >= s.next || !nextRing(s) || nextAt(s) - s.progress > s.plane.speed * RING_RACE.callAhead) return s;
  events.push({ type: "call", way: wayTo(s) });
  return { ...s, called: s.next };
}

// ---------------------------------------------------------------------------
// The friends
// ---------------------------------------------------------------------------

/** Someone a friend has to share the sky with, as it sees them from where it is. */
interface Neighbour {
  progress: number;
  side: number;
  up: number;
  drift: number;
  rise: number;
  speed: number;
  milo: boolean;
}

/** Milo as a friend sees him, wherever he flies: how far along its own way he is, how far to its right, and how high. */
function miloFrom(s: RingRaceState, r: RingRider): Neighbour | null {
  const { x, y, z, dirX, dirZ } = poseAt(courseOf(s.round), r.progress);
  const { plane } = s;
  const dx = plane.x - x;
  const dz = plane.z - z;
  const along = dx * dirX + dz * dirZ;
  if (Math.abs(along) > 30) return null;
  const [sin, cos] = [Math.sin(plane.yaw), Math.cos(plane.yaw)];
  return {
    progress: r.progress + along,
    side: dz * dirX - dx * dirZ,
    up: plane.y - y,
    drift: plane.speed * (cos * dirX - sin * dirZ),
    rise: plane.lift,
    speed: plane.speed * (sin * dirX + cos * dirZ),
    milo: true,
  };
}

/** The pace a friend would like: Milo's own, and as much more or less as brings it to where it likes to be. */
function paceFor(s: RingRaceState, r: RingRider): number {
  if (s.place !== null || r.home !== null) return PLANE.cruise;
  const { forNone, forAll, moodOver, mood, wake, closes, goesBy } = RING_RACE;
  const turn = TAU / (moodOver[0] + (moodOver[1] - moodOver[0]) * (r.dice - Math.floor(r.dice)));
  const swing = r.dice + turn * s.played;
  const likes = r.gap + forNone + (forAll[indexOf(s.round)] - forNone) * s.skill + mood * Math.sin(swing);
  const gap = r.progress - s.progress;
  // In front of him till it would rather be well behind, and behind him till it would rather be in front.
  const to = r.ahead ? (likes > -wake.long ? Math.max(likes, AHEAD) : likes) : likes < 0 ? Math.min(likes, -wake.long) : likes + wake.long / 2;
  let more = closes * (to - gap) + mood * turn * Math.cos(swing) * (to === likes ? 1 : 0);
  if (gap > -wake.long && gap < AHEAD) more = to > gap ? Math.max(more, goesBy) : Math.min(more, -goesBy);
  // One who has been somewhere else for a while is soon taken for as quick as he is again.
  return clamp(Math.max(s.usual, Math.min(s.coming, PLANE.cruise)) + more, RING_RACE.least, RING_RACE.most);
}

/** How far round the course each hangar is; only the third goes through them. */
const ROOFS = COURSES.map((course) =>
  HANGARS.map((h) => nearestOnTrack(course, h.x, h.z)!)
    .filter((near) => near.distance < HANGAR.radius)
    .map((near) => near.along),
);
const roofed = (s: RingRaceState, progress: number, more = 0) =>
  ROOFS[indexOf(s.round)].some((along) => Math.abs(aheadAlong(courseOf(s.round), wrapAlong(courseOf(s.round), progress), along)) < HANGAR.halfLength + ROOFED.from + more);

/** How near the next ring in front of a friend is. */
function ringAhead(s: RingRaceState, progress: number): number {
  const rings = ringsOf(s.round);
  const { length } = courseOf(s.round);
  const step = length / rings.length;
  const at = wrapAlong(courseOf(s.round), progress);
  return step - (at % step);
}

/** Where there is most room for a friend: near where it is and where it likes to be, inside a ring that is coming, out of everybody's way. */
function roomFor(s: RingRaceState, r: RingRider, others: readonly Neighbour[], milo: Neighbour | null): { side: number; up: number } {
  const { wake } = RING_RACE;
  const close = others.filter((o) => {
    const gap = o.progress - r.progress;
    return gap <= 6 + Math.max(0, r.speed - o.speed) * 1.2 && gap >= -(5 + Math.max(0, o.speed - r.speed) * (o.milo ? 1.4 : 0.6));
  });
  /** How far in front of it Milo is, and where he will be in a moment. */
  const gap = milo ? milo.progress - r.progress : Infinity;
  const his = milo ? milo.side + milo.drift * SOON : 0;
  const behind = gap > 0 && gap < wake.from;
  // Behind him nobody sees whether it flies through the ring that he has just flown through.
  const ring = !behind && ringAhead(s, r.progress) < r.speed * 1.4;
  const low = roofed(s, r.progress, r.speed * 0.8);
  const beside = milo && behind ? [-1, 1].map((way) => his + way * wake.beside).filter((side) => Math.abs(side) <= REACH) : [];
  let best = r.likes;
  let least = Infinity;
  for (const slot of beside.length ? [...SLOTS, ...beside.flatMap((side) => UPS.map((up) => ({ side, up })))] : SLOTS) {
    if (low && (Math.abs(slot.side) > ROOFED.side || slot.up > ROOFED.up)) continue;
    const { side, up } = slot;
    let cost = Math.abs(side - r.side) * 0.3 + Math.abs(up - r.up) * 0.35 + Math.hypot(side - r.likes.side, up - r.likes.up) * 0.12;
    if (ring) cost += Math.max(0, Math.hypot(side, up) - 3) * 4;
    for (const o of close) {
      // Whoever comes up from behind is made way for where they will be by then.
      const soon = o.milo ? SOON : o.speed > r.speed && o.progress < r.progress ? clamp((r.progress - o.progress - 2) / (o.speed - r.speed), 0, 1) : 0;
      const room = (at: number) => Math.max(Math.abs(side - (o.side + o.drift * at)) / RING_RACE.beside, Math.abs(up - (o.up + o.rise * at)) / RING_RACE.above);
      const least = o.milo ? Math.min(room(0), room(soon)) : room(soon);
      if (least < 1) cost += (1.4 - least) * (o.milo ? 9 : 6.5);
    }
    if (milo) {
      const under = up < milo.up - wake.below;
      if (behind && !under) cost += Math.max(0, wake.wide - Math.min(Math.abs(milo.side - side), Math.abs(his - side))) * 4;
      // Nobody crosses over right behind him or in front of him.
      if (!under && gap > -5 && gap < wake.long && Math.sign(side - his) !== Math.sign(r.side - milo.side)) cost += RING_RACE.crossing;
    }
    if (cost < least - 1e-9) {
      least = cost;
      best = slot;
    }
  }
  return best;
}

/** Whether a friend who flies close behind Milo comes between him and whoever looks over his shoulder, now or in a moment. */
function hides(r: RingRider, milo: Neighbour): boolean {
  const now = milo.side - r.side;
  const soon = now + (milo.drift - r.drift) * SOON;
  return r.up > milo.up - RING_RACE.wake.below && (now * soon < 0 || Math.min(Math.abs(now), Math.abs(soon)) < RING_RACE.wake.wide);
}

/** Two planes are never in the same place for more than a moment: one that is moves over bodily, the shorter way, quickly for Milo and a little for one another. */
function apartFrom(others: readonly Neighbour[], r: RingRider, dt: number): RingRider {
  const { along, beside, above } = RING_RACE.touch;
  let { side, up } = r;
  for (const o of others) {
    const [toSide, toUp] = [side - o.side, up - o.up];
    const [across, over] = [beside - Math.abs(toSide), above - Math.abs(toUp)];
    if (across <= 0 || over <= 0 || Math.abs(o.progress - r.progress) > along) continue;
    const quick = (o.milo ? 5 : 3) * dt;
    const first = toSide > 0 || (toSide === 0 && r.rank % 2 === 0) ? 1 : -1;
    if (across / beside < over / above) side += first * Math.min(across, quick);
    else up += (toUp >= 0 ? 1 : -1) * Math.min(over, quick * 0.7);
  }
  if (side === r.side && up === r.up) return r;
  return { ...r, side: clamp(side, -REACH, REACH), up: clamp(up, -1.6, 4.5) };
}

/** Whether somebody flies so close beside a friend, on the side it would move over to, that it has to stop now not to run into them. */
function besideIt(r: RingRider, others: readonly Neighbour[], way: number): boolean {
  const { along, beside, above } = RING_RACE.touch;
  const stops = (r.drift * r.drift) / (2 * RING_RACE.acrossStart) + 0.3;
  return others.some((o) => {
    const off = (o.side - r.side) * Math.sign(way);
    return off > 0 && off < beside + stops && Math.abs(o.up - r.up) < above && Math.abs(o.progress - r.progress) <= along;
  });
}

/** Which row of the wheel a friend flies in. */
const rowOf = (r: RingRider) => r.rank % RING_RACE.wheel.rows.length;

/** Whether the wheel flown from here touches nothing: the ground, a roof, or anything that stands about. */
function roomForWheel(s: RingRaceState, progress: number, sky: AirSpace): boolean {
  const { x, y, z, dirX, dirZ } = poseAt(courseOf(s.round), progress);
  const { wide, high, side, rows } = RING_RACE.wheel;
  const [px, pz] = [x - dirZ * side, z + dirX * side];
  for (let i = 0; i < 24; i++) {
    const round = (i / 24) * TAU;
    const [sin, cos] = [Math.sin(round), Math.cos(round)];
    const ax = px + dirZ * wide * (1 - cos) + dirX * wide * sin;
    const az = pz - dirX * wide * (1 - cos) + dirZ * wide * sin;
    const ay = y + rows[0] + (high * (1 - cos)) / 2;
    if (ay < sky.top(ax, az) + PLANE.air) return false;
    if (sky.rounds.some((thing) => ay < thing.top + 0.6 && Math.hypot(ax - thing.x, az - thing.z) < thing.radius + PLANE.berth + 0.4)) return false;
    if (sky.halls.some((h) => ay < h.floor + h.radius + 3 && Math.abs(ax - h.x) < h.halfLength + 3 && Math.abs(az - h.z) < h.radius + 3)) return false;
  }
  return true;
}

/** The first place from here on where there is room for the wheel. */
function wheelFrom(s: RingRaceState, from: number, sky: AirSpace): number {
  for (let more = 0; more < 120; more += 3) if (roomForWheel(s, from + more, sky)) return from + more;
  return from;
}

/** Where the friends gather, as things stand: nowhere while Milo comes along, and else a little way ahead of him, beyond the first of them, till he is nearly there. */
function gathering(s: RingRaceState, sky: AirSpace): RingRaceState {
  const { coming, wait } = RING_RACE;
  const rest = s.rest ?? (s.homes > 0 ? wheelFrom(s, whole(s) + HOME, sky) : null);
  if (s.place !== null || s.coming > (s.wheel === null ? coming.not : coming.again)) return { ...s, rest, wheel: null };
  if (s.wheel !== null && s.wheel - s.progress > wait.till) return { ...s, rest };
  const first = Math.max(-Infinity, ...s.riders.filter((r) => r.home === null).map((r) => r.progress));
  if (first - s.progress < wait.till) return { ...s, rest, wheel: null };
  const wheel = wheelFrom(s, Math.max(first + wait.beyond, s.progress + wait.ahead), sky);
  // So near the end they fly home.
  return { ...s, rest, wheel: wheel < whole(s) ? wheel : null };
}

/** The friends a moment on. */
function othersOn(before: RingRaceState, dt: number, sky: AirSpace, events: RingRaceEvent[]): RingRaceState {
  const s = gathering(before, sky);
  let { homes, named } = s;
  const riders = s.riders.map((r, i) => {
    const milo = miloFrom(s, r);
    const others: Neighbour[] = milo ? [milo] : [];
    for (const [k, o] of s.riders.entries()) {
      if (k === i || Math.abs(o.progress - r.progress) > 30) continue;
      // One that is well away on a circle is in nobody's way.
      const round = o.circle ? o.circle.turned % TAU : 0;
      if (round > 0.5 && round < TAU - 0.5) continue;
      others.push({ progress: o.progress + RING_RACE.wheel.wide * Math.sin(round), side: o.side, up: o.up, drift: o.drift, rise: o.rise, speed: o.speed, milo: false });
    }
    let now = flownOn(s, r, others, milo, dt);
    if (!now.circle) now = apartFrom(others, now, dt);
    if (now.home === null && now.progress >= whole(s)) {
      homes++;
      now = { ...now, home: homes };
      events.push({ type: "home", rider: r.id, place: homes });
    }
    if (s.place !== null) return now;
    const gap = now.progress - s.progress;
    if (now.home !== null || (!r.ahead && gap > SWAP)) return now.ahead ? now : { ...now, ahead: true };
    if (!r.ahead || gap >= -SWAP) return now;
    if (s.phase === "race" && s.played - named > RING_RACE.nameEvery) {
      named = s.played;
      events.push({ type: "passed", rider: r.id });
    }
    return { ...now, ahead: false };
  });
  return { ...s, riders, homes, named };
}

/** The pace at which a friend comes to the wheel in between two of those who fly round on it already. */
function paceToWheel(s: RingRaceState, r: RingRider, wheel: number): number {
  const { to, from, wide } = RING_RACE.wheel;
  const far = wheel - r.progress;
  const there = far < from ? s.riders.filter((o) => o.circle && o.progress === wheel && rowOf(o) === rowOf(r)) : [];
  let best: number = to;
  let most = -1;
  for (const pace of [to, to - 1, to + 1, to - 2, to + 2, to - 3]) {
    const turned = ((RING_RACE.upTo / wide) * far) / pace;
    const room = Math.min(0.9, ...there.map((o) => Math.abs(wrapAngle(o.circle!.turned + turned))));
    if (room > most + 0.03) [best, most] = [pace, room];
  }
  return best;
}

/** How much faster or slower than the others of its row a friend on the wheel flies, to be as far behind the one in front as in front of the one behind. */
function evenly(s: RingRaceState, r: RingRider): number {
  let [front, back] = [TAU, TAU];
  for (const o of s.riders) {
    if (o === r || !o.circle || o.progress !== r.progress || rowOf(o) !== rowOf(r)) continue;
    const gap = (((o.circle.turned - r.circle!.turned) % TAU) + TAU) % TAU;
    front = Math.min(front, gap);
    back = Math.min(back, TAU - gap);
  }
  return clamp(1 + (front - back) * 0.4, RING_RACE.wheel.slower, RING_RACE.wheel.quicker);
}

/** One friend a moment on: its pace, its way past the others, and its rounds on the wheel while it waits. */
function flownOn(s: RingRaceState, r: RingRider, others: readonly Neighbour[], milo: Neighbour | null, dt: number): RingRider {
  let pace = Math.max(RING_RACE.least, paceFor(s, r));
  let slot = { side: r.side, up: r.up };
  /** Where it goes round on the wheel, if it is to. */
  const wheel = r.home === null ? s.wheel : s.rest;
  const { wide, side, rows, from, apart } = RING_RACE.wheel;
  if (r.circle) {
    pace = RING_RACE.upTo;
  } else {
    const toWheel = wheel !== null && r.progress < wheel;
    if (toWheel) {
      pace = paceToWheel(s, r, wheel);
      // One behind the other, however far apart they fly beside each other.
      for (const o of s.riders) {
        const gap = o.progress - r.progress;
        if (o !== r && !o.circle && rowOf(o) === rowOf(r) && (gap > 0 || (gap === 0 && o.rank < r.rank)) && gap < apart) pace = Math.min(pace, Math.max(RING_RACE.least, o.speed + (gap - apart) * 1.2));
      }
    }
    slot = r.home !== null || (toWheel && wheel - r.progress < from) ? { side, up: rows[rowOf(r)] } : roomFor(s, r, others, milo);
    if (milo) {
      const gap = milo.progress - r.progress;
      const inHisWay = Math.abs(milo.side - r.side) < RING_RACE.touch.beside && Math.abs(milo.up - r.up) < RING_RACE.touch.above;
      // In front of him it stays in front till it is out of his way; behind him it stays well back till it is out at one side.
      if (gap <= 1 && gap > -8 && inHisWay) pace = Math.max(pace, milo.speed + 1);
      else if (gap > 0 && gap < RING_RACE.wake.long + 1 && hides(r, milo)) pace = Math.min(pace, Math.max(RING_RACE.least, milo.speed - 1 - (RING_RACE.wake.long - gap) * 0.7));
    }
    // Behind somebody slower with no way past, it keeps its distance.
    for (const o of others) {
      const gap = o.progress - r.progress;
      if (gap <= 0 || gap > 8 || Math.abs(o.side - r.side) > RING_RACE.beside - 0.5 || Math.abs(o.up - r.up) > RING_RACE.above - 0.3) continue;
      pace = Math.min(pace, Math.max(RING_RACE.least, o.speed + (gap - 5) * 1.5));
    }
  }
  const speed = r.speed < pace ? Math.min(pace, r.speed + RING_RACE.pickUp * dt) : Math.max(pace, r.speed - RING_RACE.slow * dt);
  const wants = clamp((slot.side - r.side) * 2.2, -RING_RACE.across, RING_RACE.across);
  const across = besideIt(r, others, wants) ? 0 : wants;
  const over = clamp((slot.up - r.up) * 2.2, -RING_RACE.rise, RING_RACE.rise);
  const drift = r.drift + clamp((r.circle ? 0 : across) - r.drift, -RING_RACE.acrossStart * dt, RING_RACE.acrossStart * dt);
  const rise = r.rise + clamp((r.circle ? 0 : over) - r.rise, -RING_RACE.riseStart * dt, RING_RACE.riseStart * dt);
  const now: RingRider = { ...r, speed, drift, rise, side: r.side + drift * dt, up: r.up + rise * dt };
  if (!r.circle) {
    const progress = r.progress + speed * dt;
    // It turns off to the left there.
    return wheel !== null && r.progress < wheel && progress >= wheel ? { ...now, progress: wheel, circle: { turned: (progress - wheel) / wide, more: false } } : { ...now, progress };
  }
  // Round and round, until it is time to go on; it makes up its mind as it comes out of each circle.
  const { turned, more } = r.circle;
  const on = turned + ((speed * evenly(s, r)) / wide) * dt;
  const [was, is] = [turned % TAU, on % TAU];
  const decides = was < TAU - LEAN_IN && is >= TAU - LEAN_IN;
  if (is < was && !more) return { ...now, circle: null, progress: r.progress + is * wide };
  return { ...now, circle: { turned: on, more: decides ? r.progress === wheel : is < was ? false : more } };
}
