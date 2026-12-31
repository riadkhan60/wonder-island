/**
 * Kart Skittles of Turbo Canyon, with Arlo the armadillo.
 *
 * Ten big soft skittles stand in a triangle at the far end of a lane, and
 * Milo drives his kart at them: whatever the kart touches tips over. Each
 * set gets two goes. After the first the kart is stopped and a number bond
 * is asked: so many fell, so how many are left? The second go is at the
 * ones still standing. Three sets, and the game is done.
 *
 * There is no clock and nothing to lose. A go that touches nothing is given
 * again, and after two of those the set is stood up in the middle of the
 * lane, where a kart that is not steered at all runs into it. An answer
 * other than the right one is marked and the same question stays; after
 * two, or a long while, the right answer lights up. And for a child who lets
 * the kart stand for a long while, Go does.
 */
import { createRng, shuffle } from "@/game/core/rng";
import { KART, halting, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import { bondSum, type Sum } from "./sums";
import { WAIT } from "./waiting";

/** Where the game is played: a straight lane, seen from where the kart starts. */
export interface SkittleCourse {
  world: KartWorld;
  /** Where the kart waits at the start of every go: in the middle of the near end of the lane, facing down it. */
  start: { x: number; z: number; yaw: number };
  /** How far down the lane from there the front skittle of a set stands. */
  run: number;
  /** How far apart skittles stand in a row, and from row to row. */
  gap: number;
  /** How far the lane reaches to either side of its middle line. */
  halfWidth: number;
}

/** A skittle: where it stands, the go of its frame it fell in (0 while it stands), and the way it fell. */
export interface Skittle {
  x: number;
  z: number;
  fell: 0 | 1 | 2;
  yaw: number;
}

/** What each round is played with, and what its question is about: how many are left, or how many fell. */
const ROUNDS = [
  { sets: 1, about: "left" },
  { sets: 1, about: "fell" },
  { sets: 2, about: "left" },
] as const;

/** How the game is played, in metres and seconds. */
export const SKITTLES = {
  /** Questions answered that finish a game: one to a frame. */
  need: 3,
  /** The rounds: ten skittles and how many are left, ten and how many fell, twenty and how many are left. */
  rounds: ROUNDS,
  /** Rows in a set: one skittle in front, then two, three and four. */
  rows: 4,
  /** Where there are two sets, how far in front of the back one the front one stands. */
  between: 5.5,
  /** The furthest to one side of the middle of the lane that a set stands: a kart that is never steered still catches its end skittle. */
  aside: 2.6,
  /** A skittle falls when the kart's bumper comes this near its middle. */
  touch: 0.3,
  /** The answers offered to a question. */
  choices: 3,
  /** A go is over this long after its first skittle falls, whatever the kart is doing. */
  window: 4,
  /** A kart has pulled up when it has moved slower than this for this long: longer than a kart is slow for when it only stops to back away. */
  slow: 1,
  settle: 0.6,
  /** After this many goes at a set that touch nothing, it is stood up again in the middle of the lane. */
  easeAfter: 2,
  /** The rest between one part of a frame and the next. */
  rest: 1.6,
  /** After this many other answers to a question, or this long with it, the right one lights up; and after standing this long before the skittles, Go does. */
  glowAfter: 2,
  glowTime: WAIT.help,
  /** The game is done only once there has been this long for a cheer. */
  cheer: 2.4,
} as const;

/**
 * A go while the kart is the child's; the roll while the kart is brought to
 * a stop after it; a question; a rest; and the finish.
 */
export type SkittlesPhase = "go" | "roll" | "ask" | "pause" | "finish" | "done";

export interface SkittlesState {
  phase: SkittlesPhase;
  round: number;
  seed: number;
  time: number;
  /** The game's own clock, which stands still whenever the game does. */
  played: number;
  /** When this part of the game began: the question was asked, or the rest or the finish started. */
  since: number;
  kart: Kart;
  /** The frame being played, from 1, and which of its two goes. */
  frame: number;
  go: 1 | 2;
  pins: readonly Skittle[];
  /** When the first skittle of this go fell. */
  hit: number | null;
  /** How long the kart has been moving slowly enough to have pulled up. */
  still: number;
  /** Goes at this frame's set that have touched nothing. */
  misses: number;
  /** The question being asked, which stays through the rest after it. */
  sum: Sum | null;
  /** The other answers given to it, and how many that is. */
  tried: readonly number[];
  slips: number;
  /** How many questions have been answered. */
  right: number;
  /** Whether the first set has been told of yet. */
  said: boolean;
}

export type SkittlesEvent =
  /** A set of skittles is stood up: for a new frame, or (`eased`) the same one again in the middle of the lane. */
  | { type: "set"; frame: number; pins: readonly Skittle[]; eased: boolean }
  /** The kart is back at the start of the lane for a go: the first or second of a frame, or the first again. */
  | { type: "back"; go: 1 | 2 }
  /** A skittle is knocked over, and falls the way `yaw` points. */
  | { type: "fall"; pin: number; yaw: number }
  /** A first go has touched nothing; `misses` is how many that makes at this set. */
  | { type: "miss"; misses: number }
  /** A first go is over: so many fell, and so many are left. */
  | { type: "count"; fell: number; left: number }
  /** A number bond is asked about them. */
  | { type: "ask"; sum: Sum; about: "left" | "fell" }
  /** The right answer is given; `right` is how many questions that makes. */
  | { type: "right"; answer: number; right: number; need: number }
  /** Another answer is given; `slips` is how many times that makes at this question. */
  | { type: "slip"; chosen: number; slips: number }
  /** The right answer has lit up, or the go pedal for a kart that has long been standing. */
  | { type: "glow" }
  /** A second go is over: so many more fell, and so many still stand. */
  | { type: "spare"; fell: number; left: number }
  /** Something happened to the kart, for the sound of it. */
  | { type: "kart"; event: KartEvent }
  /** The last frame is played. */
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The longest pause made up for, in seconds: the kart takes a long moment in short steps of its own. */
const MAX_GAP = 0.1;

/**
 * How far to the right of the middle of the lane a set stands in a frame.
 * Over the frames of a game each set is once near the middle, once a little
 * way to a side and once further, in an order and to sides that the dice
 * choose.
 */
function asideOf(seed: number, frame: number, set: number): number {
  const rng = createRng(seed + set * 104729 + 31);
  const share = SKITTLES.aside / SKITTLES.need;
  const bands = shuffle(rng, Array.from({ length: SKITTLES.need }, (_, band) => band));
  const asides = bands.map((band) => (band + rng()) * share * (rng() < 0.5 ? -1 : 1));
  return asides[frame - 1];
}

/**
 * The skittles of a frame, stood up: each set a triangle with its point
 * towards the kart, the nearest set first, row by row and from left to right
 * as the kart comes at them. `eased` stands every set in the middle of the
 * lane.
 */
function stoodUp(round: number, seed: number, frame: number, eased: boolean, course: SkittleCourse): Skittle[] {
  const { sets } = SKITTLES.rounds[round - 1];
  const sin = Math.sin(course.start.yaw);
  const cos = Math.cos(course.start.yaw);
  const pins: Skittle[] = [];
  for (let set = 0; set < sets; set++) {
    // The last set stands a full run from the start, and any before it nearer.
    const head = course.run - (sets - 1 - set) * SKITTLES.between;
    const aside = eased ? 0 : asideOf(seed, frame, set);
    for (let row = 0; row < SKITTLES.rows; row++) {
      for (let place = 0; place <= row; place++) {
        const ahead = head + row * course.gap;
        const across = aside + (place - row / 2) * course.gap;
        pins.push({ x: course.start.x + sin * ahead - cos * across, z: course.start.z + cos * ahead + sin * across, fell: 0, yaw: 0 });
      }
    }
  }
  return pins;
}

/** A game of Kart Skittles about to begin: the kart at the start of the lane, and the first set stood up. */
export function startSkittles(round: number, seed: number, now: number, course: SkittleCourse): SkittlesState {
  // A round there is none of is played like the nearest there is.
  const played = Math.max(1, Math.min(SKITTLES.rounds.length, round));
  return {
    phase: "go",
    round: played,
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: parkedKart(course.start, course.world),
    frame: 1,
    go: 1,
    pins: stoodUp(played, seed, 1, false, course),
    hit: null,
    still: 0,
    misses: 0,
    sum: null,
    tried: [],
    slips: 0,
    right: 0,
    said: false,
  };
}

/** How a game is going: how many questions are answered, and whether that finishes the round. */
export function skittlesResult(state: SkittlesState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: SKITTLES.need, passed: state.right >= SKITTLES.need };
}

/** Whether the question being asked has come to its help: the right answer lit up. */
function lit(state: SkittlesState): boolean {
  return state.slips >= SKITTLES.glowAfter || state.played - state.since >= SKITTLES.glowTime;
}

/** The pedal to light up: Go, once the kart has stood for a long while with the skittles still before it. Anywhere else a go is over long before that. */
export function skittlesGlow(state: SkittlesState): "go" | null {
  return state.still >= SKITTLES.glowTime ? "go" : null;
}

/** How an answer on offer looks: lit up as the right one, marked as one already tried, or plain. */
export function choiceLook(state: SkittlesState, number: number): "plain" | "glow" | "tried" {
  if (number === state.sum?.answer) return lit(state) ? "glow" : "plain";
  return state.tried.includes(number) ? "tried" : "plain";
}

/**
 * How a skittle looks: standing up, lying where it fell, or gone. What fell
 * in the first go is cleared away for the second; and where the question is
 * how many fell, it is swept away before the question is asked, so that the
 * answer cannot simply be counted.
 */
export function skittleLook(state: SkittlesState, pin: number): "up" | "down" | "gone" {
  const { fell } = state.pins[pin];
  if (fell === 0) return "up";
  if (fell === 2) return "down";
  if (state.go === 2) return "gone";
  const counted = state.phase !== "go" && state.phase !== "roll";
  return counted && SKITTLES.rounds[state.round - 1].about === "fell" ? "gone" : "down";
}

/** Where a kart is on the lane: how far down it from the start, and how far to the right of its middle line. */
function placed(course: SkittleCourse, kart: Kart): { ahead: number; across: number } {
  const dx = kart.x - course.start.x;
  const dz = kart.z - course.start.z;
  const sin = Math.sin(course.start.yaw);
  const cos = Math.cos(course.start.yaw);
  return { ahead: dx * sin + dz * cos, across: dz * sin - dx * cos };
}

/** Whether a kart is on the run-up: on the lane, not yet past the last row of skittles, and no further behind the start than the lane reaches to a side. */
function onRunUp(course: SkittleCourse, kart: Kart): boolean {
  const { ahead, across } = placed(course, kart);
  return Math.abs(across) <= course.halfWidth && ahead >= -course.halfWidth && ahead <= course.run + (SKITTLES.rows - 1) * course.gap;
}

/**
 * The skittles after the kart has gone from one place straight to another:
 * every one its bumper touched on the way has fallen, away from the kart as
 * the two first touched. The falls are told in the order they happened.
 */
function knocked(pins: readonly Skittle[], from: Kart, to: Kart, go: 1 | 2, events: SkittlesEvent[]): readonly Skittle[] {
  const reach = KART.radius + SKITTLES.touch;
  const wayX = to.x - from.x;
  const wayZ = to.z - from.z;
  const length = wayX * wayX + wayZ * wayZ;
  const falls: { pin: number; at: number; yaw: number }[] = [];
  pins.forEach((pin, index) => {
    if (pin.fell !== 0) return;
    const offX = from.x - pin.x;
    const offZ = from.z - pin.z;
    // How far along the way the kart comes within reach of it: not at all, if it is going away or passes clear, and not yet, if that is further than it went.
    const closing = -(offX * wayX + offZ * wayZ);
    const root = closing * closing - length * (offX * offX + offZ * offZ - reach * reach);
    if (closing <= 0 || root < 0) return;
    const at = (closing - Math.sqrt(root)) / length;
    if (at > 1) return;
    falls.push({ pin: index, at, yaw: Math.atan2(pin.x - from.x - wayX * at, pin.z - from.z - wayZ * at) });
  });
  if (falls.length === 0) return pins;
  falls.sort((a, b) => a.at - b.at);
  const after = pins.slice();
  for (const { pin, yaw } of falls) {
    after[pin] = { ...pins[pin], fell: go, yaw };
    events.push({ type: "fall", pin, yaw });
  }
  return after;
}

/** The child gives an answer to the question being asked: one of the numbers on offer that has not been tried yet. */
export function chooseSkittles(state: SkittlesState, number: number): { state: SkittlesState; events: SkittlesEvent[] } {
  const { sum } = state;
  if (state.phase !== "ask" || !sum || !sum.choices.includes(number) || state.tried.includes(number)) return { state, events: [] };
  if (number === sum.answer) {
    const right = state.right + 1;
    return { state: { ...state, phase: "pause", since: state.played, tried: [], slips: 0, right }, events: [{ type: "right", answer: number, right, need: SKITTLES.need }] };
  }
  const slips = state.slips + 1;
  const events: SkittlesEvent[] = [{ type: "slip", chosen: number, slips }];
  return { state: helped(state, { ...state, tried: [...state.tried, number], slips }, events), events };
}

/** Moves the game on to `now`, with the child's pedals and wheel as they are. */
export function tickSkittles(state: SkittlesState, now: number, input: KartInput, course: SkittleCourse): { state: SkittlesState; events: SkittlesEvent[] } {
  const events: SkittlesEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "set", frame: s.frame, pins: s.pins, eased: false });
    s = { ...s, said: true };
  }
  const dt = Math.min(now - state.time, MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: SkittlesState, dt: number, input: KartInput, course: SkittleCourse, events: SkittlesEvent[]): SkittlesState {
  if (state.phase === "done") return state;
  // The kart is the child's to drive while a go lasts. At every other time it is stopped for them, and stands.
  // Held up by the hay at the end of a go it has pulled up there. Only on the way to the skittles does its nose come round for a child who holds Go.
  const onItsWay = state.phase === "go" && state.hit === null && onRunUp(course, state.kart);
  const moved = stepKart(state.kart, state.phase === "go" ? input : halting(state.kart), dt, course.world, onItsWay);
  for (const event of moved.events) events.push({ type: "kart", event });
  const on: SkittlesState = { ...state, played: state.played + dt, kart: moved.kart };
  switch (state.phase) {
    case "go":
    case "roll":
      return bowled(state, on, dt, course, events);
    case "ask":
      return helped(state, on, events);
    case "pause":
      return on.played - state.since < SKITTLES.rest ? on : resumed(on, course, events);
    case "finish":
      if (on.played - state.since < SKITTLES.cheer) return on;
      events.push({ type: "done", passed: true });
      return { ...state, phase: "done" };
  }
}

/** A moment of a go, or of the roll to a stop after it: `before` is the game as it was, and `on` the same with the kart moved. */
function bowled(before: SkittlesState, on: SkittlesState, dt: number, course: SkittleCourse, events: SkittlesEvent[]): SkittlesState {
  const pins = knocked(before.pins, before.kart, on.kart, before.go, events);
  const hit = before.hit ?? (pins === before.pins ? null : on.played);
  const after: SkittlesState = { ...on, pins, hit };
  if (before.phase === "go") {
    // Pulled up is as good as standing, whatever the pedals are doing: a kart that the hay is holding has pulled up there.
    const pace = Math.hypot(on.kart.x - before.kart.x, on.kart.z - before.kart.z) / dt;
    const still = pace < SKITTLES.slow ? before.still + dt : 0;
    const pulledUp = still >= SKITTLES.settle;
    // With something knocked over, the go ends when the kart pulls up, or after a while anyway. With nothing, it ends only when the kart pulls up somewhere other than on its way to the skittles.
    const over = hit === null ? pulledUp && !onRunUp(course, on.kart) : pulledUp || on.played - hit >= SKITTLES.window;
    const waiting: SkittlesState = { ...after, phase: over ? "roll" : "go", still };
    if (!skittlesGlow(before) && skittlesGlow(waiting)) events.push({ type: "glow" });
    return waiting;
  }

  // The go is over, and whatever the kart still touches as it stops counts. Once it stands, the go is told of.
  if (on.kart.speed !== 0) return after;
  const fell = pins.filter((pin) => pin.fell === before.go).length;
  const left = pins.filter((pin) => pin.fell === 0).length;
  const rest: SkittlesState = { ...after, phase: "pause", since: on.played };
  if (before.go === 2) {
    events.push({ type: "spare", fell, left });
    return rest;
  }
  if (fell === 0) {
    const misses = before.misses + 1;
    events.push({ type: "miss", misses });
    return { ...rest, misses };
  }
  events.push({ type: "count", fell, left });
  const { about } = SKITTLES.rounds[before.round - 1];
  const sum = bondSum(pins.length, about === "left" ? fell : left, createRng(before.seed + before.frame * 7919), SKITTLES.choices);
  events.push({ type: "ask", sum, about });
  return { ...rest, phase: "ask", sum };
}

/** What comes after a rest: the same go again after a miss, the second go at the skittles left, the next frame, or the finish. */
function resumed(state: SkittlesState, course: SkittleCourse, events: SkittlesEvent[]): SkittlesState {
  let { frame, go, pins, misses } = state;
  if (go === 1 && state.hit === null) {
    // A miss: the same go again, and after enough of them at a set that stands the same for all of them, the set in the middle.
    if (misses === SKITTLES.easeAfter) {
      pins = stoodUp(state.round, state.seed, frame, true, course);
      events.push({ type: "set", frame, pins, eased: true });
    }
  } else if (go === 1 && pins.some((pin) => pin.fell === 0)) {
    go = 2;
  } else if (state.right >= SKITTLES.need) {
    events.push({ type: "finish" });
    return { ...state, phase: "finish", since: state.played };
  } else {
    frame++;
    go = 1;
    misses = 0;
    pins = stoodUp(state.round, state.seed, frame, false, course);
    events.push({ type: "set", frame, pins, eased: false });
  }
  events.push({ type: "back", go });
  return { ...state, phase: "go", kart: parkedKart(course.start, course.world), frame, go, pins, hit: null, misses, sum: null };
}

/** The game a moment on, with the help that has just come to the question told of. */
function helped(before: SkittlesState, after: SkittlesState, events: SkittlesEvent[]): SkittlesState {
  if (!lit(before) && lit(after)) events.push({ type: "glow" });
  return after;
}
