/**
 * What the five games at the inventors' benches of Cogwheel City have in
 * common. They go turn by turn. In a turn the child tries things for as long
 * as they like, and then lets something run by itself: a robot, a train of
 * gears, a spark, a beam of light, the sorting machine. If it does what it
 * was meant to, the turn is done; if not, it was a try, and the same turn is
 * there again with everything as the child left it.
 *
 * Nothing hurries the child and nothing is lost. After a quiet spell they are
 * told what to do, never while somebody is talking, and told again after each
 * next one; from the first of these on, or after two tries, the very next
 * step is lit. A round is won the moment its last turn is done, and cheered
 * after that.
 */
export const BENCH = {
  /** Tries that did not come out, after which the next step is lit. */
  litAfter: 2,
  /** A quiet spell, in seconds, after which a child is told what to do. */
  quiet: 10,
  /** How long it is quiet after somebody has been talking before anything more is said, and the longest that is waited for. */
  hush: 1.5,
  longestHush: 9,
  /** The rest after a turn that is done, and after a try; and the cheer at the end of a round. */
  rest: 2,
  again: 1.4,
  cheer: 2.6,
} as const;

/** The longest step a game takes at once, so that a long pause is not played through. */
const MAX_GAP = 0.1;
/** Spreads the seeds of a round's turns apart. */
export const BENCH_SPREAD = 7919;

/** The child is trying things; something runs by itself; the rest after it; the cheer. */
export type BenchPhase = "play" | "run" | "rest" | "finish" | "done";

export interface BenchState {
  phase: BenchPhase;
  round: 1 | 2 | 3;
  seed: number;
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When this phase began, or the child last did something or was told something. */
  since: number;
  /** When somebody was last heard to talk. */
  heard: number;
  /** Whether the turn in front of the child has been told of, and whether any has. */
  asked: boolean;
  opened: boolean;
  /** Whether what last ran did what it was meant to. */
  good: boolean;
  /** Turns done, and the turns that win the round. */
  right: number;
  need: number;
  /** Tries at this turn that did not come out, and whether the next step is lit. */
  tries: number;
  lit: boolean;
}

export type BenchEvent = { type: "finish" } | { type: "done"; passed: true };

/** What is particular to one game: how it asks and reminds, what its turns are, and what runs by itself in them. */
export interface Bench<S extends BenchState, E> {
  /** The turn in front of the child is told of; `first` for the round's first. */
  ask(state: S, first: boolean): E;
  /** A child who has been quiet is told what to do; `lit` in the state says whether the next step was lit already. */
  remind(state: S): E;
  /** The turn after this one, and this one again after a try. */
  next(state: S): S;
  again(state: S): S;
  /** A moment of what runs by itself: it ends in `wellDone` or in `tried`. */
  run(state: S): { state: S; events: E[] };
}

/** A round there is none of is played as the nearest there is. */
export function newBench(round: number, seed: number, now: number, need: number): BenchState {
  return {
    phase: "play",
    round: Math.max(1, Math.min(3, Math.round(round))) as 1 | 2 | 3,
    seed,
    time: now,
    played: 0,
    since: 0,
    heard: -Infinity,
    asked: false,
    opened: false,
    good: false,
    right: 0,
    need,
    tries: 0,
    lit: false,
  };
}

/** The child has done something: the quiet spell begins again. */
export const stirred = <S extends BenchState>(state: S): S => ({ ...state, since: state.played });

/** What ran did what it was meant to: this turn is done. */
export const wellDone = <S extends BenchState>(state: S): S => ({ ...stirred(state), phase: "rest", good: true, right: state.right + 1 });

/** What ran did not: a try. After two of them the next step is lit. */
export function tried<S extends BenchState>(state: S): S {
  const tries = state.tries + 1;
  return { ...stirred(state), phase: "rest", good: false, tries, lit: state.lit || tries >= BENCH.litAfter };
}

/** The turn in front of the child is to be told of once more. */
export const askedAgain = <S extends BenchState>(state: S): S => ({ ...stirred(state), asked: false });

/** Moves a game on to `now`. `talking` is whether somebody is being heard to talk. */
export function tickBench<S extends BenchState, E>(state: S, now: number, bench: Bench<S, E>, talking = false): { state: S; events: (E | BenchEvent)[] } {
  const events: (E | BenchEvent)[] = [];
  const played = state.played + Math.min(Math.max(0, now - state.time), MAX_GAP);
  let s: S = { ...state, time: now, played, heard: talking ? played : state.heard };
  if (!s.asked && s.phase === "play") {
    events.push(bench.ask(s, !s.opened));
    s = { ...s, asked: true, opened: true };
  }
  if (s.phase === "run") {
    const ran = bench.run(s);
    events.push(...ran.events);
    s = ran.state;
  }
  if (s.phase === "rest" && s.good && s.right >= s.need) {
    events.push({ type: "finish" });
    s = { ...stirred(s), phase: "finish" };
  }
  const waited = s.played - s.since;
  if (s.phase === "play") {
    const hushed = s.played - s.heard >= BENCH.hush || waited >= BENCH.quiet + BENCH.longestHush;
    if (waited >= BENCH.quiet && hushed) {
      events.push(bench.remind(s));
      s = { ...stirred(s), lit: true };
    }
  } else if (s.phase === "rest" && waited >= (s.good ? BENCH.rest : BENCH.again)) {
    s = s.good ? { ...bench.next(s), asked: false, tries: 0, lit: false } : bench.again(s);
    s = { ...stirred(s), phase: "play", good: false };
    if (!s.asked) {
      events.push(bench.ask(s, false));
      s = { ...s, asked: true };
    }
  } else if (s.phase === "finish" && waited >= BENCH.cheer) {
    events.push({ type: "done", passed: true });
    s = { ...s, phase: "done" };
  }
  return { state: s, events };
}
