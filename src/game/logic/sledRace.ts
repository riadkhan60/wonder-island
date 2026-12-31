/**
 * The sled race of Breezy Peaks, with Yuki the snow leopard.
 *
 * Milo and three marmots sled down the run from the crest to the meadow. The
 * sleds slide by themselves: a child only steers, left or right. Before each
 * fork Yuki calls "Left!" or "Right!", and a sled that passes the fork on that
 * side gets a whoosh, a burst of speed that carries Milo past one more marmot.
 * So where Milo comes is simply how many calls a child followed.
 *
 * The first round is one run down the hill, the second two and the third
 * three, one straight after the other: over the line, back at the top and off
 * again, with new calls each time.
 *
 * There is no clock and nothing to lose. A sled that comes to a fork still in
 * the middle of the run slows down and waits for the child to choose, however
 * long that takes; the marmots, who pace themselves by Milo, wait too. Two
 * whooshes or more on the last run, or half of all there were, finish a round.
 * Fewer, and everyone races again, a single run with more help to see which
 * way is which, as often as a child likes.
 *
 * Milo rides the middle of the run and the marmots its outer lanes, so no two
 * sleds ever bump, and every sled keeps clear of the snowman, the rock and the
 * little pine that stand in the forks.
 */
import { createRng } from "@/game/core/rng";
import { CALL_SOON, againAfter } from "./waiting";

export type Side = "left" | "right";
export type MarmotId = "barley" | "bramble" | "clover";

/** The run a race goes down. Distances are along its middle; `across` is to the right of the way down. */
export interface RaceCourse {
  /** How long the run is, from the start gate to where it ends in the meadow. */
  length: number;
  /** How far along the run the finish line is. */
  finish: number;
  /** The forks, by how far along the run their middles are. */
  forks: readonly { at: number }[];
  /** How far the snowman, rock or pine in the middle of a fork reaches out. */
  markerRadius: number;
  /** Half the width of the run at a distance along it. */
  halfWidth(along: number): number;
}

/** How the sleds move, in metres and seconds. */
export const SLED = {
  /** The speed a sled slides at by itself. */
  cruise: 5.5,
  /** How quickly a sled gathers speed from a standstill. */
  accel: 3.5,
  /** The burst of extra speed a whoosh gives, which fades away over `boostTime`. */
  boost: 3,
  boostTime: 2.2,
  /** How quickly the burst comes on. */
  burst: 12,
  /** How fast a sled moves sideways while steered. */
  steer: 3.2,
  /** How fast a sled is eased out to its side of a fork when the child is not steering. */
  assist: 3,
  /** How gently a sled slows down to wait at a fork, and how firmly it stops after the finish line. */
  wait: 3.5,
  brake: 7,
  /** The race is done only once Milo has had this long over the line, so the finish can be cheered before the next question. */
  cheer: 2.4,
  /** Half a sled's width, and half its length. */
  halfWidth: 0.55,
  halfLength: 0.7,
  /** Milo's sled keeps this far inside the run's edges, leaving the outer lanes to the marmots. */
  innerMargin: 2.15,
  /** The marmots ride this far inside the run's edges. */
  outerMargin: 1,
  /** How far before a fork Yuki calls it, and from where a sled still in the middle slows down to wait. */
  callAhead: 12,
  decideAhead: 9,
  /** From here a sled is eased out to its side of the fork, and it keeps to that side until it is past. */
  guideAhead: 4.5,
  /** Within this of the middle of a fork, every sled keeps clear of what stands there. */
  markerZone: 2.5,
  /** How far off the middle of the run a sled must be to have chosen a side. */
  decided: 0.25,
  /** Where Yuki says the call again to a child heading the other way. */
  remindAhead: 5,
  /** Where the sleds stop, short of the end of the run. */
  stopBeforeEnd: 0.8,
} as const;

/** Yuki's words at the start: never a countdown in numbers. */
export const READY_WORDS = ["Ready…", "Steady…", "Go!"] as const;

/** Seconds after the race is set up at which Yuki says each of her words. */
const READY_AT = [0.5, 1.5, 2.5] as const;

/** Whooshes that finish a round: so many on its last run. */
export const PASS_WHOOSHES = 2;

/** How many runs down the hill each round is; how long the sleds glide on over the line before the next, and how soon after that it is "Go!" again. */
export const RUNS = { rounds: [1, 2, 3], glide: 1.7, off: 0.9 } as const;

/**
 * The three marmots, in the order Milo passes them: each rides its own outer
 * lane, left or right of the run, from a little ahead of Milo at the start.
 */
export const MARMOTS: readonly { id: MarmotId; name: string; lane: -1 | 1; start: number }[] = [
  { id: "barley", name: "Barley", lane: -1, start: 0.4 },
  { id: "bramble", name: "Bramble", lane: 1, start: 0.4 },
  { id: "clover", name: "Clover", lane: 1, start: 2.4 },
];

/** How far ahead of or behind Milo the nearest marmot rides, and how far apart they ride one behind another. */
const SLOT = { near: 2, gap: 1.8 } as const;

/** How quickly a marmot closes on its place beside Milo, per second. */
const FOLLOW = 2.5;

/** The fastest a marmot goes, catching up. */
const MARMOT_TOP = SLED.cruise + SLED.boost + 3;

/** How finely the run is looked along to keep Milo out of the marmots' lanes. */
const LOOK_STEP = 0.1;
const LOOK_REACH = SLED.halfLength * 2 + 0.1;

/** The longest step of the race in one go, in seconds; a longer pause is taken in steps. */
const MAX_STEP = 1 / 60;
const MAX_GAP = 0.1;

/** How much help a child gets to see which way is which: 2 the most, 0 the least. */
export type CueLevel = 0 | 1 | 2;

export interface Sled {
  along: number;
  across: number;
  speed: number;
}

export interface MarmotSled extends Sled {
  id: MarmotId;
}

/** `again` is over the line of a run that is not the last: the sleds glide on for a moment. */
export type RacePhase = "ready" | "race" | "again" | "finish" | "done";

export interface RaceState {
  phase: RacePhase;
  /** The round of the game this race is for, from 1, and which try at it, from 1. */
  round: number;
  tries: number;
  cue: CueLevel;
  /** How many runs down the hill this race is, which one it is on, from 1, and the whooshes of those before. */
  runs: number;
  run: number;
  before: number;
  /** What the calls are drawn from. */
  seed: number;
  /** Yuki's call for each fork of this run. */
  calls: readonly Side[];
  /** Game time at which the phase began, and of the last step. */
  since: number;
  time: number;
  milo: Sled;
  marmots: readonly MarmotSled[];
  /** The fork the sleds come to next, and how many forks Yuki has called. */
  next: number;
  called: number;
  /** The side Milo took at each fork passed. */
  taken: readonly Side[];
  whooshes: number;
  /** When the last whoosh was, for its burst of speed. */
  boostAt: number | null;
  /** The fork Milo's sled is waiting at, or -1. */
  waiting: number;
  /** The last fork Milo's sled waited at, and the last fork Yuki reminded him of as he came to it. */
  waited: number;
  remindedFork: number;
  /** When Yuki last said a call again, and how often to a sled that waits. */
  remindedAt: number;
  reminds: number;
  /** How many of Yuki's starting words she has said. */
  said: number;
  /** Milo's place at the finish, from 1, once he is past the line. */
  placing: number | null;
}

export type RaceEvent =
  | { type: "ready" }
  | { type: "steady" }
  | { type: "go" }
  /** Yuki calls the next fork. */
  | { type: "call"; fork: number; side: Side }
  /** Yuki says the call again: Milo is heading the other way, or waiting for the child to choose. */
  | { type: "remind"; fork: number; side: Side }
  /** Milo's sled has stopped at a fork, waiting for the child to steer. */
  | { type: "wait"; fork: number; side: Side }
  /** Milo passed a fork on the called side. */
  | { type: "whoosh"; fork: number; side: Side }
  /** Milo passed a fork on the other side. */
  | { type: "missed"; fork: number; called: Side; taken: Side }
  /** Milo sled past a marmot. */
  | { type: "overtake"; marmot: MarmotId }
  /** Milo is over the line, and there are so many runs to come. */
  | { type: "again"; left: number }
  /** Milo crossed the finish line of the last run. */
  | { type: "finish"; placing: number; whooshes: number }
  /** Every sled has come to a stop. */
  | { type: "done"; placing: number; whooshes: number; passed: boolean };

/** How much help to give: the most in the first round, less in each after, and more again on each try after a miss. */
export function cueLevel(round: number, tries: number): CueLevel {
  return Math.max(0, Math.min(2, 2 - (round - 1) + (tries - 1))) as CueLevel;
}

/** Yuki's calls for a race: left or right at each fork, never all the same way. */
export function raceCalls(seed: number, forks: number): Side[] {
  const rng = createRng(seed);
  const calls: Side[] = Array.from({ length: forks }, () => (rng() < 0.5 ? "left" : "right"));
  if (forks > 1 && calls.every((side) => side === calls[0])) {
    const flip = Math.floor(rng() * forks);
    calls[flip] = calls[flip] === "left" ? "right" : "left";
  }
  return calls;
}

/** Sets up a race at the start gate: Milo in the middle, the marmots in their lanes beside him. */
export function startRace(round: number, tries: number, seed: number, now: number, course: RaceCourse): RaceState {
  const { rounds } = RUNS;
  return {
    phase: "ready",
    round,
    tries,
    cue: cueLevel(round, tries),
    // Whoever has to have another go is not kept at it as long again.
    runs: tries > 1 ? 1 : rounds[Math.max(0, Math.min(rounds.length, round) - 1)],
    run: 1,
    before: 0,
    seed,
    calls: raceCalls(seed, course.forks.length),
    since: now,
    time: now,
    milo: { along: 0, across: 0, speed: 0 },
    marmots: MARMOTS.map((m) => ({ id: m.id, along: m.start, across: marmotAcross(m.lane, m.start, course), speed: 0 })),
    next: 0,
    called: 0,
    taken: [],
    whooshes: 0,
    boostAt: null,
    waiting: -1,
    waited: -1,
    remindedFork: -1,
    remindedAt: -Infinity,
    reminds: 0,
    said: 0,
    placing: null,
  };
}

/** Back at the top of the hill for the next run, with new calls, and only "Go!" to wait for. */
function nextRun(state: RaceState, now: number, course: RaceCourse): RaceState {
  const { round, tries, runs, run, before, whooshes, seed } = state;
  const top = startRace(round, tries, seed + 7919 * run, now, course);
  const last = READY_AT.length - 1;
  return { ...top, since: now - READY_AT[last] + RUNS.off, said: last, runs, run: run + 1, before: before + whooshes, seed };
}

/** Everyone races again, for the same round, with a little more help. */
export function rematch(state: RaceState, seed: number, now: number, course: RaceCourse): RaceState {
  return startRace(state.round, state.tries + 1, seed, now, course);
}

/** How a race went: Milo's place at the last line, his whooshes on all its runs, and whether they finish the round. */
export function raceResult(state: RaceState): { whooshes: number; placing: number; passed: boolean } {
  const whooshes = state.before + state.whooshes;
  return {
    whooshes,
    placing: MARMOTS.length + 1 - state.whooshes,
    passed: state.whooshes >= Math.min(PASS_WHOOSHES, state.calls.length) || (state.runs > 1 && whooshes * 2 >= state.runs * state.calls.length),
  };
}

/** Whether the way is shown to a child who has let the sled wait for a while, in whichever round: once the call has been said again twice. */
export const forkShown = (state: RaceState): boolean => state.waiting === state.next && state.reminds >= 2;

/** The side of the run a sled is on. */
export function sideOf(across: number): Side {
  return across < 0 ? "left" : "right";
}

const sign = (side: Side) => (side === "left" ? -1 : 1);

/** Where a marmot in a lane rides across the run at a distance along it. */
function marmotAcross(lane: -1 | 1, along: number, course: RaceCourse): number {
  return lane * (course.halfWidth(along) - SLED.outerMargin);
}

/** How far out Milo's sled may go: inside the marmots' lanes anywhere a marmot beside him could be. */
function miloReach(along: number, course: RaceCourse): number {
  let narrowest = Infinity;
  for (let d = -LOOK_REACH; d <= LOOK_REACH + 1e-9; d += LOOK_STEP) narrowest = Math.min(narrowest, course.halfWidth(along + d));
  return narrowest - SLED.innerMargin;
}

/** How far from the middle of the run a sled must keep near a fork: eased in before it, all the way out past what stands there. */
function keepOut(along: number, course: RaceCourse): number {
  const clear = course.markerRadius + SLED.halfWidth + 0.15;
  let limit = 0;
  for (const fork of course.forks) {
    const before = fork.at - along;
    if (before > SLED.guideAhead || before < -SLED.markerZone) continue;
    const ramp = Math.min(1, (SLED.guideAhead - before) / (SLED.guideAhead - SLED.markerZone));
    limit = Math.max(limit, clear * ramp);
  }
  return limit;
}

/** Where a marmot rides relative to Milo: ahead of him until he has passed it, then behind. */
function slot(index: number, whooshes: number): number {
  return index < whooshes ? -(SLOT.near + SLOT.gap * (whooshes - 1 - index)) : SLOT.near + SLOT.gap * (index - whooshes);
}

/** Where each sled stops past the finish line: side by side, the marmots in one lane one behind another. */
function stopAt(course: RaceCourse, index: number | null): number {
  const end = course.length - SLED.stopBeforeEnd;
  if (index === null) return end;
  const lane = MARMOTS[index].lane;
  const behind = MARMOTS.filter((m, j) => j > index && m.lane === lane).length;
  return end - SLOT.near * behind;
}

/** Moves the race on to `now`, with the child steering by `steer`: -1 left, 1 right, 0 not at all. */
export function tickRace(state: RaceState, now: number, steer: number, course: RaceCourse): { state: RaceState; events: RaceEvent[] } {
  const events: RaceEvent[] = [];
  let s = state;
  let left = Math.min(Math.max(0, now - state.time), MAX_GAP);
  const start = now - left;
  let t = start;
  while (left > 1e-9) {
    const dt = Math.min(MAX_STEP, left);
    left -= dt;
    t += dt;
    s = step(s, t, dt, Math.max(-1, Math.min(1, steer)), course, events);
    if (s.phase === "done") break;
  }
  return { state: { ...s, time: now }, events };
}

function step(state: RaceState, t: number, dt: number, steer: number, course: RaceCourse, events: RaceEvent[]): RaceState {
  if (state.phase === "done") return state;
  if (state.phase === "ready") {
    let said = state.said;
    while (said < READY_AT.length && t >= state.since + READY_AT[said]) {
      events.push({ type: (["ready", "steady", "go"] as const)[said] });
      said++;
    }
    if (said < READY_AT.length) return said === state.said ? state : { ...state, said };
    return { ...state, said, phase: "race", since: t };
  }

  if (state.phase === "again" && t - state.since >= RUNS.glide) return nextRun(state, t, course);

  const s: RaceState = { ...state, milo: { ...state.milo } };
  const milo = s.milo;
  const fork = course.forks[s.next];
  const call = s.calls[s.next];

  // Yuki calls the next fork.
  if (fork && s.called === s.next && milo.along >= fork.at - SLED.callAhead) {
    events.push({ type: "call", fork: s.next, side: call });
    s.called++;
  }

  // Speed: sliding by itself, a burst after a whoosh, slowing to wait at a fork, stopping past the finish.
  const undecided = Math.abs(milo.across) < SLED.decided;
  const waitAt = fork ? fork.at - SLED.guideAhead : Infinity;
  const holding = Boolean(fork) && s.phase === "race" && undecided && milo.along >= fork.at - SLED.decideAhead;
  const boost = s.boostAt === null ? 0 : SLED.boost * Math.max(0, 1 - (t - s.boostAt) / SLED.boostTime);
  let target = SLED.cruise + boost;
  if (holding) target = Math.min(target, Math.sqrt(2 * SLED.wait * Math.max(0, waitAt - milo.along)));
  const end = stopAt(course, null);
  if (s.phase !== "race") target = Math.min(target, Math.sqrt(2 * SLED.brake * Math.max(0, end - milo.along)));
  milo.speed = milo.speed < target ? Math.min(target, milo.speed + (boost > 0 ? SLED.burst : SLED.accel) * dt) : target;
  const was = milo.along;
  milo.along = Math.min(end, milo.along + milo.speed * dt);
  if (holding && milo.along >= waitAt - 1e-6) {
    milo.along = Math.max(was, Math.min(milo.along, waitAt));
    milo.speed = 0;
    if (s.waiting !== s.next) {
      s.waiting = s.next;
      if (s.waited !== s.next) {
        s.waited = s.next;
        s.remindedAt = t;
        s.reminds = 0;
        events.push({ type: "wait", fork: s.next, side: call });
      }
    }
  } else if (!holding) {
    s.waiting = -1;
  }
  if (s.phase !== "race" && end - milo.along < 1e-6) {
    milo.along = end;
    milo.speed = 0;
  }

  // Steering: free in the middle of the run, eased out to a side before a fork and kept there past it.
  const limit = keepOut(milo.along, course);
  const reach = Math.max(limit, miloReach(milo.along, course));
  const towards = Math.sign(milo.across) || Math.sign(steer) || (call ? sign(call) : 1);
  let sideways = steer * SLED.steer;
  if (steer === 0 && limit > 0 && Math.abs(milo.across) < limit + 0.5) sideways = towards * SLED.assist;
  let across = milo.across + sideways * dt;
  if (Math.abs(across) < limit) across = towards * limit;
  milo.across = Math.max(-reach, Math.min(reach, across));

  // Passing a fork.
  if (fork && was < fork.at && milo.along >= fork.at) {
    const taken = sideOf(milo.across);
    s.taken = [...s.taken, taken];
    if (taken === call) {
      s.whooshes++;
      s.boostAt = t;
      events.push({ type: "whoosh", fork: s.next, side: call });
    } else {
      events.push({ type: "missed", fork: s.next, called: call, taken });
    }
    s.next++;
    s.waiting = -1;
  } else if (fork && s.called > s.next) {
    // Saying the call again: once as Milo comes close heading the wrong way, and to a sled that waits soon, and then only now and then.
    const astray = undecided || sideOf(milo.across) !== call;
    if (s.remindedFork !== s.next && milo.along >= fork.at - SLED.remindAhead && astray && s.waiting !== s.next) {
      s.remindedFork = s.next;
      s.remindedAt = t;
      events.push({ type: "remind", fork: s.next, side: call });
    } else if (s.waiting === s.next && t - s.remindedAt >= (s.reminds === 0 ? CALL_SOON : againAfter(s.reminds))) {
      s.remindedAt = t;
      s.reminds++;
      events.push({ type: "remind", fork: s.next, side: call });
    }
  }

  // The finish line.
  if (s.phase === "race" && was < course.finish && milo.along >= course.finish) {
    s.since = t;
    if (s.run < s.runs) {
      s.phase = "again";
      events.push({ type: "again", left: s.runs - s.run });
    } else {
      s.phase = "finish";
      const { placing, whooshes } = raceResult(s);
      s.placing = placing;
      events.push({ type: "finish", placing, whooshes });
    }
  }

  // The marmots pace themselves by Milo: each keeps to its place ahead of him or behind,
  // and once he is over the line they all glide down to their places beside him.
  let settled = milo.speed === 0 && milo.along >= end - 1e-6;
  s.marmots = state.marmots.map((marmot, index) => {
    const goal = stopAt(course, index);
    const want = s.phase !== "race" ? goal : Math.min(goal, milo.along + slot(index, s.whooshes));
    let speed = Math.max(0, Math.min(MARMOT_TOP, milo.speed + FOLLOW * (want - marmot.along)));
    speed = Math.min(speed, Math.sqrt(2 * SLED.brake * Math.max(0, goal - marmot.along)));
    let along = Math.min(goal, marmot.along + speed * dt);
    if (s.phase !== "race" && settled && Math.abs(want - along) < 0.01) {
      along = want;
      speed = 0;
    }
    if (speed !== 0) settled = false;
    // Over the line the marmots only glide to their places beside Milo: no one passes anyone there.
    if (s.phase === "race" && marmot.along >= was && along < milo.along) events.push({ type: "overtake", marmot: marmot.id });
    return { id: marmot.id, along, across: marmotAcross(MARMOTS[index].lane, along, course), speed };
  });

  if (s.phase === "finish" && settled && t - s.since >= SLED.cheer) {
    s.phase = "done";
    s.since = t;
    const result = raceResult(s);
    events.push({ type: "done", placing: result.placing, whooshes: result.whooshes, passed: result.passed });
  }
  return s;
}
