/**
 * The Castle Gallop of Storybook Castle, with Leo the lion.
 *
 * Milo rides Domino round the castle and through the park against all seven
 * friends, each on a pony of their own, with the five dragonets up behind
 * Esme. The child has the reins the whole way: two laps with four jumps in
 * each, then two with six, then three with eight.
 *
 * What there is to be good at is pace: easing off for a sharp bend, which the
 * banners over the way tell of, and asking for each jump in good time, which
 * leaves Domino a little faster than she came.
 *
 * The friends keep to the course by themselves. They ride at a pace of their
 * own that follows the child's: they never get out of sight ahead, they wait
 * for as long as it takes, and they stay close behind a child who is in front,
 * so there is somebody to race at any speed. They make way for Milo and never
 * push him. There is no clock. Whatever place he comes in, the round is
 * finished and everybody is cheered.
 */
import { clamp, smoothstep } from "@/game/core/math";
import { createRng, randRange, shuffle } from "@/game/core/rng";
import { CASTLE_FRIENDS, hurdlesInRound, supportHeight, type CastleFriendId, type CourseHurdleSpec } from "@/game/world/castle/layout";
import { COURSE_HALF } from "@/game/world/castle/sites";
import { COURSE, COURSE_LAP } from "@/game/world/castle/terrain";
import { aheadAlong, bendAt, nearestNear, poseAt, wrapAlong } from "@/game/world/track";
import { halting } from "./kart";
import { IDLE_REINS, PONY, STRIDE, gaitOf, hurdleAhead, overPace, standingPony, stepOver, stepPony, type Gait, type Pony, type PonyEvent, type PonyInput, type PonyWorld } from "./pony";

/** How the race is run, in metres and seconds. */
export const GALLOP = {
  laps: [2, 2, 3],
  /** Leo's word before the start, and the cheer after the end. */
  ready: 2.6,
  cheer: 3.6,
  /** Where the ponies line up: across the course, and how far behind the line each row is. */
  lanes: [-3.2, -1.05, 1.05, 3.2],
  rows: [2.2, 6.6],
  /** The best pace the quickest friend keeps up in each race, and how much less the gentlest does. */
  quickest: [10.4, 10.8, 11.2],
  gentler: 1.8,
  /** The share of Milo's own pace the quickest friend rides at, how much less the gentlest does, and how much less again they all do for a child who goes gently. */
  keeps: [0.995, 1.015, 1.035],
  keepsLess: 0.13,
  forGentle: 0.15,
  /** How much a friend's pace comes and goes as it rides, and over how long, so that the order keeps changing. */
  mood: 0.06,
  moodOver: [13, 24],
  /** The paces between which a child stops being one who goes gently. */
  gentle: [4.5, 9.4],
  /** Over how long Milo's own pace is reckoned, when he goes slower than it and when he goes faster: the friends soon notice that he is off, and are slow to leave him behind. And what it is taken for at the start. */
  usualOver: 12,
  usualUp: 5,
  usualFirst: 9,
  /** However fast a child who goes gently is going just now, it is never reckoned at more than this many times the pace of the whole race, once that has gone on for so long: so one who stops and starts is not left behind by friends who only saw Milo go. */
  steady: 1.06,
  steadyFrom: 14,
  /** From this far ahead of Milo a friend eases off, and this far ahead it stands and waits for him. */
  near: 8,
  wait: 24,
  /** Behind him a friend presses on, by up to this share more, all of it from this far back. */
  press: 0.45,
  pressFrom: 35,
  /** How much a friend slows for a sharp bend. */
  forBend: 0.14,
  /** How quickly a friend's pony picks up speed and slows. */
  pickUp: 4.6,
  slow: 7,
  /** How fast one moves across the course, how quickly it starts to, and how much room it leaves on each side. */
  across: 3.2,
  acrossStart: 14,
  room: 1.85,
  elbows: 1.5,
  /** Close behind Milo nobody rides in his wake, where it would hide him from whoever looks over his shoulder: how far back that reaches, how far to each side of him, and how fast a friend who has come to a stand there steps aside. */
  wake: { long: 8, wide: 1.9, aside: 1.2 },
  /** How long a pony is and how wide, with a hand's breadth to spare; and how fast one moves over that is in another's place. */
  long: 2.1,
  apart: 1.05,
  over: 6,
  /** From this near behind another pony Domino eases to its pace, and how firmly. */
  behind: 4.6,
  easeIn: 20,
  /** Further from the course than this for so long, and the way back is shown. */
  off: 10,
  astrayAfter: 3,
  /** This long without getting any further, or since it was last told, and the child is told how to go on. */
  still: 12,
  /** Slower than this, or backwards, is no way of getting on. */
  stands: 0.25,
  /** The first jumps are called, and again after so many missed, until so many are leapt. A call comes this many seconds before. */
  callFor: 2,
  callAfter: 2,
  callAhead: 1.15,
  /** A friend he passes is named if none has been for this long. */
  nameEvery: 5,
  /** Running wide of a bend is spoken of no more often than this, and no more than this many times. */
  wideEvery: 25,
  wideMost: 3,
} as const;

/** A friend on a pony, somewhere along the course. */
export interface GallopRider {
  id: CastleFriendId;
  /** How far it has ridden, in metres from the start line: less than nothing behind it. */
  progress: number;
  /** How far to the right of the middle of the course it is, and how fast it is moving across. */
  side: number;
  drift: number;
  speed: number;
  gait: Gait;
  /** How many strides its pony has taken: its legs go by it. */
  stride: number;
  /** The leap it is in the middle of: where it left the ground, how long the leap is, and how fast it goes. */
  leap: { from: number; long: number; speed: number } | null;
  /** The best pace it keeps up, and the share of Milo's own pace it rides at. */
  own: number;
  share: number;
  /** How readily it steps over a jump instead of leaping, from 0 to 1, and the draw that decides which. */
  care: number;
  dice: number;
  /** Whether it is in front of Milo. */
  ahead: boolean;
  /** Its place at the finish, once it is home. */
  home: number | null;
}

export type GallopPhase = "ready" | "race" | "finish" | "done";

export interface GallopState {
  phase: GallopPhase;
  round: number;
  time: number;
  /** How long the race has been going, and when this phase began. */
  played: number;
  since: number;
  /** Domino, with Milo on her back. */
  pony: Pony;
  /** How far round he has ridden since the start line, all laps together. */
  progress: number;
  /** When he last got any further, or was last told how to. */
  moved: number;
  /** How fast he has been getting round, over the last little while. */
  usual: number;
  riders: readonly GallopRider[];
  /** How many are home, and Milo's place once he is, from 1. */
  homes: number;
  place: number | null;
  /** Whether his jumps are being called; how many he has leapt since that began, and how many he has missed one after another. */
  calling: boolean;
  leapt: number;
  missed: number;
  /** The jump last called: how far round the whole race it is. */
  called: number;
  /** Since when he has been far off the course, or null; and whether the way on is being shown, which it is until he gets further. */
  offSince: number | null;
  astray: boolean;
  /** How far round he is to be shown which way to steer: for a lap from where he last lost the way. */
  guided: number;
  /** Which way to steer, as it is shown to one who has lost the way, and since when. */
  shown: Steer | null;
  shownAt: number;
  /** Whether he has been told how to go, and she still stands. */
  waiting: boolean;
  /** Whether Domino was on the mown way a moment ago; when a bend was last spoken of, and how often. */
  onWay: boolean;
  wideAt: number;
  wides: number;
  /** When a friend he passed was last named. */
  named: number;
  said: boolean;
}

export type GallopEvent =
  | { type: "ready" }
  | { type: "go" }
  /** Something Domino did: another gait, a leap, a landing, a soft stop. */
  | { type: "pony"; event: PonyEvent }
  /** Leo calls the jump that is coming. */
  | { type: "call" }
  /** A lap ridden; `left` are still to ride. */
  | { type: "lap"; lap: number; left: number }
  | { type: "passed"; rider: CastleFriendId }
  /** She ran wide of a bend, off the mown way, going too fast for it. */
  | { type: "wide" }
  /** `held` where he holds Go already. */
  | { type: "astray"; held?: true }
  | { type: "waiting" }
  | { type: "home"; rider: CastleFriendId; place: number }
  | { type: "finish"; place: number }
  | { type: "done"; passed: true };

/** Which way a child is told to steer, or that it is right as it is. */
export type Steer = "left" | "right" | "on";

type Played = { state: GallopState; events: GallopEvent[] };

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** How far round the course Domino is looked for from where she was. */
const WINDOW = 12;
/** A friend has to be this much in front, or behind, to change places with Milo: side by side nobody does. */
const SWAP = 0.6;
/** Nobody pulls up this near a jump, before it or after it. */
const JUMP_ROOM = 4;
/** How far each side of the middle a friend rides, at most. */
const REACH = COURSE_HALF - PONY.radius;
/** Where a friend looks for room across the course. */
const SIDES = Array.from({ length: 13 }, (_, i) => -REACH + (i * 2 * REACH) / 12);
/** Past the line the friends pull up at the sides, the first of them furthest on. */
const HOME = { first: 30, row: 4.4, side: 3.3, slow: 3 } as const;

const indexOf = (round: number) => Math.max(0, Math.min(GALLOP.laps.length - 1, round - 1));
const lapsOf = (s: Pick<GallopState, "round">) => GALLOP.laps[indexOf(s.round)];
/** How far the whole race is. */
const whole = (s: Pick<GallopState, "round">) => lapsOf(s) * COURSE_LAP;

/** How sharply the course bends just ahead of each metre of a lap: 0 on a straight, 1 at its sharpest bends. */
const SHARP = Array.from({ length: Math.ceil(COURSE_LAP) }, (_, along) => smoothstep(1 / 22, 1 / 13, Math.max(Math.abs(bendAt(COURSE, along)), Math.abs(bendAt(COURSE, along + 5)))));
const sharpness = (along: number) => SHARP[Math.floor(wrapAlong(COURSE, along)) % SHARP.length];
/** The share of a friend's pace that its easing off for bends leaves it over a whole lap. */
const EASED = 1 - (GALLOP.forBend * SHARP.reduce((sum, sharp) => sum + sharp, 0)) / SHARP.length;

/** A number from 0 to 1 that is always the same for the same draw and jump. */
function drawn(dice: number, jump: number): number {
  const value = Math.sin((dice + jump * 12.9898) * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** A round of the Gallop: everybody lined up, the quicker friends in front and Milo in the second row. A round there is none of is ridden as the nearest there is. */
export function startGallop(round: number, seed: number, now: number): GallopState {
  const at = indexOf(round);
  const rng = createRng(seed);
  const order = shuffle(rng, CASTLE_FRIENDS);
  const front = shuffle(rng, GALLOP.lanes);
  const mine = rng() < 0.5 ? 1 : 2;
  const back = shuffle(
    rng,
    GALLOP.lanes.filter((_, i) => i !== mine),
  );
  const last = order.length - 1;
  const riders = order.map((id, rank): GallopRider => {
    const first = rank < front.length;
    return {
      id,
      progress: -GALLOP.rows[first ? 0 : 1],
      side: first ? front[rank] : back[rank - front.length],
      drift: 0,
      speed: 0,
      gait: "stand",
      stride: rng(),
      leap: null,
      own: GALLOP.quickest[at] - (GALLOP.gentler * rank) / last + randRange(rng, -0.2, 0.2),
      share: GALLOP.keeps[at] - (GALLOP.keepsLess * rank) / last + randRange(rng, -0.02, 0.02),
      care: 0.03 + (0.3 * rank) / last,
      dice: randRange(rng, 0, 100),
      ahead: true,
      home: null,
    };
  });
  const start = placeOn(-GALLOP.rows[1], GALLOP.lanes[mine]);
  return {
    phase: "ready",
    round: at + 1,
    time: now,
    played: 0,
    since: 0,
    pony: standingPony(start, { support: supportHeight }),
    progress: -GALLOP.rows[1],
    moved: 0,
    usual: GALLOP.usualFirst,
    riders,
    homes: 0,
    place: null,
    calling: true,
    leapt: 0,
    missed: 0,
    called: -Infinity,
    offSince: null,
    astray: false,
    guided: -Infinity,
    shown: null,
    shownAt: -Infinity,
    waiting: false,
    onWay: true,
    wideAt: -Infinity,
    wides: 0,
    named: -Infinity,
    said: false,
  };
}

/** A place on the course: so far from the start line, so far to the right of its middle, and which way it runs there. */
function placeOn(progress: number, side: number): { x: number; z: number; yaw: number } {
  const { x, z, dirX, dirZ } = poseAt(COURSE, progress);
  // The right of the way along is (-dirZ, dirX).
  return { x: x - dirZ * side, z: z + dirX * side, yaw: Math.atan2(dirX, dirZ) };
}

/** Milo's place as the race stands, from 1. */
export function placeNow(s: GallopState): number {
  return s.place ?? 1 + s.riders.filter((r) => r.ahead).length;
}

/** The way on from where he is: a place a little further round, or, when he has wandered off, just past where he left the course. */
export function gallopGuide(s: GallopState): { x: number; z: number } {
  const { x, z } = poseAt(COURSE, s.progress + (s.offSince === null ? 10 : 5));
  return { x, z };
}

/** Where one of the friends is and which way its pony points, how high it is over the ground, and how far through a leap (null when it is in none). */
export function riderPose(s: GallopState, index: number): { x: number; y: number; z: number; yaw: number; lift: number; leap: number | null } {
  const r = s.riders[index];
  const { x, z, yaw } = placeOn(r.progress, r.side);
  let lift = 0;
  const leap = r.leap ? clamp((r.progress - r.leap.from) / r.leap.long, 0, 1) : null;
  if (leap !== null) lift = PONY.leap.over * 4 * leap * (1 - leap);
  else for (const h of hurdlesInRound(indexOf(s.round))) if (h.high > 0 && Math.abs(h.x - x) < 8 && Math.abs(h.z - z) < 8) lift = Math.max(lift, stepOver(h, x, z));
  return { x, y: supportHeight(x, z) + lift, z, yaw: yaw - Math.atan2(r.drift, Math.max(2, r.speed)) * 0.8, lift, leap };
}

/** The jump straight ahead of Domino that would be leapt if the word were said now, with how far off it is; null when there is none, or it has been asked for already. */
function jumpComing(s: GallopState, world: PonyWorld): { id: string; near: number } | null {
  const { kart, mind } = s.pony;
  if (mind.leap || mind.asked || kart.speed < 0.5) return null;
  const next = hurdleAhead(kart, world.hurdles, Math.max(PONY.close, kart.speed * GALLOP.callAhead));
  return next && next.near > PONY.late ? { id: next.hurdle.id, near: next.near } : null;
}

const coursesOf = new Map<number, PonyWorld>();
/** The jumps of a race as Domino looks for them, without the rest of the ground. */
function jumpsOnly(round: number): PonyWorld {
  let world = coursesOf.get(round);
  if (!world) {
    world = { support: supportHeight, ground: supportHeight, deepWater: -Infinity, surface: () => "road", obstacles: [], hurdles: hurdlesInRound(indexOf(round)) };
    coursesOf.set(round, world);
  }
  return world;
}

/** Whether the Jump button is lit: while the jumps are being called, from the moment a press will leap the next one until it is asked for. */
export function jumpNow(s: GallopState): boolean {
  return s.phase === "race" && s.calling && jumpComing(s, jumpsOnly(s.round)) !== null;
}

/** Moves the race on to `now`. `reins` is null while the child's hands are busy with something else, when Domino pulls up. */
export function tickGallop(state: GallopState, now: number, reins: PonyInput | null, world: PonyWorld): Played {
  const events: GallopEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (left === 0 || state.phase === "done") return { state: left === 0 ? state : { ...state, time: now }, events };
  let s = state;
  if (!s.said) {
    events.push({ type: "ready" });
    s = { ...s, said: true };
  }
  while (left > 1e-9 && s.phase !== "done") {
    const dt = Math.min(left, MAX_STEP);
    left -= dt;
    s = step({ ...s, played: s.played + dt }, dt, reins, world, events);
  }
  return { state: { ...s, time: now }, events };
}

function step(s: GallopState, dt: number, reins: PonyInput | null, world: PonyWorld, events: GallopEvent[]): GallopState {
  const waited = s.played - s.since;
  switch (s.phase) {
    case "ready": {
      // A key already held at the word go is no word to jump.
      const ready = { ...s, pony: { ...s.pony, mind: { ...s.pony.mind, held: reins?.jump ?? false } } };
      if (waited < GALLOP.ready) return ready;
      events.push({ type: "go" });
      return { ...ready, phase: "race", since: s.played, moved: s.played };
    }
    case "race":
      return raced(s, dt, reins, world, events);
    case "finish": {
      const on = othersOn({ ...s, pony: riddenBy(s, null, dt, world, events) }, dt, events);
      if (waited < GALLOP.cheer) return on;
      events.push({ type: "done", passed: true });
      return { ...on, phase: "done" };
    }
    default:
      return s;
  }
}

/** Domino a moment on, by her own rules. */
function riddenBy(s: GallopState, reins: PonyInput | null, dt: number, world: PonyWorld, events: GallopEvent[]): Pony {
  const { pony, events: told } = stepPony(s.pony, reins ?? { ...IDLE_REINS, ...halting(s.pony.kart) }, dt, world, reins !== null);
  for (const event of told) events.push({ type: "pony", event });
  return pony;
}

function raced(before: GallopState, dt: number, reins: PonyInput | null, world: PonyWorld, events: GallopEvent[]): GallopState {
  const mine: GallopEvent[] = [];
  let s: GallopState = { ...before, pony: easedIn(before, riddenBy(before, reins, dt, world, mine), dt) };
  events.push(...mine);
  s = further(s, dt, events);
  s = called(s, mine, world, events);
  s = strayedWide(before, s, world, events);
  s = othersOn(s, dt, events);
  if (s.progress < whole(s)) return s;
  const place = s.homes + 1;
  events.push({ type: "finish", place });
  return { ...s, phase: "finish", place, homes: place, since: s.played, calling: false, offSince: null, astray: false, waiting: false };
}

/** Domino will not run into another pony: right behind one she eases to its pace until it has made way, or she is ridden round it. Never in the air, and never to less than its pace. */
function easedIn(s: GallopState, pony: Pony, dt: number): Pony {
  const { kart, mind } = pony;
  if (mind.leap || kart.speed <= 0) return pony;
  const at = nearestNear(COURSE, kart.x, kart.z, wrapAlong(COURSE, s.progress), WINDOW);
  let most = Infinity;
  for (const r of s.riders) {
    const gap = r.progress - s.progress - Math.max(0, aheadAlong(COURSE, wrapAlong(COURSE, s.progress), at.along));
    if (gap < 0.4 || gap > GALLOP.behind || Math.abs(r.side - at.side) > 1) continue;
    most = Math.min(most, Math.max(1, r.speed) + 0.4 + Math.max(0, gap - 2) * 2.6);
  }
  return kart.speed <= most ? pony : { ...pony, kart: { ...kart, speed: Math.max(most, kart.speed - GALLOP.easeIn * dt) } };
}

/** How far round he is now: only ever further, and only for riding along the course, not across the park. */
function further(s: GallopState, dt: number, events: GallopEvent[]): GallopState {
  const { kart } = s.pony;
  const was = wrapAlong(COURSE, s.progress);
  const near = nearestNear(COURSE, kart.x, kart.z, was, WINDOW);
  const away = near.distance > GALLOP.off;
  const on = away ? 0 : Math.max(0, aheadAlong(COURSE, was, near.along));
  const pace = Math.min(PONY.tops.gallop, on / dt);
  const usual = s.usual + (pace - s.usual) * Math.min(1, dt / (pace > s.usual ? GALLOP.usualUp : GALLOP.usualOver));
  const offSince = away ? (s.offSince ?? s.played) : null;
  const rides = kart.speed >= GALLOP.stands;
  if (away || on <= 1e-4) {
    const still: GallopState = { ...s, usual, offSince, waiting: s.waiting && !rides };
    // Told again every so often for as long as he gets no further, and sooner that he has left the course.
    const quiet = s.played - s.moved >= GALLOP.still;
    if (!quiet && (offSince === null || s.astray || s.played - offSince < GALLOP.astrayAfter)) return still;
    // One who stands, or goes backwards, is told how to go; one who rides about is shown the way.
    const lost = away || rides;
    events.push({ type: lost ? "astray" : "waiting" });
    return { ...still, astray: s.astray || lost, guided: lost ? s.progress + COURSE_LAP : s.guided, waiting: !rides, moved: s.played };
  }
  const progress = s.progress + on;
  const lap = Math.floor(progress / COURSE_LAP);
  if (lap > Math.floor(s.progress / COURSE_LAP) && lap >= 1 && lap < lapsOf(s)) events.push({ type: "lap", lap, left: lapsOf(s) - lap });
  return { ...s, usual, offSince: null, astray: false, waiting: false, progress, moved: s.played };
}

/** Keeps count of his jumps, and has Leo call the next when it is time and he still wants calling. */
function called(s: GallopState, mine: readonly GallopEvent[], world: PonyWorld, events: GallopEvent[]): GallopState {
  let on = s;
  for (const e of mine) {
    if (e.type !== "pony") continue;
    if (e.event.type === "leap") {
      const leapt = on.leapt + 1;
      on = { ...on, leapt, missed: 0, calling: on.calling && leapt < GALLOP.callFor };
    } else if (e.event.type === "over") {
      const missed = on.missed + 1;
      on = missed >= GALLOP.callAfter ? { ...on, missed: 0, leapt: 0, calling: true } : { ...on, missed };
    }
  }
  if (!on.calling) return on;
  const next = jumpComing(on, world);
  // The same jump is called once each time round.
  if (!next || Math.abs(on.progress + next.near - on.called) < JUMP_ROOM) return on;
  events.push({ type: "call" });
  return { ...on, called: on.progress + next.near };
}

/** Whether she has just run off the mown way at a bend, going faster than a canter. */
function strayedWide(before: GallopState, s: GallopState, world: PonyWorld, events: GallopEvent[]): GallopState {
  const { kart, mind } = s.pony;
  if (mind.leap) return s;
  const onWay = world.surface(kart.x, kart.z) !== "sand";
  const fast = before.pony.kart.speed > PONY.tops.canter + 0.5;
  const bend = Math.max(sharpness(s.progress - 6), sharpness(s.progress));
  if (onWay || !before.onWay || !fast || bend < 0.3 || s.wides >= GALLOP.wideMost || s.played - s.wideAt < GALLOP.wideEvery) return { ...s, onWay };
  events.push({ type: "wide" });
  return { ...s, onWay, wides: s.wides + 1, wideAt: s.played };
}

/** Someone a friend has to share the course with. */
interface Neighbour {
  progress: number;
  side: number;
  /** How fast it is moving across. */
  drift: number;
  speed: number;
  milo: boolean;
}

/** Milo's own pace, as the friends reckon it: how fast he has been going just lately, but for a child who goes gently not much more than the whole race so far. */
function milosPace(s: GallopState): number {
  const ridden = s.played - GALLOP.ready;
  if (ridden < GALLOP.steadyFrom) return s.usual;
  const mean = (s.progress + GALLOP.rows[1]) / ridden;
  return Math.min(s.usual, mean * (GALLOP.steady + smoothstep(GALLOP.gentle[0], GALLOP.gentle[1], mean)));
}

/** The pace a friend would like: a share of Milo's own, no faster than it can keep up, waiting for him when it is ahead and pressing on when it is behind. */
function paceFor(s: GallopState, r: GallopRider): number {
  if (s.place !== null) return Math.max(6, Math.min(r.own, s.usual));
  const his = milosPace(s);
  const gently = 1 - smoothstep(GALLOP.gentle[0], GALLOP.gentle[1], his);
  const [least, most] = GALLOP.moodOver;
  const mood = 1 + GALLOP.mood * Math.sin(r.dice + (2 * Math.PI * s.played) / (least + (most - least) * drawn(r.dice, 0.5)));
  const pace = mood * Math.min(r.own, (r.share - GALLOP.forGentle * gently) * his);
  const gap = r.progress - s.progress;
  if (gap < 0) return Math.min(PONY.tops.gallop, pace * (1 + GALLOP.press * Math.min(1, -gap / GALLOP.pressFrom)));
  return pace * clamp(1 - (gap - GALLOP.near) / (GALLOP.wait - GALLOP.near), 0, 1);
}

/** Whether a friend rides close behind Milo; if it is not well to one side of him as well, it comes between him and whoever looks over his shoulder. */
const inWake = (r: GallopRider, milo: Neighbour): boolean => milo.progress > r.progress && milo.progress - r.progress < GALLOP.wake.long;

/** Where across the course there is most room for a friend: near where it is, if it can stay there. */
function roomFor(r: GallopRider, others: readonly Neighbour[]): number {
  let best = r.side;
  let least = Infinity;
  // Those just ahead that it is catching up with, those beside it, and Milo coming up behind.
  const close = others.filter((o) => {
    const gap = o.progress - r.progress;
    return gap <= 3.4 + Math.max(0, r.speed - o.speed) * 1.1 && gap >= -(o.milo ? 3.4 + Math.max(0, o.speed - r.speed) * 1.2 : 2.6);
  });
  const [milo] = others;
  const behindHim = inWake(r, milo);
  if (close.length === 0 && !behindHim) return clamp(r.side, 0.6 - REACH, REACH - 0.6);
  for (const side of SIDES) {
    let cost = Math.abs(side - r.side) * 0.35 + Math.max(0, Math.abs(side) - REACH + 0.6) * 0.3;
    for (const o of close) {
      // Milo is made way for where he will be by the time he is there.
      const soon = o.milo && o.speed > r.speed ? clamp((r.progress - o.progress - 2) / (o.speed - r.speed), 0, 1.2) : 0;
      const over = GALLOP.room + (o.milo ? 0.2 : 0) - Math.abs(clamp(o.side + o.drift * soon, -COURSE_HALF, COURSE_HALF) - side);
      if (over > 0) cost += over * (o.milo ? 6 : 4);
    }
    if (behindHim) cost += Math.max(0, GALLOP.wake.wide - Math.abs(milo.side - side)) * 3;
    if (cost < least - 1e-9) {
      least = cost;
      best = side;
    }
  }
  return best;
}

/** How hard a friend leans away from whoever it is all but touching, and to which side: both of them do, so they part. */
function elbowRoom(r: GallopRider, others: readonly Neighbour[]): number {
  let push = 0;
  for (const o of others) {
    const aside = r.side - o.side;
    if (Math.abs(o.progress - r.progress) > 2.9 || Math.abs(aside) > GALLOP.elbows) continue;
    const away = aside > 0 || (aside === 0 && r.dice > 50) ? 1 : -1;
    push += away * (GALLOP.elbows - Math.abs(aside)) * (o.milo ? 5 : 3.5);
  }
  return clamp(push, -GALLOP.across, GALLOP.across);
}

/**
 * Two ponies are never in the same place for more than a moment. A friend that is moves over bodily, in the air as well: quickly for Milo,
 * who is always the one made way for, and a little for one another, where each of the two goes half the way.
 */
function apartFrom(others: readonly Neighbour[], r: GallopRider, dt: number): GallopRider {
  let { side } = r;
  for (const o of others) {
    const aside = side - o.side;
    const room = GALLOP.apart - Math.abs(aside);
    if (room <= 0 || Math.abs(o.progress - r.progress) > GALLOP.long) continue;
    const away = aside > 0 || (aside === 0 && r.dice > 50) ? 1 : -1;
    side += away * Math.min(room, (o.milo ? GALLOP.over : GALLOP.over / 2) * dt);
  }
  return side === r.side ? r : { ...r, side: clamp(side, -COURSE_HALF, COURSE_HALF) };
}

/** The next jump in front of a friend, or the one it is on: how far round the whole race its middle is, and which jump of the race it is. */
function nextJump(jumps: readonly CourseHurdleSpec[], progress: number): { jump: CourseHurdleSpec; at: number; count: number } {
  const lap = Math.floor(progress / COURSE_LAP);
  for (let k = 0; ; k++) {
    const jump = jumps[k % jumps.length];
    const on = lap + Math.floor(k / jumps.length);
    const at = on * COURSE_LAP + jump.along;
    if (at + jump.deep / 2 + PONY.over.ramp > progress) return { jump, at, count: on * jumps.length + (k % jumps.length) };
  }
}

/** The friends a moment on. */
function othersOn(s: GallopState, dt: number, events: GallopEvent[]): GallopState {
  const jumps = hurdlesInRound(indexOf(s.round));
  const { kart } = s.pony;
  const milo = nearestNear(COURSE, kart.x, kart.z, wrapAlong(COURSE, s.progress), WINDOW);
  const { dirX, dirZ } = poseAt(COURSE, milo.along);
  // How fast he moves to the right of the way along, which is (-dirZ, dirX).
  const across = kart.speed * (Math.cos(kart.yaw) * dirX - Math.sin(kart.yaw) * dirZ);
  const me: Neighbour = { progress: s.progress, side: milo.side, drift: across, speed: Math.max(0, kart.speed), milo: true };
  let { homes, named } = s;
  const riders = s.riders.map((r, i) => {
    const others: Neighbour[] = [me];
    for (const [k, o] of s.riders.entries()) if (k !== i) others.push({ progress: o.progress, side: o.side, drift: o.drift, speed: o.speed, milo: false });
    const now = apartFrom(others, riddenOn(s, r, others, jumps, dt), dt);
    if (now.home === null && now.progress >= whole(s)) {
      homes++;
      now.home = homes;
      events.push({ type: "home", rider: r.id, place: homes });
    }
    const gap = now.progress - s.progress;
    if (s.place === null && now.home === null) {
      if (r.ahead && gap < -SWAP) {
        now.ahead = false;
        if (s.phase === "race" && s.played - named > GALLOP.nameEvery) {
          named = s.played;
          events.push({ type: "passed", rider: r.id });
        }
      } else if (!r.ahead && gap > SWAP) now.ahead = true;
    } else if (now.home !== null && s.place === null) now.ahead = true;
    return now;
  });
  return { ...s, riders, homes, named };
}

/** One friend a moment on: its pace, its jumps, and its way past the others. */
function riddenOn(s: GallopState, r: GallopRider, others: readonly Neighbour[], jumps: readonly CourseHurdleSpec[], dt: number): GallopRider {
  if (r.leap) {
    // In the air it keeps its pace and its line.
    const progress = r.progress + r.leap.speed * dt;
    const down = progress >= r.leap.from + r.leap.long;
    return { ...r, progress, speed: r.leap.speed, drift: 0, leap: down ? null : r.leap, stride: r.stride + (r.leap.speed * dt) / STRIDE.gallop / 2 };
  }
  let pace = (paceFor(s, r) * (1 - GALLOP.forBend * sharpness(r.progress))) / EASED;
  let side = roomFor(r, others);
  if (r.home !== null) {
    // Home: it pulls up at the side of the way, the first of them furthest on, so that nobody comes to stand in front of another.
    const slot = r.home - 1 - (s.place !== null && s.place < r.home ? 1 : 0);
    const to = whole(s) + HOME.first - Math.floor(slot / 2) * HOME.row;
    pace = Math.min(pace, Math.sqrt(2 * HOME.slow * Math.max(0, to - r.progress)));
    side = slot % 2 === 0 ? -HOME.side : HOME.side;
  }
  const [milo] = others;
  // Where it would hide him, it steps out to one side, even from a stand.
  const hides = r.home === null && inWake(r, milo) && Math.abs(milo.side - r.side) < GALLOP.wake.wide;
  // With Milo all but on top of it, it drops back and lets him go by.
  if (r.home === null && Math.abs(milo.side - r.side) < 1.1 && Math.abs(milo.progress - r.progress) < 1.6) pace = Math.min(pace, Math.max(0, milo.speed - 2));
  // Behind somebody slower with no way past, it keeps its distance.
  for (const o of others) {
    const gap = o.progress - r.progress;
    if (gap <= 0 || gap > 3.6 || Math.abs(o.side - r.side) > GALLOP.room - 0.35) continue;
    pace = Math.min(pace, Math.max(0, o.speed + (gap - 3) * 2.5));
  }
  const { jump, at, count } = nextJump(jumps, r.progress);
  const near = at - jump.deep / 2 - r.progress;
  const careful = jump.high > 0 && drawn(r.dice, count) < r.care;
  if (Math.abs(at - r.progress) < jump.deep / 2 + JUMP_ROOM) pace = Math.max(pace, 3);
  let slow: number = GALLOP.slow;
  if (careful && near > -jump.deep - PONY.over.ramp) {
    pace = Math.min(pace, Math.max(PONY.over.speed, overPace(near)));
    slow = PONY.over.slow;
  }
  const speed = r.speed < pace ? Math.min(pace, r.speed + GALLOP.pickUp * dt) : Math.max(pace, r.speed - slow * dt);
  if (!careful && near > 0) {
    const long = Math.max(speed * PONY.leap.takes, jump.deep + 2 * PONY.leap.past);
    if (at - r.progress <= long / 2) return { ...r, leap: { from: r.progress, long: 2 * (at - r.progress), speed: long / PONY.leap.takes }, speed: long / PONY.leap.takes, drift: 0, gait: "gallop" };
  }
  // Across the course: only as fast as it goes along it, so nobody slides sideways. A pony that steps aside from a stand turns its nose that way.
  const most = Math.min(GALLOP.across, Math.max(speed * 0.6, hides ? GALLOP.wake.aside : 0));
  const wanted = clamp((side - r.side) * 2.4, -most, most) + elbowRoom(r, others) * Math.min(1, speed / 1.5);
  const drift = r.drift + clamp(wanted - r.drift, -GALLOP.acrossStart * dt, GALLOP.acrossStart * dt);
  const steps = Math.max(speed, Math.abs(drift));
  const gait = gaitOf(steps);
  return { ...r, progress: r.progress + speed * dt, side: clamp(r.side + drift * dt, -REACH, REACH), drift, speed, gait, stride: r.stride + (steps * dt) / STRIDE[gait] };
}
