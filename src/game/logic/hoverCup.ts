/**
 * The Hover Cup of Cogwheel City, with Jett the lynx.
 *
 * Milo and his seven friends of the city race hover racers round it: two laps
 * in the first round, and three after that. Milo's racer is the child's to
 * drive, all the way: go, brake, the wheel, and Hop for the canal that runs
 * across the road. The strips on the road push whoever floats over them.
 *
 * Jett calls the canal well before it, and Hop pressed anywhere from there on
 * is kept until Milo is at its edge: a child who presses on the word, or long
 * before the water, is over just as one who presses at the last moment.
 *
 * The others are on rails: each is so far round the lap and so far to one side
 * of the road, and picks its own way past whoever is in front of it. They
 * keep off one another, they go round Milo wherever he stands, and they never
 * push him; when he runs into one of them it gives way softly. All of them
 * hop the canal but Pascal, who likes the water.
 *
 * There is no clock and nothing to lose, and any place finishes the round.
 * The others ease off when they are well ahead of Milo and pick up a little
 * when he is well ahead of them. Once the first friend is home the flag is
 * out: everybody finishes the lap they are on, so a child who goes slowly, or
 * stands still for as long as they like, has one lap to go at the most.
 */
import { createRng, randRange, shuffle } from "@/game/core/rng";
import type { TrackNearest } from "@/game/world/track";
import { closePace, closest, wantBehind } from "./closeBehind";
import { HOVER, hopsOver, restingHover, stepHover, type Hover, type HoverEvent, type HoverInput, type HoverWorld } from "./hover";
import { wrapYaw } from "./kart";

/** The friends in the race, Jett among them. Kora's little ones ride with her. */
export const HOVER_RACERS = ["jett", "kora", "ada", "gordon", "greta", "iris", "pascal"] as const;
export type HoverRacerId = (typeof HOVER_RACERS)[number];

/** The one who floats through the canal every time, and enjoys it. */
const SWIMMER: HoverRacerId = "pascal";

/** A place on the road: how far along it, from the start line, and how far to the right of its middle. */
export interface HoverSlot {
  along: number;
  side: number;
}

/** Which way a bend goes that Jett calls out: a zigzag is one bend after another, first one way and then the other. */
export type HoverWay = "left" | "right" | "zigzag";

type Spot = { x: number; z: number };

/** The ways back to the road, round whatever stands beside it. */
export interface HoverWays {
  /** Whether nothing stands between two places. */
  open(from: Spot, to: Spot): boolean;
  /** Where to head for from a place to come to the road wherever it is nearest that way round, and how far along it one comes out there. Null while no way is known. */
  toRoad(from: Spot): { head: Spot; along: number } | null;
  /** Where to head for to come to one place. Null while no way is known. */
  to(from: Spot, place: Spot): Spot | null;
  /** Looks a little further, for so many seconds of the game: for the ways to the road from everywhere, and then for the one to a place, if there is one to come back to. */
  look(from: Spot, place: Spot | null, seconds: number): void;
}

/** Where a cup is raced. */
export interface HoverCourse {
  /** What the racers float over, and what stands in Milo's way. */
  world: HoverWorld;
  /** How long a lap is, and how far the road reaches to either side of its middle. */
  lap: number;
  halfWidth: number;
  /** The nearest place on the middle of the road to a spot. */
  nearest(x: number, z: number): TrackNearest;
  /** The spot so far along the road and to the right of its middle, facing the way the race goes. */
  spot(along: number, side: number): { x: number; z: number; yaw: number };
  /** How sharply the road bends at a place, more than nothing to the right; and which side of its middle the quick way round runs. */
  bend(along: number): number;
  line(along: number): number;
  /** How high what a racer floats over on the road is at a place, and which boost strip is there, or -1: all that the friends, who never leave it, need to know of the ground. */
  height(along: number): number;
  strip(along: number, side: number): number;
  /** Where the racers line up, front first; and where the others wait once they are home, in the order they come. */
  grid: readonly HoverSlot[];
  /** Where the friends wait who are home, in the order they come, and where Milo is cheered, in front of them all. */
  home: readonly HoverSlot[];
  front: HoverSlot;
  /** The bends to call out on the first lap, in the order they come. */
  calls: readonly { along: number; way: HoverWay }[];
  /** The canal across the road: where its near bank falls away, and where the far bank is level again. */
  canal: { edge: number; far: number };
  ways: HoverWays;
}

/** How the cup is run, in metres and seconds. */
export const HOVER_CUP = {
  /** Laps in each round. */
  laps: [2, 3, 3],
  /** When Jett says each of his words at the start: never a countdown in numbers. */
  readyAt: [0.5, 1.5, 2.5],
  /** How many friends line up in front of Milo: all of them, so that he sees the whole field, and nobody stands before the camera behind him. */
  miloFrom: 7,
  /** The share of a racer's best that the quickest friend and the gentlest go at in the first round, and how much more in each round after. */
  quickest: 0.82,
  gentlest: 0.6,
  roundPace: 0.07,
  /** From race to race a friend's pace varies by up to this much either way, and through a race it comes and goes by up to this share of itself, over a spell between so long and so long. */
  wobble: 0.015,
  mood: 0.035,
  moodFrom: 13,
  moodTo: 21,
  /** How far to either side of the quick way round a friend keeps. */
  lane: 1.1,
  /** How much of its pace a friend gives up in the tightest bend. */
  bendEase: 0.12,
  /**
   * This far ahead of Milo the quickest friend begins to ease off, and each
   * gentler one so much nearer to him than the one before, or behind him: so
   * that there is somebody to catch however a child drives. So much further
   * on than that, a friend goes this much slower.
   */
  easeFrom: 12,
  easeStep: 8,
  easeOver: 60,
  ease: 0.5,
  /** This far behind where it would ease off, a friend picks up; so much further back, it goes this much quicker. */
  hurryFrom: 20,
  hurryOver: 50,
  hurry: 0.14,
  /** How near the edge of the road a friend goes, and how quickly it moves over. */
  verge: 0.9,
  sidle: 3.4,
  /** From standing still it floats over this quickly. */
  sidleFrom: 1.1,
  sidleEase: 11,
  /**
   * The room a friend leaves beside another, and beside Milo; and how far
   * behind one it stays that it cannot get past. Only one nearer than `nextTo`
   * is beside it: one it waits behind must not seem now behind and now beside,
   * or it would make for the one side and then the other, and never get by.
   */
  clear: 2.3,
  clearMilo: 2.6,
  behind: 2.9,
  nextTo: 2.5,
  /** How far ahead it looks for somebody in its way: so far, and so many seconds more for what it gains on them. */
  look: 5,
  lookFor: 1.8,
  /** How much slower for every metre it is nearer to one it cannot get past. */
  closeBy: 1.6,
  /** One this much higher than another flies over it. */
  over: 1.2,
  /** Two racers nearer to each other than this touch; gentler than this, nobody is told; and the same two make one nudge in this long. */
  touch: 2,
  nudgeQuiet: 0.6,
  nudgeEvery: 1.2,
  /** Milo's way counts within this of the edge of the road. Back on it further on than this, and than he could have driven in the time, he has cut across. */
  beside: 6,
  cut: 25,
  cutPace: 12,
  /** How far one gets in front of another to take its place, and how long before the next friend that Milo gets past is named. */
  swap: 0.6,
  nameEvery: 5,
  /** So long after the road ahead has been told of, a bend, the canal or a lap, nobody is named, nor is it told that the first is home: that matters more, and is to be heard and read to its end. */
  hushed: 4,
  /** Going against the road faster than this, for this long, is the wrong way. */
  wrongSpeed: 1.5,
  wrongFor: 1.5,
  /** Getting no further than this in this long, a child is told what to do; and told again after so long. */
  onward: 5,
  quiet: 10,
  remind: 9,
  /** This far beyond the edge of the road Milo is off it. */
  offRoad: 1.5,
  /** The canal is called so far before it: at full tilt, over the boost strips, that is time enough for all of the words and to press Hop after them. From there on a press is kept for it. */
  callAt: 75,
  /** So far from where he was told to hold Back, he is clear of what he was up against. */
  clearOf: 2.5,
  /** How hard a racer that is home slows for its place; how fast Milo's glides on to his at the most; and how far ahead of itself it looks for the middle of the road. */
  homeBrake: 5,
  homeSpeed: 11,
  homeLook: 4,
  /** How long Milo is cheered, at the least and, while he or a friend is still on the way in, at the most. */
  cheer: 2.6,
  cheerMost: 6.8,
  /**
   * Whoever is still out when Milo comes home comes in right after him, so that
   * they are all together at the end: at most so far behind him, each this much
   * further back than the one before, on the side of the road where it will
   * wait. That is behind the camera, where nobody sees them moved up.
   */
  after: 13,
  afterStep: 2.6,
  /** So far from the middle a friend keeps who comes in after him. */
  aside: 3.4,
} as const;

/** Jett's words at the start. */
export const HOVER_READY = ["Ready…", "Steady…", "Go!"] as const;

const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

export type HoverCupPhase = "ready" | "race" | "finish" | "done";

/** What a child who is not getting on is told to do: hold Go, hold Back for a moment, turn round, or come back to the road. */
export type HoverHint = "go" | "back" | "turn" | "road";

export interface HoverMilo {
  racer: Hover;
  /** How far he has raced, in metres from the start line: less than nothing on the grid. */
  far: number;
  /** The nearest place on the road to him. */
  near: TrackNearest;
  /** How long he has been too far from the road for his way to count. */
  away: number;
  /** Whether he is off the road, so that an arrow shows him back to it. */
  off: boolean;
  /** How many boost strips have pushed him along. */
  boosts: number;
}

export interface HoverRival {
  id: HoverRacerId;
  /** Where it comes in the order of pace this time, from 0 for the quickest. */
  rank: number;
  /** The racer as it is seen. */
  racer: Hover;
  far: number;
  /** How far to the right of the middle of the road it is, and how fast it moves over. */
  side: number;
  sidling: number;
  /** The share of a racer's best it goes at beside Milo, the lane it keeps, and how long its pace takes to come and go, and where in that it is at the start. */
  pace: number;
  lane: number;
  every: number;
  sway: number;
  /** Its place at the finish once it is home, and then where past the line it waits, and how far on that is as its race is counted. */
  home: number | null;
  waits: HoverSlot | null;
  stop: number;
  /** When Milo last touched it. */
  touched: number;
}

export interface HoverCupState {
  phase: HoverCupPhase;
  round: number;
  laps: number;
  time: number;
  /** How long the race has been run, pauses left out; and when Milo came home. */
  clock: number;
  since: number;
  /** How many of the starting words have been said. */
  words: number;
  milo: HoverMilo;
  rivals: readonly HoverRival[];
  /** Milo's place as the race stands, from 1, and once he is home, his place at the finish. */
  place: number;
  /** How many racers are home. */
  homes: number;
  /** Whether the first is home, so that everybody finishes at the line; and whether Milo has been told of it. */
  flag: boolean;
  flagTold: boolean;
  /** The lap Milo has been told he is on, from 1; nothing before the start line. */
  lap: number;
  /** When a friend he got past was last named, and when the road ahead was last told of. */
  named: number;
  spoke: number;
  /** How many bends have been called; the lap on which the canal was last called, and the one on which he last went through the water. */
  called: number;
  canalLap: number;
  wetLap: number;
  /** Whether a hop is taking him over the canal just now, and whether he hopped it the last time he came to it. */
  leaping: boolean;
  hopped: boolean;
  /** How far on he was when he was last seen to get on or was last told what to do, and when that was. Going back does not change it, or a child who only drives in circles would seem to get on with every one. */
  mark: number;
  quietSince: number;
  /** How long he has been going the wrong way, and what he was last told to do and has not done yet. */
  wrong: number;
  hint: HoverHint | null;
  /** Where he was when he was last told to hold Back. */
  stuck: { x: number; z: number };
}

export type HoverCupEvent =
  | { type: "ready" }
  | { type: "steady" }
  | { type: "go" }
  /** Milo begins a lap, counted from 1. */
  | { type: "lap"; lap: number; last: boolean }
  /** Milo's place changed; the friend he got past is named now and then. */
  | { type: "place"; place: number; was: number; passed: HoverRacerId | null }
  /** Milo ran into a friend, softly. */
  | { type: "nudge"; racer: HoverRacerId; x: number; z: number; speed: number }
  /** What his racer does. */
  | { type: "hover"; event: HoverEvent }
  /** A bend ahead, on the first lap; and the canal ahead, until he has hopped it. */
  | { type: "bend"; way: HoverWay }
  | { type: "canal" }
  /** He hopped the canal; or he went through it. */
  | { type: "over" }
  | { type: "wet" }
  /** He cut across the city: the lap he is on begins again at the line. */
  | { type: "skipped"; lap: number }
  | { type: "hint"; hint: HoverHint }
  | { type: "home"; racer: HoverRacerId; placing: number }
  /** He is told that the first friend is home, and that he is to finish the lap he is on. */
  | { type: "flag" }
  | { type: "finish"; placing: number; racers: number }
  | { type: "done"; placing: number; passed: true; boosts: number };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
/** Along the lap, from nothing up to a whole one. */
const round = (along: number, lap: number) => ((along % lap) + lap) % lap;
/** From one place on the lap to another, the shorter way: less than nothing if it is behind. */
const shorter = (gap: number, lap: number) => gap - lap * Math.round(gap / lap);

export function startHoverCup(played: number, seed: number, now: number, course: HoverCourse): HoverCupState {
  const which = Math.max(1, Math.min(3, Math.round(played)));
  const rng = createRng(seed);
  // Who is quick this time, and then the grid, the quicker towards the front but not quite in order.
  const order = shuffle(rng, HOVER_RACERS).map((id, rank) => ({ id, rank, at: rank + randRange(rng, -1.6, 1.6) }));
  const last = order.length - 1;
  const slots = course.grid.filter((_, i) => i !== HOVER_CUP.miloFrom);
  const rivals = [...order]
    .sort((a, b) => a.at - b.at)
    .map(({ id, rank }, i): HoverRival => {
      const slot = slots[i];
      const pace = HOVER_CUP.quickest - ((HOVER_CUP.quickest - HOVER_CUP.gentlest) * rank) / last + HOVER_CUP.roundPace * (which - 1);
      return {
        id,
        rank,
        racer: restingHover(course.spot(slot.along, slot.side), course.world),
        far: slot.along,
        side: slot.side,
        sidling: 0,
        pace: pace + randRange(rng, -HOVER_CUP.wobble, HOVER_CUP.wobble),
        lane: randRange(rng, -HOVER_CUP.lane, HOVER_CUP.lane),
        every: randRange(rng, HOVER_CUP.moodFrom, HOVER_CUP.moodTo),
        sway: randRange(rng, 0, Math.PI * 2),
        home: null,
        waits: null,
        stop: 0,
        touched: -Infinity,
      };
    });
  const own = course.grid[HOVER_CUP.miloFrom];
  const racer = restingHover(course.spot(own.along, own.side), course.world);
  return {
    phase: "ready",
    round: which,
    laps: HOVER_CUP.laps[which - 1],
    time: now,
    clock: 0,
    since: 0,
    words: 0,
    milo: { racer, far: own.along, near: course.nearest(racer.x, racer.z), away: 0, off: false, boosts: 0 },
    rivals,
    place: HOVER_CUP.miloFrom + 1,
    homes: 0,
    flag: false,
    flagTold: false,
    lap: 0,
    named: -Infinity,
    spoke: -Infinity,
    called: 0,
    canalLap: 0,
    wetLap: 0,
    leaping: false,
    hopped: false,
    mark: own.along,
    quietSince: 0,
    wrong: 0,
    hint: null,
    stuck: { x: racer.x, z: racer.z },
  };
}

/** The lap Milo is on, from 1: it never goes back. */
export const hoverLap = (state: HoverCupState): number => Math.max(1, state.lap);

/** How squarely Milo points along the road: 1 the way the race goes, -1 against it. */
function facing(racer: Hover, near: TrackNearest, course: HoverCourse): number {
  return Math.cos(wrapYaw(racer.yaw - course.spot(near.along, 0).yaw));
}

/** Well enough along the road for the road itself to show him the way. */
const ALONG = 0.3;

/** Whether he is going along the road the way the race goes, on it or no more than a little off its edge: then what is told of the road ahead is for him. */
function goingAlong(racer: Hover, near: TrackNearest, course: HoverCourse): boolean {
  return facing(racer, near, course) > ALONG && near.distance <= course.halfWidth + HOVER_CUP.offRoad;
}

/** Whether coming on to the road at a place along it would skip a piece of the lap, or bring him a long way back: then he is to come on where he left it. */
function skips({ far, away }: HoverCupState["milo"], along: number, course: HoverCourse): boolean {
  const on = shorter(along - far, course.lap);
  return on < -60 || on > HOVER_CUP.cut + HOVER_CUP.cutPace * away;
}

/** Where he is to come back on to the road: where it is nearest, a little further on; or where he left it. And where to head for now, to come there round whatever stands in between. */
function wayBack({ milo }: HoverCupState, course: HoverCourse): { to: Spot; head: Spot | null } {
  const { racer, near, far } = milo;
  const left = course.spot(far, 0);
  const to = skips(milo, near.along, course) ? left : course.spot(near.along + clamp(near.distance * 0.7, 3, 14), 0);
  if (course.ways.open(racer, to)) return { to, head: to };
  const on = to === left ? null : course.ways.toRoad(racer);
  if (on && !skips(milo, on.along, course)) return { to, head: on.head };
  return { to, head: course.ways.to(racer, left) };
}

/**
 * Looks a little further for the ways back to the road, from the moment the
 * racers line up: they are known all over the city by the time a child can be
 * lost in it, and no moment is held up by the looking.
 */
export function lookForWays({ phase, milo }: HoverCupState, course: HoverCourse, seconds: number): void {
  if (phase === "done") return;
  course.ways.look(milo.racer, phase === "race" && milo.off ? course.spot(milo.far, 0) : null, seconds);
}

/** Which way to head, for the arrow: back to the road, or round to go the way the race goes. Null while the road itself shows the way. */
export function hoverGuide(state: HoverCupState, course: HoverCourse): { yaw: number; distance: number } | null {
  if (state.phase !== "race") return null;
  const { racer, near, off } = state.milo;
  if (!off) return facing(racer, near, course) > ALONG ? null : { yaw: course.spot(near.along + 3, 0).yaw, distance: 0 };
  const { to, head } = wayBack(state, course);
  const { x, z } = head ?? to;
  return { yaw: Math.atan2(x - racer.x, z - racer.z), distance: Math.hypot(to.x - racer.x, to.z - racer.z) };
}

/** Which button to light: the one he has been told to hold; or Hop, on his way to the canal, until he has pressed it. */
export function hoverGlow(state: HoverCupState, course: HoverCourse): "hop" | "go" | "back" | null {
  if (state.phase !== "race") return null;
  if (state.hint !== null) return state.hint === "back" ? "back" : "go";
  const { racer, near } = state.milo;
  return !racer.waits && goingAlong(racer, near, course) && hopsOver(racer, course.world) ? "hop" : null;
}

export function tickHoverCup(state: HoverCupState, now: number, input: HoverInput, course: HoverCourse): { state: HoverCupState; events: HoverCupEvent[] } {
  const events: HoverCupEvent[] = [];
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  let s = state;
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    s = step(s, dt, input, course, events);
    left -= dt;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: HoverCupState, dt: number, input: HoverInput, course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  if (state.phase === "done") return state;
  const clock = state.clock + dt;
  if (state.phase === "ready") {
    let { words } = state;
    while (words < HOVER_CUP.readyAt.length && clock >= HOVER_CUP.readyAt[words]) {
      events.push({ type: (["ready", "steady", "go"] as const)[words] });
      words++;
    }
    return { ...state, clock, words, phase: words === HOVER_CUP.readyAt.length ? "race" : "ready", quietSince: clock };
  }

  const moved = stepHover(state.milo.racer, state.phase === "race" ? input : pullUp(state.milo, course), dt, course.world, state.phase === "race");
  for (const event of moved.events) events.push({ type: "hover", event });
  const drawn: HoverCupState = { ...state, clock, milo: { ...state.milo, racer: moved.hover } };
  const met = together({ ...drawn, rivals: driven(drawn, dt, course) }, course, events);
  const on = homeward(milosWay(met, dt, moved.events, course, events), state.rivals, course, events);
  if (on.phase === "finish") {
    const cheered = on.clock - on.since;
    if (cheered < HOVER_CUP.cheer || (stillComing(on, course) && cheered < HOVER_CUP.cheerMost)) return state.phase === "race" ? movedUp(on, course) : on;
    events.push({ type: "done", placing: on.place, passed: true, boosts: on.milo.boosts });
    return { ...on, phase: "done" };
  }
  return told(called(placed(on, events), moved.events, course, events), dt, input, course, events);
}

/** The places where friends wait that are still free, the furthest on first. */
const stillFree = (rivals: readonly HoverRival[], course: HoverCourse) => course.home.filter((place) => !rivals.some((rival) => rival.waits === place));

/** Milo has just come home: the friends who are still out are moved up behind him, in the order they are in. Not if he looks back and would see it. */
function movedUp(state: HoverCupState, course: HoverCourse): HoverCupState {
  const { racer, far } = state.milo;
  if (Math.cos(wrapYaw(racer.yaw - course.spot(far, 0).yaw)) < -0.3) return state;
  const out = state.rivals.filter((rival) => rival.home === null && rival.far < far).sort((a, b) => b.far - a.far);
  const free = stillFree(state.rivals, course);
  let last = far - HOVER_CUP.after + HOVER_CUP.afterStep;
  const moved = new Map<HoverRacerId, HoverRival>();
  out.forEach((rival, i) => {
    const to = last - HOVER_CUP.afterStep;
    last = Math.min(last, Math.max(rival.far, to));
    if (rival.far >= to) return;
    const { side } = free[i % free.length];
    const speed = HOVER.top;
    moved.set(rival.id, { ...rival, far: to, side, sidling: 0, racer: seated({ ...rival.racer, speed, boost: 0, airborne: false, lift: 0, y: course.height(to) }, to, side, 0, MAX_STEP, course) });
  });
  return { ...state, rivals: state.rivals.map((rival) => moved.get(rival.id) ?? rival) };
}

/** How far it is along the road to Milo's place at the front. */
const leftToFront = ({ near }: Pick<HoverMilo, "near">, course: HoverCourse) => shorter(course.front.along - near.along, course.lap);

/** Whether he, or a friend, is not in place yet. */
const stillComing = ({ milo, rivals }: HoverCupState, course: HoverCourse) =>
  Math.abs(milo.racer.speed) > 0.3 ||
  leftToFront(milo, course) > 0.6 ||
  rivals.some((rival) => rival.waits === null || rival.racer.speed > 0.5 || Math.abs(rival.side - rival.waits.side) > 0.3);

/** The wheel and the pedals for Milo's racer once he is home: it glides by itself to his place at the front, along the middle of the road, between his friends. */
function pullUp({ racer, near }: HoverMilo, course: HoverCourse): HoverInput {
  const left = leftToFront({ near }, course);
  // The slower he goes the straighter he makes for the middle, and so gets round a friend who waits at the side; but at the end he comes to look along the road.
  const look = left < 3 ? HOVER_CUP.homeLook : clamp((HOVER_CUP.homeLook * racer.speed) / 6, 0.6, HOVER_CUP.homeLook);
  const to = course.spot(near.along + look, course.front.side);
  const off = wrapYaw(Math.atan2(to.x - racer.x, to.z - racer.z) - racer.yaw);
  const steer = clamp(-off * 3, -1, 1);
  // Looking the other way he turns round first, all but on the spot.
  const wish = Math.abs(off) > 1.2 ? 2 : Math.min(HOVER_CUP.homeSpeed, Math.sqrt(2 * HOVER_CUP.homeBrake * Math.max(0, left)));
  const over = racer.speed - wish;
  if (left < 0.25) return { steer: Math.abs(off) > 0.1 ? steer : 0, throttle: 0, brake: racer.speed > 0 ? 1 : 0 };
  return { steer, throttle: over < -0.3 ? 0.7 : 0, brake: over > 0.3 && racer.speed > 0 ? clamp(over / 2, 0.2, 1) : 0 };
}

/** A racer as another sees it: where it is on the lap, how fast it goes along it, and how much room it is left. */
interface Seen {
  along: number;
  side: number;
  speed: number;
  y: number;
  clear: number;
}

/** Every friend's racer a moment on, each going by where everybody was. */
function driven(state: HoverCupState, dt: number, course: HoverCourse): HoverRival[] {
  const seen: (Seen | null)[] = state.rivals.map((rival) => ({ along: round(rival.far, course.lap), side: rival.side, speed: rival.racer.speed, y: rival.racer.y, clear: HOVER_CUP.clear }));
  const { racer, near } = state.milo;
  // Milo is in the way only on the road, or right beside it.
  if (near.distance < course.halfWidth + 1.5) {
    const { yaw } = course.spot(near.along, 0);
    const way = wrapYaw(racer.yaw - yaw);
    seen.push({ along: near.along, side: near.side, speed: Math.max(0, Math.cos(way) * racer.speed + Math.sin(way) * racer.drift), y: racer.y, clear: HOVER_CUP.clearMilo });
  }
  return state.rivals.map((rival, i) => raced(rival, i, seen, state, dt, course));
}

function raced(rival: HoverRival, self: number, seen: readonly (Seen | null)[], state: HoverCupState, dt: number, course: HoverCourse): HoverRival {
  const { racer } = rival;
  const along = round(rival.far, course.lap);
  const bend = course.bend(along);
  // Round the inside of a bend, a metre of its own way is more than a metre of the lap.
  const stretch = clamp(1 - bend * rival.side, 0.6, 1.5);
  // Once it is home it makes for its own place in the row, and stays there.
  const place = rival.waits === null ? null : rival.waits.side;
  const left = rival.stop - rival.far;
  if (place !== null && left <= 0.02 && Math.abs(place - rival.side) < 0.1) return racer.speed === 0 ? rival : { ...rival, sidling: 0, racer: { ...racer, speed: 0, steer: 0, boost: 0 } };

  let boost = Math.max(0, racer.boost - dt);
  const strip = racer.airborne ? -1 : course.strip(along, rival.side);
  if (strip >= 0 && strip !== racer.strip) boost = HOVER.boostTime;

  // How fast it would like to go, and which side of the road it would like to be on.
  let wish = paceOf(rival, state, course) * (1 - HOVER_CUP.bendEase * Math.min(1, Math.abs(bend) * 16)) * (boost > 0 ? HOVER.boost : 1);
  let want = course.line(along + racer.speed * 0.3) + rival.lane;
  // In the water of the canal.
  if (!racer.airborne && racer.y < course.height(0) - 1) wish = Math.min(wish, HOVER.top * 0.62);
  // Milo is home already, in the middle of the road: past him on the side it is on.
  if (state.phase === "finish") want = rival.side < 0 ? -HOVER_CUP.aside : HOVER_CUP.aside;
  if (place !== null) {
    wish = Math.min(wish, Math.sqrt(2 * HOVER_CUP.homeBrake * Math.max(0, left)) + 0.15);
    want = place;
  }
  const way = wayPast({ along, side: rival.side, speed: racer.speed, y: racer.y, clear: 0 }, want, place === null ? Infinity : left + 1, stretch, seen, self, course);
  wish = Math.min(wish, way.most);

  let { speed } = racer;
  if (!racer.airborne) speed = speed < wish ? Math.min(wish, speed + (boost > 0 ? HOVER.boostAccel : HOVER.accel) * dt) : Math.max(wish, speed - (way.most < speed ? HOVER.brake : HOVER.overspeed) * dt);
  const quickest = Math.min(HOVER_CUP.sidle, HOVER_CUP.sidleFrom + speed * 0.3);
  const sidling = rival.sidling + clamp(clamp((way.side - rival.side) * 2.4, -quickest, quickest) - rival.sidling, -HOVER_CUP.sidleEase * dt, HOVER_CUP.sidleEase * dt);
  const reach = course.halfWidth - HOVER_CUP.verge;
  const side = clamp(rival.side + sidling * dt, -reach, reach);

  // The bank of the canal: up and over, just as Milo's racer goes.
  let { airborne, lift } = racer;
  const toEdge = course.canal.edge - along;
  if (!airborne && rival.id !== SWIMMER && toEdge >= 0 && toEdge * stretch <= speed * dt) {
    airborne = true;
    lift = HOVER.hop;
    speed = Math.max(speed, HOVER.leap);
  }
  const far = rival.home !== null ? Math.min(rival.stop, rival.far + (speed * dt) / stretch) : rival.far + (speed * dt) / stretch;
  const steer = racer.steer + clamp(clamp(bend * 12 + sidling / 5, -1, 1) - racer.steer, -HOVER.steerEase * dt, HOVER.steerEase * dt);
  return { ...rival, far, side, sidling, racer: seated({ ...racer, speed, steer, boost, strip, airborne, lift }, far, side, sidling, dt, course) };
}

/** Its own pace, as it comes and goes, and as it waits for Milo or goes after him. */
function paceOf(rival: HoverRival, state: HoverCupState, course: HoverCourse): number {
  if (rival.home !== null || state.phase === "finish") return HOVER.top;
  const { easeFrom, easeStep, easeOver, ease, hurryFrom, hurryOver, hurry, mood } = HOVER_CUP;
  // How far on it is from where it begins to ease off.
  const on = rival.far - state.milo.far - easeFrom + easeStep * rival.rank;
  const band = on > 0 ? 1 - ease * Math.min(1, on / easeOver) : 1 + hurry * clamp((-on - hurryFrom) / hurryOver, 0, 1);
  const now = 1 + mood * Math.sin(rival.sway + (state.clock * Math.PI * 2) / rival.every);
  const pace = HOVER.top * Math.min(1, rival.pace * band * now);
  // In the first round one of those behind him keeps close.
  if (state.round > 1 || state.phase !== "race" || state.rivals[closest(state.milo.far, state.rivals.map((other) => other.far))] !== rival) return pace;
  return closePace(pace, state.milo.far - rival.far, wantBehind(state.clock, state.laps * course.lap - state.milo.far), state.milo.racer.speed, HOVER.top * HOVER.boost);
}

/** A friend's racer set down where it is on the road, or in the air over it. */
function seated(racer: Hover, far: number, side: number, sidling: number, dt: number, course: HoverCourse): Hover {
  const spot = course.spot(far, side);
  const floor = course.height(far);
  let { airborne, lift } = racer;
  let y: number;
  if (airborne) {
    y = racer.y + lift * dt - (HOVER.gravity * dt * dt) / 2;
    lift -= HOVER.gravity * dt;
    if (y <= floor) {
      airborne = false;
      lift = 0;
      y = floor;
    }
  } else {
    y = clamp(floor, racer.y - HOVER.sink * dt, racer.y + HOVER.rise * dt);
    lift = (y - racer.y) / dt + 0;
  }
  // Moving over to the right turns it to the right, which takes its yaw down.
  return { ...racer, x: spot.x, y, z: spot.z, yaw: wrapYaw(spot.yaw - Math.atan2(sidling, Math.max(4, racer.speed))), airborne, lift };
}

/**
 * Which side of the road to make for, and how fast it may go at the most, for
 * a racer that would like to be at `want`, with the others where they are:
 * past whoever is in front on the side that takes it least out of its way,
 * never into one beside it, and behind one it cannot get past. Nobody further
 * on than it is going, `until`, is in its way.
 */
function wayPast(me: Seen, want: number, until: number, stretch: number, seen: readonly (Seen | null)[], self: number, course: HoverCourse): { side: number; most: number } {
  const reach = course.halfWidth - HOVER_CUP.verge;
  let low = -reach;
  let high = reach;
  let most = Infinity;
  const taken: [number, number][] = [];
  seen.forEach((other, i) => {
    if (!other || i === self || Math.abs(other.y - me.y) > HOVER_CUP.over) return;
    const ahead = shorter(other.along - me.along, course.lap) * stretch;
    if (ahead > until || ahead < -HOVER_CUP.behind || ahead > HOVER_CUP.look + Math.max(0, me.speed - other.speed) * HOVER_CUP.lookFor) return;
    const off = other.side - me.side;
    if (ahead > 0 && Math.abs(off) < other.clear - 0.1) most = Math.min(most, Math.max(0, other.speed + (ahead - HOVER_CUP.behind) * HOVER_CUP.closeBy));
    if (ahead > HOVER_CUP.nextTo) taken.push([other.side - other.clear, other.side + other.clear]);
    else if (off > 0 || (off === 0 && self > i)) high = Math.min(high, other.side - other.clear);
    else low = Math.max(low, other.side + other.clear);
  });
  if (low > high) return { side: clamp((low + high) / 2, -reach, reach), most };
  const wanted = clamp(want, low, high);
  let best = NaN;
  let cost = Infinity;
  for (const side of [wanted, low, high, ...taken.flat()]) {
    if (side < low || side > high || taken.some(([from, to]) => side > from + 1e-6 && side < to - 1e-6)) continue;
    const out = Math.abs(side - want) + 0.6 * Math.abs(side - me.side);
    if (out < cost) {
      cost = out;
      best = side;
    }
  }
  return { side: Number.isNaN(best) ? clamp(me.side, low, high) : best, most };
}

/** Racers that have come too near to one another are moved apart: the friends make room, and Milo is slowed by no more than he ran in with. */
function together(state: HoverCupState, course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  const rivals = [...state.rivals];
  const reach = course.halfWidth - HOVER_CUP.verge;
  const move = (i: number, far: number, side: number) => {
    const rival = rivals[i];
    const at = { far: rival.far + far, side: clamp(rival.side + side, -reach, reach) };
    const spot = course.spot(at.far, at.side);
    rivals[i] = { ...rival, ...at, racer: { ...rival.racer, x: spot.x, z: spot.z } };
  };
  for (let i = 0; i < rivals.length; i++) {
    for (let k = i + 1; k < rivals.length; k++) {
      const [a, b] = [rivals[i].racer, rivals[k].racer];
      const short = HOVER_CUP.touch - Math.hypot(a.x - b.x, a.z - b.z);
      if (short <= 0 || Math.abs(a.y - b.y) > HOVER_CUP.over) continue;
      const ahead = shorter(rivals[k].far - rivals[i].far, course.lap);
      const off = rivals[k].side - rivals[i].side;
      if (Math.abs(off) > Math.abs(ahead) * 0.6) {
        move(i, 0, (-Math.sign(off) * short) / 2);
        move(k, 0, (Math.sign(off) * short) / 2);
      } else move(ahead > 0 ? i : k, -short, 0);
    }
  }

  let { racer } = state.milo;
  for (let i = 0; i < rivals.length; i++) {
    const other = rivals[i].racer;
    const dx = other.x - racer.x;
    const dz = other.z - racer.z;
    const apart = Math.hypot(dx, dz);
    if (apart >= HOVER_CUP.touch || Math.abs(other.y - racer.y) > HOVER_CUP.over) continue;
    const outX = apart > 1e-6 ? dx / apart : Math.sin(racer.yaw);
    const outZ = apart > 1e-6 ? dz / apart : Math.cos(racer.yaw);
    const [headX, headZ] = [Math.sin(racer.yaw), Math.cos(racer.yaw)];
    let velX = headX * racer.speed - headZ * racer.drift;
    let velZ = headZ * racer.speed + headX * racer.drift;
    const theirs = Math.sin(other.yaw) * other.speed * outX + Math.cos(other.yaw) * other.speed * outZ;
    const his = velX * outX + velZ * outZ;
    // Whoever came at the other gives the ground: Milo standing still is never moved. Once he is home it is only the friends who do, so that nobody waiting there holds him up.
    const home = state.phase === "finish";
    const share = his > 0 && !home ? his / (his + Math.max(0, -theirs)) : 0;
    const short = HOVER_CUP.touch - apart;
    const closing = his - theirs;
    if (his > 0 && closing > 0 && !home) {
      velX -= outX * Math.min(his, closing) * 1.05;
      velZ -= outZ * Math.min(his, closing) * 1.05;
      racer = { ...racer, speed: velX * headX + velZ * headZ, drift: -velX * headZ + velZ * headX };
    }
    racer = { ...racer, x: racer.x - outX * short * share * 0.5, z: racer.z - outZ * short * share * 0.5 };
    // The friend gives way along the road and to the side, as it was pushed, and is helped on a little.
    const { yaw } = course.spot(rivals[i].far, 0);
    const give = short * (1 - share * 0.5);
    move(i, (outX * Math.sin(yaw) + outZ * Math.cos(yaw)) * give, (outX * -Math.cos(yaw) + outZ * Math.sin(yaw)) * give);
    if (closing > 0 && his > 0 && rivals[i].waits === null) rivals[i] = { ...rivals[i], racer: { ...rivals[i].racer, speed: Math.min(HOVER.top, rivals[i].racer.speed + closing * 0.3) } };
    if (closing >= HOVER_CUP.nudgeQuiet && state.clock - rivals[i].touched > HOVER_CUP.nudgeEvery) events.push({ type: "nudge", racer: rivals[i].id, x: racer.x + outX, z: racer.z + outZ, speed: closing });
    rivals[i] = { ...rivals[i], touched: state.clock };
  }
  return { ...state, rivals, milo: racer === state.milo.racer ? state.milo : { ...state.milo, racer } };
}

/** How far on Milo has come: along the road and close by it, and no further for cutting across the city than he could have driven in the time. */
function milosWay(state: HoverCupState, dt: number, happened: readonly HoverEvent[], course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  const { milo } = state;
  const near = course.nearest(milo.racer.x, milo.racer.z);
  const off = near.distance > course.halfWidth + (milo.off ? 0 : HOVER_CUP.offRoad);
  const boosts = milo.boosts + happened.filter((event) => event.type === "boost").length;
  if (near.distance > course.halfWidth + HOVER_CUP.beside) return { ...state, milo: { ...milo, near, off, boosts, away: milo.away + dt } };
  const on = shorter(near.along - milo.far, course.lap);
  let far = milo.far + on;
  let { mark } = state;
  if (on > HOVER_CUP.cut + HOVER_CUP.cutPace * milo.away) {
    far -= course.lap;
    mark = far;
    if (state.phase === "race") events.push({ type: "skipped", lap: hoverLap(state) });
  }
  // Right round the wrong way is no further back than before the start.
  if (far < -course.lap) far += course.lap;
  const next: HoverCupState = { ...state, milo: { ...milo, near, off, boosts, far, away: 0 }, mark };
  if (state.phase !== "race") return next;
  const lap = Math.floor(far / course.lap) + 1;
  if (lap > Math.floor(milo.far / course.lap) + 1 && lap > 1 && (lap > state.laps || state.flag)) {
    const placing = state.homes + 1;
    events.push({ type: "finish", placing, racers: state.rivals.length + 1 });
    return { ...next, phase: "finish", since: state.clock, place: placing, homes: placing, hint: null };
  }
  if (lap <= state.lap) return next;
  events.push({ type: "lap", lap, last: lap === state.laps || state.flag });
  return { ...next, lap };
}

/** The friends who have come over the line for the last time: home, and on to where they wait. The first puts the flag out. */
function homeward(state: HoverCupState, before: readonly HoverRival[], course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  const line = (rival: HoverRival) => Math.floor(rival.far / course.lap);
  const over = state.rivals.filter((rival, i) => rival.home === null && line(rival) > line(before[i]) && line(rival) >= (state.flag ? 1 : state.laps));
  if (over.length === 0) return state;
  // When two come over it at once, the one further on was there first.
  over.sort((a, b) => b.far - a.far);
  over.forEach((rival, i) => events.push({ type: "home", racer: rival.id, placing: state.homes + i + 1 }));
  const rivals = [...state.rivals];
  over.forEach((rival, i) => {
    // The furthest on of the places still free, on the side of the road it is on if there is one: so that nobody has to change sides with another.
    const free = stillFree(rivals, course);
    const waits = free.find((place) => place.side < 0 === rival.side < 0) ?? free[0];
    rivals[rivals.indexOf(rival)] = { ...rival, home: state.homes + i + 1, waits, stop: line(rival) * course.lap + waits.along };
  });
  return { ...state, homes: state.homes + over.length, flag: true, rivals };
}

/** What is told of the road and of the race: it matters more than who has just been passed. */
const ROAD: ReadonlySet<HoverCupEvent["type"]> = new Set<HoverCupEvent["type"]>(["bend", "canal", "over", "wet", "lap", "skipped", "flag"]);
const ofTheRoad = (events: readonly HoverCupEvent[]) => events.some(({ type }) => ROAD.has(type));

/** Milo's place, as the race stands. Somebody has to get a little way in front to take it. */
function placed(state: HoverCupState, events: HoverCupEvent[]): HoverCupState {
  if (state.phase !== "race") return state;
  const { far } = state.milo;
  const front = state.rivals.filter((rival) => rival.home !== null || rival.far > far);
  const place = front.length + 1;
  if (place === state.place) return state;
  if (state.rivals.some((rival) => rival.home === null && Math.abs(rival.far - far) < HOVER_CUP.swap)) return state;
  // The last he got past is the one close behind him.
  const behind = place < state.place ? state.rivals.filter((rival) => rival.home === null && rival.far <= far).sort((a, b) => b.far - a.far)[0] : undefined;
  const hushed = ofTheRoad(events) || state.clock - state.spoke < HOVER_CUP.hushed;
  const passed = behind && !hushed && far - behind.far < 6 && state.clock - state.named >= HOVER_CUP.nameEvery ? behind.id : null;
  events.push({ type: "place", place, was: state.place, passed });
  return { ...state, place, named: passed ? state.clock : state.named };
}

/** What Jett calls out: a few bends on the first lap, and the canal until Milo has hopped it; what became of the hop; and that the first is home. */
function called(state: HoverCupState, happened: readonly HoverEvent[], course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  if (state.phase !== "race") return state;
  const { racer, near, far } = state.milo;
  const lap = Math.max(1, Math.floor(far / course.lap) + 1);
  const along = goingAlong(racer, near, course);
  let { called: calls, canalLap, wetLap, leaping, hopped } = state;

  while (calls < course.calls.length && far > course.calls[calls].along + 12) calls++;
  if (calls < course.calls.length && along && racer.speed > 2 && far >= course.calls[calls].along) {
    events.push({ type: "bend", way: course.calls[calls].way });
    calls++;
  }

  const toEdge = course.canal.edge - near.along;
  if (!hopped && canalLap < lap && along && !racer.airborne && !racer.waits && racer.speed > 1 && toEdge > 0 && toEdge <= HOVER_CUP.callAt) {
    canalLap = lap;
    events.push({ type: "canal" });
  }

  const splashed = happened.some((event) => event.type === "splash");
  // From the edge; or from just beyond it, if he is not in the water yet.
  const onTheBank = along && toEdge < 0 && near.along < course.canal.far && wetLap < lap;
  if (happened.some((event) => event.type === "hop" && (event.over || onTheBank))) leaping = true;
  if (splashed) {
    leaping = false;
    if (along && toEdge < 1 && near.along < course.canal.far && wetLap < lap) {
      wetLap = lap;
      hopped = false;
      events.push({ type: "wet" });
    }
  } else if (leaping && !racer.airborne) {
    leaping = false;
    // Whichever way he points as he comes down.
    if (near.along > course.canal.far - 3) {
      hopped = true;
      events.push({ type: "over" });
    }
  }
  // That can wait until he has heard to its end what was last said: the canal above all.
  const flagTold = state.flagTold || (state.flag && !ofTheRoad(events) && state.clock - state.spoke >= HOVER_CUP.hushed);
  if (flagTold && !state.flagTold) events.push({ type: "flag" });
  return { ...state, called: calls, canalLap, wetLap, leaping, hopped, flagTold, spoke: ofTheRoad(events) ? state.clock : state.spoke };
}

/** A child who is not getting on is told what to do: soon when it is the wrong way round, and otherwise after a quiet spell; and again after each next one. */
function told(state: HoverCupState, dt: number, input: HoverInput, course: HoverCourse, events: HoverCupEvent[]): HoverCupState {
  if (state.phase !== "race") return state;
  const { racer, near, far, off } = state.milo;
  const way = facing(racer, near, course);
  const against = near.distance <= course.halfWidth + HOVER_CUP.beside && way < -0.2 && racer.speed > HOVER_CUP.wrongSpeed;
  const wrong = against ? state.wrong + dt : 0;
  // He has got on; or he has backed away from what he was up against, and the quiet spell begins again.
  if (!against && far >= state.mark + HOVER_CUP.onward) return { ...state, wrong, mark: far, quietSince: state.clock, hint: null };
  if (state.hint === "back" && Math.hypot(racer.x - state.stuck.x, racer.z - state.stuck.z) >= HOVER_CUP.clearOf) return { ...state, wrong, quietSince: state.clock, hint: null };
  const quiet = state.clock - state.quietSince;
  const tell = (hint: HoverHint): HoverCupState => {
    events.push({ type: "hint", hint });
    return { ...state, wrong, mark: far, quietSince: state.clock, hint, stuck: { x: racer.x, z: racer.z } };
  };
  if (against) return wrong >= HOVER_CUP.wrongFor && (state.hint !== "turn" || quiet >= HOVER_CUP.remind) ? tell("turn") : { ...state, wrong };
  if (quiet < HOVER_CUP.quiet) return { ...state, wrong };
  // Up against something, with nothing but Go held down.
  if (input.throttle > 0.2 && input.brake < 0.2 && Math.abs(racer.speed) < HOVER_CUP.wrongSpeed) return tell("back");
  // On his way along the road he needs no telling: he has been back for something, or his circle takes him this way just now.
  if (!off && way >= ALONG && racer.speed > HOVER_CUP.wrongSpeed) return { ...state, wrong };
  return tell(off ? "road" : way < ALONG ? "turn" : "go");
}
