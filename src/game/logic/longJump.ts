/**
 * The Long Jump of Turbo Canyon, with Roxy the kangaroo.
 *
 * Ten start lines are painted behind a ramp, numbered back from it, and ten
 * landing pads lie in a row past it. Roxy asks for a pad; Milo backs his
 * kart to a line, and off it goes by itself: faster and faster to the ramp,
 * up it and through the air. The further back the line, the faster the kart
 * leaves the ramp and the further it flies, and the strip is set out so that
 * a run from line 7 comes down in the middle of pad 7. The pads count in
 * ones in the first round, in twos in the second and in tens in the third,
 * so the line to pick is how many twos, or tens, make the number asked for.
 *
 * The strip is seen from its south side, with the ramp to the right: the
 * wheel to the left backs the kart to the next line further from the ramp,
 * the wheel to the right brings it one nearer, and the go pedal starts the
 * run. Four pads landed on, and the game is done.
 *
 * There is no clock and nothing to lose. A landing short of the pad or past
 * it is said to be just that, and the kart is put back to try another line.
 * After one miss the pad to land on is shown; after two the right line
 * lights up; after three the kart is put on it.
 */
import { createRng, pick } from "@/game/core/rng";
import { KART, type Kart, type KartInput } from "./kart";
import { WAIT } from "./waiting";

/** A strip to jump on: it runs from west to east, so further along it is further east. */
export interface JumpCourse {
  /** The line the strip runs along, and how high its level ground is. */
  z: number;
  ground: number;
  /** Where the lip of the ramp is, and how long and high the ramp is: it rises evenly from the ground to its lip. */
  lip: number;
  rampLength: number;
  rampHeight: number;
  /** Where each start line is, from the nearest the ramp to the furthest back. */
  lines: readonly number[];
  /** Where the middle of each landing pad is, from the nearest the ramp to the furthest on. */
  pads: readonly number[];
}

/** How the game is played, in metres and seconds. */
export const JUMP = {
  /** Pads landed on that finish a game. */
  need: 4,
  /** What the pads count in, in each round. */
  by: [1, 2, 10],
  /** How far over the wheel has to be, and how far down the go pedal, to count as pressed. */
  press: 0.5,
  /** How fast the kart rolls from one start line to another. */
  glide: 6,
  /** With the wheel held over, the kart steps on to another line after this long, and then every so often. */
  repeatWait: 0.5,
  repeatEvery: 0.3,
  /** How long the kart rests on the pad it has come down on. */
  rest: 1.8,
  /** After this many misses at one pad the pad is shown; after this many the right line lights up; after this many the kart is put on it. */
  showAfter: 1,
  glowAfter: 2,
  leadAfter: 3,
  /** After this long on the lines with nothing pressed, the pad is shown and the right line lights up. */
  glowTime: WAIT.help,
  /** When a pad is asked for it is shown: the look goes there, rests on it and comes back to the kart, each for so long. */
  glance: { go: 1.2, rest: 1, back: 1.2 },
  /** The game is done once there has been this long for a cheer. */
  cheer: 2.4,
} as const;

export type JumpPhase = "aim" | "run" | "fly" | "landed" | "finish" | "done";

export interface JumpState {
  phase: JumpPhase;
  round: number;
  seed: number;
  /** When the game was last moved on. */
  time: number;
  /** How long the game has been played: this stands still whenever the game does. */
  played: number;
  /** When, by that, this part of the game began; all through the run and the flight, when the kart set off. */
  since: number;
  kart: Kart;
  /** The start line the kart is on, or on its way to: 0 is the nearest the ramp. */
  line: number;
  /** The pad to land on (0 is the nearest the ramp), and whether it has been asked for yet. */
  target: number;
  said: boolean;
  /** Every pad asked for so far: the one being asked for is the last. */
  asked: readonly number[];
  /** The lines tried for this pad that came down on another, and how many misses that has been. */
  tried: readonly number[];
  misses: number;
  /** How long nothing has been pressed on the lines, and whether that has lit the right one. */
  quiet: number;
  lit: boolean;
  /** How many pads have been landed on. */
  right: number;
  /** Which way the wheel was over a moment ago (-1 left, 1 right), and how long until the kart steps on a line if it stays there. */
  wheel: -1 | 0 | 1;
  wait: number;
  /** The go pedal: still down from before, let go, or pressed afresh, so that the run starts as soon as the kart is on its line. */
  pedal: "held" | "up" | "pressed";
}

export type JumpEvent =
  /** A pad is asked for: the first of the game, or the next after a landing on the last. `label` is the number on it, and `by` what the pads count in. */
  | { type: "ask"; pad: number; label: number; by: number; first: boolean }
  /** The kart is off to another start line. */
  | { type: "line"; line: number }
  /** The run has begun. */
  | { type: "go"; line: number }
  /** Off the lip of the ramp, this fast. */
  | { type: "takeoff"; line: number; speed: number }
  /** Down on a pad. */
  | { type: "land"; pad: number }
  /** It was the pad asked for; `right` is how many that makes. */
  | { type: "right"; pad: number; label: number; right: number; need: number }
  /** It was another pad, with `label` on it: short of the one asked for, or past it. */
  | { type: "miss"; pad: number; label: number; target: number; short: boolean; misses: number }
  /** The pad to land on is shown from now on. */
  | { type: "show" }
  /** The right start line has lit up. */
  | { type: "glow" }
  /** The kart is back on a start line; `led` if it was put on the right one. */
  | { type: "back"; line: number; led: boolean }
  /** The last pad is landed on. */
  | { type: "finish" }
  | { type: "done"; passed: true };

/** The longest pause made up for, in seconds: where the kart is on a jump follows from how long it has been, so a frame is taken in one step however long it is. */
const MAX_GAP = 0.1;
/** Waits are counted down to within this of nothing, so that one of thirty sixtieths of a second is not a step late for the rounding of the sum. */
const TICK = 1e-9;

/** The way a kart on the strip points: at the ramp. */
const EAST = Math.PI / 2;

/** The round that is played: one there is none of is played like the nearest there is. */
const roundPlayed = (round: number) => Math.max(1, Math.min(JUMP.by.length, round));

/** The number on a pad in a round. */
export function padLabel(round: number, pad: number): number {
  return (pad + 1) * JUMP.by[roundPlayed(round) - 1];
}

/** How fast a kart leaves the ramp after a run from a line: just fast enough to come down in the middle of the pad of the same number. */
export function takeoffSpeed(course: JumpCourse, line: number): number {
  const reach = course.pads[line] - course.lip;
  const rise = course.rampHeight / course.rampLength;
  return Math.sqrt((KART.gravity * reach * reach) / (2 * (reach * rise + course.rampHeight)));
}

/** How long the run from a line to the lip takes, picking up speed evenly all the way. */
export function runTime(course: JumpCourse, line: number): number {
  return (2 * (course.lip - course.lines[line])) / takeoffSpeed(course, line);
}

/** How long the kart is in the air after a run from a line. */
export function airTime(course: JumpCourse, line: number): number {
  return (course.pads[line] - course.lip) / takeoffSpeed(course, line);
}

/** A kart on the level ground of the strip, pointing at the ramp. */
function onGround(course: JumpCourse, x: number, speed = 0): Kart {
  return { x, y: course.ground, z: course.z, yaw: EAST, speed, steer: 0, lift: 0, airborne: false, leftX: x, leftZ: course.z, held: 0, touching: false };
}

/** The kart so long after it set off from a line: on its run, up the ramp or in the air. */
function underway(course: JumpCourse, line: number, after: number): Kart {
  const speed = takeoffSpeed(course, line);
  const run = runTime(course, line);
  const rise = course.rampHeight / course.rampLength;
  if (after < run) {
    // From a standstill on the line, so much faster for every second of the run.
    const pace = (speed * after) / run;
    const x = course.lines[line] + (pace * after) / 2;
    const up = Math.max(0, x - (course.lip - course.rampLength)) * rise;
    return { ...onGround(course, x, pace), y: course.ground + up, lift: up > 0 ? pace * rise : 0 };
  }
  // Off the lip: on at the same speed, rising as steeply as the ramp did, and pulled down all the while.
  const air = after - run;
  const lift = speed * rise;
  return {
    ...onGround(course, course.lip + speed * air, speed),
    y: course.ground + course.rampHeight + lift * air - (KART.gravity * air * air) / 2,
    lift: lift - KART.gravity * air,
    airborne: true,
    leftX: course.lip,
  };
}

/** A pad to land on next: one nobody has been asked for yet in this game, and never the pad of the line the kart is on. */
function posed(seed: number, asked: readonly number[], line: number, course: JumpCourse): number {
  const rng = createRng(seed + asked.length * 7919);
  const others = course.pads.map((_, pad) => pad).filter((pad) => pad !== line);
  const fresh = others.filter((pad) => !asked.includes(pad));
  // On a strip with fewer pads than a game needs, one already landed on is asked for again.
  return pick(rng, fresh.length > 0 ? fresh : others);
}

const asking = (state: Pick<JumpState, "round" | "target">, first: boolean): JumpEvent => ({
  type: "ask",
  pad: state.target,
  label: padLabel(state.round, state.target),
  by: JUMP.by[state.round - 1],
  first,
});

/** A game of the Long Jump about to begin: the kart on the first line, and the first pad ready to be asked for. */
export function startJump(round: number, seed: number, now: number, course: JumpCourse): JumpState {
  const target = posed(seed, [], 0, course);
  return {
    phase: "aim",
    round: roundPlayed(round),
    seed,
    time: now,
    played: 0,
    since: 0,
    kart: onGround(course, course.lines[0]),
    line: 0,
    target,
    said: false,
    asked: [target],
    tried: [],
    misses: 0,
    quiet: 0,
    lit: false,
    right: 0,
    wheel: 0,
    wait: 0,
    pedal: "held",
  };
}

/** How a game is going: how many pads have been landed on, and whether that finishes the round. */
export function jumpResult(state: JumpState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: JUMP.need, passed: state.right >= JUMP.need };
}

/** How a start line looks: lit up to show the way, marked as one already tried, or plain. */
export function lineLook(state: JumpState, line: number): "plain" | "glow" | "tried" {
  if (line === state.target) return state.lit || state.misses >= JUMP.glowAfter ? "glow" : "plain";
  return state.tried.includes(line) ? "tried" : "plain";
}

/**
 * How far the look has gone from the kart to the pad just asked for, from 0
 * to 1. It goes along the strip and back while the words are said, so that
 * the child sees where the pad is before picking a line; the first press of
 * anything calls it back.
 */
export function padGlance(state: JumpState): number {
  const { go, rest, back } = JUMP.glance;
  const after = state.played - state.since;
  // `quiet` is as long as the wait itself only while nothing has been pressed.
  if (state.phase !== "aim" || state.misses > 0 || !state.said || state.quiet < after - TICK || after >= go + rest + back) return 0;
  const share = Math.max(0, Math.min(1, after / go, (go + rest + back - after) / back));
  return share * share * (3 - 2 * share);
}

/** How a pad looks: shown as the one to land on, or plain. */
export function padLook(state: JumpState, pad: number): "plain" | "target" {
  return pad === state.target && (state.lit || state.misses >= JUMP.showAfter || padGlance(state) > 0) ? "target" : "plain";
}

/** Moves the game on to `now`, with the child's wheel and pedals as they are. */
export function tickJump(state: JumpState, now: number, input: KartInput, course: JumpCourse): { state: JumpState; events: JumpEvent[] } {
  const events: JumpEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push(asking(s, true));
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: JumpState, dt: number, input: KartInput, course: JumpCourse, events: JumpEvent[]): JumpState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  const after = played - state.since;
  if (state.phase === "aim") return aimed({ ...state, played }, dt, input, course, events);
  // Away from the start lines the go pedal starts nothing. All that is kept is whether it is down, so that a press counts only if it is made once the kart is back.
  const moved: JumpState = { ...state, played, pedal: input.throttle >= JUMP.press ? "held" : "up" };

  if (state.phase === "run" || state.phase === "fly") {
    // The whole of the jump follows from the line and from how long ago the kart set off.
    const run = runTime(course, state.line);
    const down = run + airTime(course, state.line);
    if (after >= down) return landed({ ...moved, since: played, kart: onGround(course, course.pads[state.line]) }, events);
    if (state.phase === "run" && after >= run) events.push({ type: "takeoff", line: state.line, speed: takeoffSpeed(course, state.line) });
    return { ...moved, phase: after < run ? "run" : "fly", kart: underway(course, state.line, after) };
  }

  if (state.phase === "landed") {
    if (after < JUMP.rest) return moved;
    // Back to a start line: the one it used, or the right one for a child who has missed the pad often.
    const led = state.misses >= JUMP.leadAfter;
    const line = led ? state.target : state.line;
    events.push({ type: "back", line, led });
    const back: JumpState = { ...moved, phase: "aim", since: played, line, kart: onGround(course, course.lines[line]), wheel: 0, quiet: 0 };
    if (state.line !== state.target) return back;
    // It was the pad asked for: another is asked for.
    const target = posed(state.seed, state.asked, line, course);
    const next: JumpState = { ...back, target, lit: false, asked: [...state.asked, target] };
    events.push(asking(next, false));
    return next;
  }

  if (after < JUMP.cheer) return moved;
  events.push({ type: "done", passed: true });
  return { ...moved, phase: "done", since: played };
}

/** A moment of picking a line: the wheel steps the kart from line to line, and a press of go starts the run once it stands on one. */
function aimed(state: JumpState, dt: number, input: KartInput, course: JumpCourse, events: JumpEvent[]): JumpState {
  const wheel = input.steer <= -JUMP.press ? -1 : input.steer >= JUMP.press ? 1 : 0;
  let { line, wait, pedal, quiet, lit } = state;
  quiet = wheel !== 0 || input.throttle >= JUMP.press ? 0 : quiet + dt;
  if (!lit && quiet >= JUMP.glowTime) {
    lit = true;
    if (state.misses < JUMP.glowAfter) events.push({ type: "glow" });
  }
  // A press steps one line at once; held over, the wheel steps on after a wait, and then at a steady tick.
  let stepped = false;
  if (wheel !== 0 && wheel !== state.wheel) {
    stepped = true;
    wait = JUMP.repeatWait;
  } else if (wheel !== 0) {
    wait -= dt;
    if (wait <= TICK) {
      stepped = true;
      wait += JUMP.repeatEvery;
    }
  }
  if (stepped) {
    // Left is further back, to a line with a greater number; there is nothing past the last line or the first.
    const to = Math.max(0, Math.min(course.lines.length - 1, line - wheel));
    if (to !== line) {
      line = to;
      events.push({ type: "line", line });
    }
  }

  const down = input.throttle >= JUMP.press;
  if (!down && pedal === "held") pedal = "up";
  else if (down && pedal === "up") pedal = "pressed";

  // The kart rolls to its line, and stops on it.
  const to = course.lines[line];
  const gap = to - state.kart.x;
  const roll = JUMP.glide * dt;
  const x = Math.abs(gap) <= roll ? to : state.kart.x + Math.sign(gap) * roll;
  const kart = onGround(course, x, x === to ? 0 : Math.sign(gap) * JUMP.glide);

  if (pedal === "pressed" && x === to) {
    events.push({ type: "go", line });
    return { ...state, phase: "run", since: state.played, kart, line, wheel, wait, pedal, quiet, lit };
  }
  return { ...state, kart, line, wheel, wait, pedal, quiet, lit };
}

/** The kart has come down on the pad of its line: the one asked for, or another. */
function landed(state: JumpState, events: JumpEvent[]): JumpState {
  const pad = state.line;
  events.push({ type: "land", pad });
  if (pad !== state.target) {
    const misses = state.misses + 1;
    events.push({ type: "miss", pad, label: padLabel(state.round, pad), target: state.target, short: pad < state.target, misses });
    if (misses === JUMP.showAfter) events.push({ type: "show" });
    if (misses === JUMP.glowAfter) events.push({ type: "glow" });
    return { ...state, phase: "landed", misses, tried: state.tried.includes(pad) ? state.tried : [...state.tried, pad] };
  }
  const right = state.right + 1;
  events.push({ type: "right", pad, label: padLabel(state.round, pad), right, need: JUMP.need });
  if (right < JUMP.need) return { ...state, phase: "landed", right, tried: [], misses: 0 };
  events.push({ type: "finish" });
  return { ...state, phase: "finish", right, tried: [], misses: 0 };
}
