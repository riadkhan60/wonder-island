/**
 * Marble Run Laps of Lantern Fair, with Paco.
 *
 * Milo and all seven friends roll their balls round the marble run: two laps
 * at first, then three. The ball is the child's to roll all the way. In the
 * first round the grassy short way at the fork is shut; then both ways are
 * open, some friends take one and some the other, and once Milo has been
 * both ways Paco says which was quicker for him, as it really was.
 *
 * There is no clock to be seen. Friends who get well ahead take it easy, the
 * race waits for Milo for as long as he likes, it has fewer laps when they
 * take him long, and whatever place he rolls home in is cheered. Ropes hung
 * with lanterns run along both sides for as long as a race lasts, so nobody
 * ever rolls out of it; Milo never turns right round in it, so that whoever
 * holds Go gets on, however they swing the wheel; and with nobody steering he
 * runs on along the run, and at the fork the way that Paco's words say. Balls
 * only ever touch softly.
 */
import { createRng, randRange, shuffle } from "@/game/core/rng";
import type { RunWay } from "@/game/world/funfair/run";
import { BALL, HOLD, meetBalls, rollSpeed, standingBall, stepBall, type Ball, type BallWorld } from "./ball";
import { wrapYaw, type KartEvent, type KartInput } from "./kart";

/** Everybody who rolls along, each in a ball of their own; Vera's batlings ride with her. */
export const MARBLE_FRIENDS = ["vera", "paco", "posy", "kiri", "tulip", "wallace", "nina"] as const;
export type MarbleFriendId = (typeof MARBLE_FRIENDS)[number];

interface Pose {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
}

/** The run as a round is rolled on it. */
export interface Raceway {
  /** The ground between the ropes, and the same for whoever is home, who may turn right round on it. */
  world: BallWorld;
  waiting: BallWorld;
  /** The ground between the ropes for one who makes for the one or the other way at the fork, and is led along it while nobody steers. */
  making: Readonly<Record<RunWay, BallWorld>>;
  /** Where in the run a spot is: by which way, how far round from the starting line, and how far to the right of the middle; null outside it. */
  place(x: number, z: number): { way: RunWay; far: number; side: number } | null;
}

/** Where the race is rolled. */
export interface MarbleCourse {
  /** The run with both ways open, and as it is in the first round, with a rope across the short way. */
  open: Raceway;
  shut: Raceway;
  /** How long a lap is, and how far round the short way leaves the run and joins it again. */
  length: number;
  fork: { in: number; out: number };
  /** The middle of the run so far round, by one way or the other. */
  pose(way: RunWay, far: number): Pose;
  /** Where the balls line up, from the front row to the back. */
  grid: readonly { x: number; z: number; yaw: number }[];
  /** Where they wait beside the run past the line once they are home, the first one home first. */
  home: readonly { far: number; side: number }[];
}

export const MARBLES = {
  laps: [2, 3, 3],
  /** Milo's place on the grid, counted from the front: in the last row, so that he has everybody before him to see and to roll after, and nobody between him and the camera. */
  start: 6,
  /** A race that would take longer than this, in seconds, at the pace he is going has fewer laps, and at least the one he is on. */
  longest: 230,
  /** How much of a full push the gentlest and the quickest friend roll with, round by round. */
  gentlest: [0.14, 0.28, 0.45],
  quickest: [0.42, 0.66, 0.92],
  /**
   * How far ahead of Milo each friend starts to take it easy, from the gentlest
   * to the quickest: the gentle ones hang back while he is still in front, so
   * that a child who is slow has friends behind as well as ahead. Over so many
   * metres more they slow to this, but one who is behind him keeps up with him
   * to within a little; and off the grid everybody goes for so many metres.
   * Round by round the three quickest wait until they are further ahead.
   */
  easeFrom: [-60, -45, -30, -15, 0, 8, 14],
  easeLater: [0, 6, 20],
  easeOver: 28,
  easeTo: 4,
  keepUp: 0.7,
  easeAfter: 50,
  /** A friend who rolls slower than this pushes at least this hard. */
  crawl: 3.4,
  getOn: 0.75,
  /** One who is this far behind him pushes this much harder. */
  chase: 0.12,
  chaseOver: 45,
  /** When he has not got on for this long, for whatever reason, he is told what to press, and then again after this. */
  stillAfter: 9,
  stillAgain: 14,
  /** Paco speaks of the fork this far before it. */
  forkAhead: 26,
  /** So far past its beginning he has picked one of its ways. */
  forkPicked: 12,
  /**
   * From so far before it a child can steer him into the other way than the
   * one he is led along: by holding the wheel over at least this much, until
   * he faces this far to the left of straight on, in radians.
   */
  forkFrom: 8,
  forkSteer: 0.25,
  forkAside: 0.2,
  /** Ways nearer to each other than this, in seconds, are as quick as each other. */
  same: 0.35,
  /** Going downhill as fast as this for the first time is worth a word. */
  quick: 12,
  /** How long the cheer lasts, once Milo is home. */
  cheer: 3,
} as const;

/** Paco's words at the start: never a countdown in numbers. */
const READY_AT = [0.6, 1.6, 2.6] as const;
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;
/** How a ball comes to rest past the line: gently, both pedals together. */
const ROLL_OUT: KartInput = { steer: 0, throttle: 1, brake: 0.45 };

export type MarblePhase = "ready" | "race" | "finish" | "done";

export interface Roller {
  ball: Ball;
  /** How far it has come along the run from the starting line, a whole lap more each time round; less than nothing on the grid. */
  far: number;
  /** The way it is on, or was last on. */
  way: RunWay;
  /** Its place at the finish, from 1, once it is home. */
  home: number | null;
}

export interface MarbleRival extends Roller {
  id: MarbleFriendId;
  /** The share of a full push it rolls with, and how far ahead of Milo it starts to take it easy. */
  pace: number;
  easy: number;
  /** How far to the right of the middle it likes to roll. */
  lane: number;
  /** The way it takes at the fork, lap by lap. */
  ways: readonly RunWay[];
  /** After how many laps it is home. */
  laps: number;
}

export interface MarbleState {
  phase: MarblePhase;
  round: number;
  laps: number;
  time: number;
  played: number;
  since: number;
  /** How many of the starting words have been said. */
  words: number;
  milo: Roller;
  rivals: readonly MarbleRival[];
  /** Milo's place as the race stands, from 1. */
  place: number;
  homes: number;
  /** When he left the fork's beginning behind, if he has rolled on from there without a break. */
  entered: number | null;
  /** The way he took in the middle of the fork. */
  by: RunWay | null;
  /** The way at the fork that he makes for, and is led along while nobody steers. */
  going: RunWay;
  /** How long each way last took him, once he has taken it. */
  took: Readonly<Record<RunWay, number | null>>;
  /** The lap on which Paco last spoke of the fork. */
  forkLap: number;
  compared: boolean;
  /** The furthest he has been, when he last got on from there, and when he was last told how to. */
  best: number;
  onAt: number;
  told: number;
  whee: boolean;
}

export type MarbleEvent =
  | { type: "ready" }
  | { type: "steady" }
  | { type: "go"; laps: number }
  /** Milo is on a new lap, counted from 1. */
  | { type: "lap"; lap: number; last: boolean }
  /** The fork is just ahead, both ways open; `tried` is the only way he has been, if he has been one. */
  | { type: "fork"; tried: RunWay | null }
  /** He is through the fork; and once he has been both ways, which was quicker for him. */
  | { type: "way"; way: RunWay; quicker: RunWay | "same" | null }
  /** He has not got on for a while. */
  | { type: "still" }
  /** The race has fewer laps than it had: so many, and the one he is on is the last. */
  | { type: "fewer"; laps: number }
  /** Quick for the first time, down a hill. */
  | { type: "quick" }
  | { type: "place"; place: number; was: number }
  | { type: "nudge"; who: MarbleFriendId; speed: number }
  | { type: "kart"; event: KartEvent }
  | { type: "home"; who: MarbleFriendId; placing: number }
  /** Everybody else is home: the next time he comes to the line is his finish. */
  | { type: "waiting" }
  | { type: "finish"; placing: number; racers: number }
  | { type: "done"; placing: number; passed: true };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** So far round one lap, from nothing up to its length. */
const round = (course: Pick<MarbleCourse, "length">, far: number) => ((far % course.length) + course.length) % course.length;

/** The run as this round is rolled on it. */
export const raceway = (state: Pick<MarbleState, "round">, course: MarbleCourse): Raceway => (state.round === 1 ? course.shut : course.open);

function roller(course: MarbleCourse, spot: { x: number; z: number; yaw: number }): Roller {
  const at = course.open.place(spot.x, spot.z)!;
  return { ball: standingBall(course.open.world, spot), far: at.far > course.length / 2 ? at.far - course.length : at.far, way: "run", home: null };
}

export function startMarble(played: number, seed: number, now: number, course: MarbleCourse): MarbleState {
  const level = clamp(Math.round(played), 1, 3);
  const rng = createRng(seed);
  const laps = MARBLES.laps[level - 1];
  const count = MARBLE_FRIENDS.length;
  const low = MARBLES.gentlest[level - 1];
  const high = MARBLES.quickest[level - 1];
  const hands = shuffle(rng, Array.from({ length: count }, (_, i) => ({ pace: low + ((high - low) * i) / (count - 1) + randRange(rng, -0.01, 0.01), easy: MARBLES.easeFrom[i] + (i >= count - 3 ? MARBLES.easeLater[level - 1] : 0) })));
  const lanes = shuffle(rng, Array.from({ length: count }, (_, i) => -2.1 + (4.2 * i) / (count - 1)));
  // Lap by lap about as many friends take the one way as the other, and nobody the same way every time.
  const splits = Array.from({ length: laps }, () => shuffle(rng, Array.from({ length: count }, (_, i): RunWay => (i < 3 ? "short" : "run"))));
  const own = MARBLES.start;
  const starts = shuffle(rng, course.grid.map((_, i) => i).filter((i) => i !== own));
  const rivals = MARBLE_FRIENDS.map((id, i): MarbleRival => {
    const ways = splits.map((split) => split[i]);
    if (!ways.includes("run")) ways[laps - 1] = "run";
    return { ...roller(course, course.grid[starts[i]]), id, ...hands[i], lane: lanes[i], ways: level === 1 ? ways.map((): RunWay => "run") : ways, laps };
  });
  return {
    phase: "ready",
    round: level,
    laps,
    time: now,
    played: 0,
    since: 0,
    words: 0,
    milo: roller(course, course.grid[own]),
    rivals,
    place: own + 1,
    homes: 0,
    entered: null,
    by: null,
    going: "short",
    took: { run: null, short: null },
    forkLap: -1,
    compared: false,
    best: -Infinity,
    onAt: 0,
    told: -Infinity,
    whee: false,
  };
}

/** The lap Milo is on, from 1. */
export const marbleLap = (state: Pick<MarbleState, "milo" | "laps">, course: Pick<MarbleCourse, "length">): number => clamp(Math.floor(state.milo.far / course.length) + 1, 1, state.laps);

export function tickMarble(state: MarbleState, now: number, input: KartInput, course: MarbleCourse): { state: MarbleState; events: MarbleEvent[] } {
  const events: MarbleEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let s = state;
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    s = step(s, dt, input, course, events);
    left -= dt;
  }
  return { state: { ...s, time: now }, events };
}

/** A ball moved on, and how far along the run that has brought it. */
function moved(one: Roller, input: KartInput, dt: number, way: Raceway, course: MarbleCourse, ground = one.home === null ? way.world : way.waiting): { one: Roller; events: KartEvent[] } {
  const { kart, events } = stepBall(one.ball, input, dt, ground);
  const at = way.place(kart.x, kart.z);
  if (!at) return { one: { ...one, ball: kart }, events };
  return { one: { ...one, ball: kart, far: one.far + wrapLap(course, at.far - round(course, one.far)), way: at.way }, events };
}

/** The shorter way round from one place in the lap to another. */
function wrapLap(course: MarbleCourse, by: number): number {
  const half = course.length / 2;
  return by > half ? by - course.length : by < -half ? by + course.length : by;
}

/** The pedals and the wheel of a friend: along the run on their own line, by the way they take on this lap, and past whoever is in front. */
function rivalInput(rival: MarbleRival, own: number, state: MarbleState, course: MarbleCourse, spots: readonly { far: number; side: number }[]): KartInput {
  const { ball } = rival;
  const speed = rollSpeed(ball);
  const lap = clamp(Math.floor(rival.far / course.length), 0, rival.ways.length - 1);
  const way = rival.ways[lap];
  let lane = rival.lane + 0.7 * Math.sin(rival.far * 0.035 + rival.lane * 2);
  for (const other of spots) {
    // Whoever is just ahead on the run, on this lap or another.
    const gap = wrapLap(course, round(course, other.far) - round(course, rival.far));
    if (gap > 0.5 && gap < 7 + speed * 0.4 && Math.abs(other.side - lane) < 2.5) lane = other.side + (lane >= other.side ? 2.6 : -2.6);
  }
  const ahead = rival.far - state.milo.far;
  const easy = ahead > rival.easy && rival.far > MARBLES.easeAfter;
  // Whoever is taking it easy lets Milo by: over to the side he is not on.
  if (easy && ahead > 0 && ahead < 12) lane = spots[own + 1].side >= spots[0].side ? 3.2 : -3.2;
  lane = clamp(lane, -3.2, 3.2);
  const to = course.pose(way, rival.far + 4 + 0.5 * speed);
  const aimX = to.x - to.dirZ * lane;
  const aimZ = to.z + to.dirX * lane;
  const off = wrapYaw(Math.atan2(aimX - ball.x, aimZ - ball.z) - ball.yaw);
  const steer = clamp(-off * 2.2, -1, 1);
  let cap = 13 - (13 - MARBLES.easeTo) * clamp((ahead - rival.easy) / MARBLES.easeOver, 0, 1);
  if (ahead < 0) cap = Math.max(cap, state.milo.far / state.played - MARBLES.keepUp);
  if (easy && speed > cap) return { steer, throttle: 0, brake: 0.35 };
  const pace = rival.pace + MARBLES.chase * clamp(-ahead / MARBLES.chaseOver, 0, 1);
  // Even the gentlest gets going again from a standstill on a hill.
  return { steer, throttle: Math.min(1, speed < MARBLES.crawl ? Math.max(pace, MARBLES.getOn) : pace), brake: 0 };
}

/** The pedals of a friend who is home: on to their place beside the run, and there round to look at who comes next. */
function homeInput(rival: MarbleRival, course: MarbleCourse): KartInput {
  const { ball } = rival;
  const spot = course.home[(rival.home! - 1) % course.home.length];
  const gap = wrapLap(course, spot.far - round(course, rival.far));
  if (gap < 2.5) {
    const back = course.pose("run", rival.far);
    const off = wrapYaw(Math.atan2(-back.dirX, -back.dirZ) - ball.yaw);
    return { ...HOLD, steer: rollSpeed(ball) > 0.3 ? 0 : clamp(-off * 1.4, -0.7, 0.7) };
  }
  const to = course.pose("run", rival.far + Math.min(gap, 5));
  const off = wrapYaw(Math.atan2(to.x - to.dirZ * spot.side - ball.x, to.z + to.dirX * spot.side - ball.z) - ball.yaw);
  return { steer: clamp(-off * 2.2, -1, 1), throttle: rollSpeed(ball) > 5 ? 0 : 0.6, brake: 0 };
}

function step(state: MarbleState, dt: number, input: KartInput, course: MarbleCourse, events: MarbleEvent[]): MarbleState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  if (state.phase === "ready") {
    let { words } = state;
    while (words < READY_AT.length && played >= READY_AT[words]) {
      events.push(words === 0 ? { type: "ready" } : words === 1 ? { type: "steady" } : { type: "go", laps: state.laps });
      words++;
    }
    return { ...state, played, words, phase: words === READY_AT.length ? "race" : "ready" };
  }

  const racing = state.phase === "race";
  const way = raceway(state, course);
  const going = racing ? makesFor(state, input, course) : state.going;
  const mine = racing ? moved(state.milo, input, dt, way, course, way.making[going]) : moved(state.milo, ROLL_OUT, dt, way, course);
  for (const event of mine.events) events.push({ type: "kart", event });
  let milo = mine.one;

  const spots = [state.milo, ...state.rivals].map((one) => ({ far: one.far, side: way.place(one.ball.x, one.ball.z)?.side ?? 99 }));
  let { homes } = state;
  const rivals = state.rivals.map((rival, i): MarbleRival => {
    const hands = rival.home !== null ? homeInput(rival, course) : rivalInput(rival, i, state, course, spots);
    let one: MarbleRival = { ...rival, ...moved(rival, hands, dt, way, course).one };
    if (one.home === null && one.far >= one.laps * course.length) {
      homes++;
      events.push({ type: "home", who: one.id, placing: homes });
      one = { ...one, home: homes };
    }
    return one;
  });

  // Balls that touch give each other a soft push: Milo's with each, and they with one another. One that only brushes past his is not told of.
  rivals.forEach((rival, i) => {
    const met = meetBalls(milo.ball, rival.ball);
    if (!met) return;
    milo = { ...milo, ball: met.a };
    rivals[i] = { ...rival, ball: met.b };
    if (met.closing >= BALL.bumpQuiet) events.push({ type: "nudge", who: rival.id, speed: met.closing });
  });
  for (let i = 0; i < rivals.length; i++) {
    for (let k = i + 1; k < rivals.length; k++) {
      const met = meetBalls(rivals[i].ball, rivals[k].ball);
      if (!met) continue;
      rivals[i] = { ...rivals[i], ball: met.a };
      rivals[k] = { ...rivals[k], ball: met.b };
    }
  }

  const on: MarbleState = { ...state, played, milo, rivals, homes, going };
  if (!racing) {
    if (played - state.since < MARBLES.cheer) return on;
    events.push({ type: "done", placing: milo.home!, passed: true });
    return { ...on, phase: "done" };
  }
  if (homes === rivals.length && state.homes < homes) events.push({ type: "waiting" });
  return placed(told(forked(lined(fewer(on, state, course, events), state, course, events), state, course, events), input, events), course, events);
}

/** Halfway round each lap the race is looked at: one that would take very long at Milo's pace gets fewer laps. */
function fewer(state: MarbleState, before: MarbleState, course: MarbleCourse, events: MarbleEvent[]): MarbleState {
  const half = Math.floor(state.milo.far / course.length + 0.5);
  if (half < 1 || half <= Math.floor(before.milo.far / course.length + 0.5) || half >= state.laps) return state;
  const lapTime = (state.played / state.milo.far) * course.length;
  const laps = clamp(Math.floor(MARBLES.longest / lapTime), half, state.laps);
  if (laps === state.laps) return state;
  // It is only said when it is the lap he is on that has become the last.
  if (laps === half) events.push({ type: "fewer", laps });
  // Whoever is past the arch for the last time already is home the next time they come to it.
  const rivals = state.rivals.map((rival) => ({ ...rival, laps: Math.min(rival.laps, Math.max(laps, Math.floor(rival.far / course.length) + 1)) }));
  const shorter = { ...state, laps, rivals };
  // They have further to roll than he has now, and so his place is another; but what is told is only that this is the last lap.
  return { ...shorter, place: placeOf(shorter, course) };
}

/** How far a ball still has to roll until it is home. */
const toRoll = (far: number, laps: number, course: Pick<MarbleCourse, "length">): number => laps * course.length - far;

/** Milo's place as things stand: behind everybody who is home, and everybody who has less left to roll than he has. */
function placeOf(state: MarbleState, course: Pick<MarbleCourse, "length">): number {
  const left = toRoll(state.milo.far, state.laps, course);
  return 1 + state.rivals.filter((rival) => rival.home !== null || toRoll(rival.far, rival.laps, course) < left).length;
}

/** Milo at the line: a new lap, or home. */
function lined(state: MarbleState, before: MarbleState, course: MarbleCourse, events: MarbleEvent[]): MarbleState {
  const laps = Math.floor(state.milo.far / course.length);
  if (laps < 1 || laps <= Math.floor(before.milo.far / course.length)) return state;
  if (laps >= state.laps || state.homes === state.rivals.length) {
    const placing = state.homes + 1;
    events.push({ type: "finish", placing, racers: state.rivals.length + 1 });
    return { ...state, phase: "finish", since: state.played, homes: placing, place: placing, milo: { ...state.milo, home: placing } };
  }
  events.push({ type: "lap", lap: laps + 1, last: laps + 1 === state.laps });
  return state;
}

/** The only way he has been, once he has been one and not yet the other. */
function onlyWay({ run, short }: MarbleState["took"]): RunWay | null {
  if (run !== null && short === null) return "run";
  return short !== null && run === null ? "short" : null;
}

/** Which of the two ways was quicker for him, once he has been both. */
function quickerWay({ run, short }: MarbleState["took"]): RunWay | "same" | null {
  if (run === null || short === null) return null;
  return Math.abs(run - short) < MARBLES.same ? "same" : run < short ? "run" : "short";
}

/** What Paco has asked of the fork ahead, for as long as it is to be thought of: until Milo is into one of its two ways. `tried` is the only way he has been, if he has been one. */
export function forkCall(state: MarbleState, course: Pick<MarbleCourse, "length" | "fork">): { tried: RunWay | null } | null {
  const past = round(course, state.milo.far) - course.fork.in;
  if (state.phase !== "race" || state.forkLap !== Math.floor(state.milo.far / course.length)) return null;
  return past < -MARBLES.forkAhead - 1 || past > MARBLES.forkPicked ? null : { tried: onlyWay(state.took) };
}

/**
 * The way Milo makes for at the fork. Up to it that is the one that Paco asks
 * for; straight on, by the short way, where Paco leaves it open; and once he
 * has been both ways the one that was quicker for him. Whoever steers him to
 * the other side there makes him go that way instead.
 */
function makesFor(state: MarbleState, input: KartInput, course: MarbleCourse): RunWay {
  const { milo } = state;
  const past = round(course, milo.far) - course.fork.in;
  if (past < -MARBLES.forkFrom || past > MARBLES.forkPicked) return onlyWay(state.took) === "short" || quickerWay(state.took) === "run" ? "run" : "short";
  const on = course.pose("short", milo.far);
  const left = wrapYaw(milo.ball.yaw - Math.atan2(on.dirX, on.dirZ));
  if (input.steer <= -MARBLES.forkSteer && left > MARBLES.forkAside) return "run";
  // The bend before the fork is one to the right: only past it is steering that way picking one.
  if (input.steer >= MARBLES.forkSteer && left < MARBLES.forkAside && past > 0) return "short";
  return state.going;
}

/** Whether the go pedal is lit: from when he is told to hold it until he gets on. */
export const marbleGlow = (state: MarbleState): boolean => state.phase === "race" && state.told > state.onAt;

/** Milo at the fork: told of it ahead of time, and through it told how it went. */
function forked(state: MarbleState, before: MarbleState, course: MarbleCourse, events: MarbleEvent[]): MarbleState {
  const { milo } = state;
  if (state.phase !== "race" || state.round === 1) return state;
  const lap = Math.floor(milo.far / course.length);
  const at = round(course, milo.far);
  const was = round(course, before.milo.far);
  let next = state;
  if (!state.compared && state.forkLap < lap && at > course.fork.in - MARBLES.forkAhead && at < course.fork.in - 8) {
    events.push({ type: "fork", tried: onlyWay(state.took) });
    next = { ...next, forkLap: lap };
  }
  if (was < course.fork.in && at >= course.fork.in && at < course.fork.in + 10) next = { ...next, entered: state.played, by: null };
  if (next.entered !== null && at > course.fork.in + 38 && at < course.fork.out - 38) next = { ...next, by: milo.way };
  if (next.entered !== null && next.by !== null && was < course.fork.out && at >= course.fork.out && at < course.fork.out + 10) {
    const took = { ...next.took, [next.by]: next.played - next.entered };
    const quicker = quickerWay(took);
    events.push({ type: "way", way: next.by, quicker });
    next = { ...next, took, compared: next.compared || quicker !== null, entered: null, by: null };
  }
  return next;
}

/** What to press, told to whoever has not got on for a while; and a word the first time he is really quick. A push from a friend is not getting on: Go has to be held for that. */
function told(state: MarbleState, input: KartInput, events: MarbleEvent[]): MarbleState {
  if (state.phase !== "race") return state;
  let next = state;
  if (input.throttle > 0 && state.milo.far > state.best + 1) next = { ...next, best: state.milo.far, onAt: state.played };
  else if (state.played - state.onAt >= MARBLES.stillAfter && state.played - state.told >= MARBLES.stillAgain) {
    events.push({ type: "still" });
    next = { ...next, told: state.played };
  }
  if (!state.whee && rollSpeed(state.milo.ball) >= MARBLES.quick) {
    events.push({ type: "quick" });
    next = { ...next, whee: true };
  }
  return next;
}

function placed(state: MarbleState, course: Pick<MarbleCourse, "length">, events: MarbleEvent[]): MarbleState {
  if (state.phase !== "race") return state;
  const left = toRoll(state.milo.far, state.laps, course);
  const place = placeOf(state, course);
  // A ball has to get a little way past another to take its place, so that two side by side do not swap to and fro.
  if (place === state.place || state.rivals.some((rival) => rival.home === null && Math.abs(toRoll(rival.far, rival.laps, course) - left) <= 1)) return state;
  events.push({ type: "place", place, was: state.place });
  return { ...state, place };
}
