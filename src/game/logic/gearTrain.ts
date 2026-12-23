/**
 * The Gear Train, at the board on Gordon's Gear Works in Cogwheel City. A
 * handle turns the first gear, and gears pass the turning on from one to the
 * next, if they reach each other.
 *
 * In the first round there are empty pegs between the handle and the thing to
 * be set going, one, then two, then three, and the child finds the gear that
 * fits each. In the second the train is complete and the question is which way
 * its last gear will turn: neighbours always turn opposite ways. In the third
 * the last gear rings a bell each time it has gone round, and the child finds
 * the one that rings it as often as is asked for: with half the teeth it goes
 * round twice for once of the handle, with twice the teeth every other time,
 * and a gear between the two changes nothing.
 *
 * Gears go on and come off while everything stands still, and nothing turns
 * before the child turns the handle. A train that does not run yet is a
 * prototype: it turns as far as it reaches, and everything is left as it is.
 */
import { createRng, pick, randRange, shuffle, type Rng } from "@/game/core/rng";
import { GEAR_TOOTH, drivenAngle, gearGap, gearRadius, type GearAt } from "./gears";
import { BENCH, BENCH_SPREAD, newBench, stirred, tickBench, tried, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

export const GEARS = {
  /** The board, from the middle of its lower edge: x to the right and y up. */
  board: { width: 8.4, height: 4.4 },
  /** The radius of a gear for each of its teeth. */
  per: 0.05,
  turns: 3,
  /** Gears in a train of the second round, from and to, in each of its turns. */
  lengths: [[2, 3], [4, 5], [5, 6]],
  /** The teeth that go by in a second once everything turns, and the time it takes to get going and to stop. */
  pace: 6.4,
  ramp: 0.5,
  /** The teeth that go by where nothing is counted. */
  run: 24,
  /** The time from one arrow of the second round to the next, once the handle is turned. */
  arrow: 0.45,
  /** The moment to look at it all before anything is said of it. */
  look: 1,
  /** How long it is quiet before a bell that is to be counted begins. */
  hush: 0.4,
} as const;

/** The sizes there are to choose from in each round, by their teeth. */
export const GEAR_TEETH: Readonly<Record<1 | 2 | 3, readonly number[]>> = { 1: [8, 12, 16], 2: [8, 12, 16], 3: [8, 16, 32] };

/** Which way something turns, as the child sees it: 1 the way a clock goes, -1 the other. */
export type GearWay = 1 | -1;
/** What the first round's trains set going. */
export type GearPrize = "windmill" | "cuckoo" | "roundabout";
const PRIZES: readonly GearPrize[] = ["windmill", "cuckoo", "roundabout"];

/** How a bell is to ring: so many times in so many turns of the handle. */
export interface BellWish {
  rings: number;
  turns: number;
}

export interface GearBoard {
  /** The pegs, from the handle's to the last. In the third round the last one stands on a rail, and slides up to what is before it. */
  pegs: readonly { x: number; y: number }[];
  /** The teeth of the gears that are there already, and 0 where the child is to put one. */
  teeth: readonly number[];
  /** The teeth of the gears that belong there. */
  right: readonly number[];
  /** The pegs that are the child's to fill. */
  open: readonly number[];
  /** Which way the handle is turned. */
  way: GearWay;
  prize: GearPrize | null;
  wish: BellWish | null;
}

/** The very next thing to do for a train that runs. */
export type GearsHint = { kind: "gear"; peg: number; teeth: number } | { kind: "way"; way: GearWay } | { kind: "go" };

export interface GearState extends BenchState {
  turn: number;
  board: GearBoard;
  /** The teeth of the gear on each peg, 0 for an empty one. */
  gears: readonly number[];
  /** The peg that is picked out. */
  pick: number;
  /** Which way the child says that the last one will turn, 0 before they have. */
  guess: GearWay | 0;
  /** The teeth that have gone by at the handle, and those that had when it was last turned. */
  gone: number;
  from: number;
  /** When the handle was last turned. */
  sent: number;
  /** The handle's turns and the bell's rings in this run. */
  rounds: number;
  rings: number;
}

export type GearPress = "left" | "right" | "up" | "down" | "go";

/** How a gear that has just been put on sits: touching a neighbour, loose, or too big to go on its peg. */
export type GearSeat = "touching" | "loose" | "big";

export type GearEvent =
  | { type: "ask"; round: 1 | 2 | 3; turn: number; first: boolean; pegs: number; length: number; prize: GearPrize | null; wish: BellWish | null }
  /** A child who has been quiet: `plain` the first time, which tells what the game is about. */
  | { type: "remind"; plain: boolean; hint: GearsHint }
  | { type: "pick"; peg: number }
  | { type: "put"; peg: number; teeth: number; sits: GearSeat }
  | { type: "take"; peg: number }
  | { type: "say"; way: GearWay }
  | { type: "nudge"; why: "biggest" | "empty" | "gear" | "way" }
  /** An arrow pressed where it does nothing: beyond the last peg to fill, or up and down where a way is to be said. */
  | { type: "end" }
  /** The handle is turned. */
  | { type: "turn"; way: GearWay }
  /** In the third round: the handle has gone round once more; the bell has rung once more. */
  | { type: "round"; turns: number }
  | { type: "ring"; rings: number }
  | { type: "right"; right: number; need: number }
  /** The train stopped at a peg: nothing on it, too small a gear, or too big a one. */
  | { type: "other"; why: "empty" | "small" | "big"; peg: number }
  /** The last one turned the other way. */
  | { type: "other"; why: "way"; way: GearWay; length: number }
  /** The bell rang so often in so many turns, and not as it was to. */
  | { type: "other"; why: "bell"; rings: number; turns: number; wish: BellWish }
  | BenchEvent;

type Played = { state: GearState; events: GearEvent[] };

const NEAR = 1e-6;

// ---------------------------------------------------------------------------
// The boards
// ---------------------------------------------------------------------------

const BIGGEST = Math.max(...GEAR_TEETH[1]);
/** The room between two gears that do not touch: a tooth of each, and a little more, so that nobody takes them for two that turn each other. */
const APART = 2 * GEAR_TOOTH.tip * GEARS.per + 0.1;

/** Pegs for a train of these gears, up and down across the board, or null if this one does not fit. */
function laidOut(rng: Rng, teeth: readonly number[], open: readonly number[]): { x: number; y: number }[] | null {
  const pegs = [{ x: 0, y: 0 }];
  let up = rng() < 0.5 ? 1 : -1;
  for (let i = 1; i < teeth.length; i++) {
    const tilt = up * randRange(rng, 0.2, 1);
    const apart = gearRadius(teeth[i - 1] + teeth[i], GEARS.per);
    pegs.push({ x: pegs[i - 1].x + Math.cos(tilt) * apart, y: pegs[i - 1].y + Math.sin(tilt) * apart });
    up = -up;
  }
  // There must be room for the biggest gear on every peg that is to be filled.
  const most = teeth.map((n, i) => gearRadius(open.includes(i) ? BIGGEST : n, GEARS.per));
  const [left, right] = [Math.min(...pegs.map((p, i) => p.x - most[i])), Math.max(...pegs.map((p, i) => p.x + most[i]))];
  const [low, high] = [Math.min(...pegs.map((p, i) => p.y - most[i])), Math.max(...pegs.map((p, i) => p.y + most[i]))];
  if (right - left > GEARS.board.width - 0.3 || high - low > GEARS.board.height - 0.5) return null;
  // Whatever is put on a peg, it touches none but its neighbours.
  for (let i = 0; i < pegs.length; i++) {
    for (let j = i + 2; j < pegs.length; j++) {
      const apart = Math.hypot(pegs[j].x - pegs[i].x, pegs[j].y - pegs[i].y);
      if (apart < Math.max(most[i] + gearRadius(teeth[j], GEARS.per), most[j] + gearRadius(teeth[i], GEARS.per)) + APART) return null;
    }
  }
  return pegs.map((p) => ({ x: p.x - (left + right) / 2, y: p.y - (low + high) / 2 + GEARS.board.height / 2 }));
}

/** A train of so many gears of any size, laid out on the board. */
function drawnTrain(rng: Rng, length: number, open: readonly number[]): { pegs: { x: number; y: number }[]; right: number[] } {
  for (;;) {
    const right = Array.from({ length }, () => pick(rng, GEAR_TEETH[1]));
    // Two pegs or three for gears of one size would be no puzzle.
    if (open.length > 1 && open.every((i) => right[i] === right[open[0]])) continue;
    for (let tries = 0; tries < 40; tries++) {
      const pegs = laidOut(rng, right, open);
      if (pegs) return { pegs, right };
    }
  }
}

/** How a bell rings on the last of these gears, said as simply as it can be. */
const wishOf = (handle: number, last: number): BellWish => (handle >= last ? { rings: handle / last, turns: 1 } : { rings: 1, turns: last / handle });

/** The board of a turn of a round, the same one for the same seed; in the second round another of the same length after each try. */
export function dealGears(round: number, seed: number, turn: number, tries = 0): GearBoard {
  const rng = createRng(seed + turn * BENCH_SPREAD + round * 211);
  if (round === 1) {
    const open = Array.from({ length: turn + 1 }, (_, i) => i + 1);
    const { pegs, right } = drawnTrain(rng, turn + 3, open);
    const prize = shuffle(createRng(seed + 17), PRIZES)[turn];
    return { pegs, right, teeth: right.map((n, i) => (open.includes(i) ? 0 : n)), open, way: 1, prize, wish: null };
  }
  if (round === 2) {
    const length = pick(rng, GEARS.lengths[turn]);
    const again = createRng(seed + turn * BENCH_SPREAD + tries * 613 + 5);
    const way: GearWay = again() < 0.5 ? 1 : -1;
    const { pegs, right } = drawnTrain(again, length, []);
    return { pegs, right, teeth: right, open: [], way, prize: null, wish: null };
  }
  // Each size is the right one in one turn of the three.
  const last = shuffle(createRng(seed + 29), GEAR_TEETH[3])[turn];
  const handle = turn === 0 ? 16 : pick(rng, turn === 1 ? [8, 32] : GEAR_TEETH[3]);
  const between = turn === 2 ? [pick(rng, [12, 16])] : [];
  const right = [handle, ...between, last];
  const pegs: { x: number; y: number }[] = [];
  // Along one line, the handle's gear always in the same place whatever the child puts on.
  let x = -gearRadius(handle + between.reduce((sum, n) => sum + n, 0) + 32, GEARS.per);
  [handle, ...between, GEAR_TEETH[3][0]].forEach((n) => {
    pegs.push({ x: x + gearRadius(n, GEARS.per), y: 1.95 });
    x += 2 * gearRadius(n, GEARS.per);
  });
  return { pegs, right, teeth: [handle, ...between, 0], open: [right.length - 1], way: 1, prize: null, wish: wishOf(handle, last) };
}

const dealt = (round: number, seed: number, turn: number, tries = 0) => {
  const board = dealGears(round, seed, turn, tries);
  return { turn, board, gears: board.teeth, pick: board.open[0] ?? 0, guess: 0 as const, gone: 0, from: 0, rounds: 0, rings: 0 };
};

// ---------------------------------------------------------------------------
// The gears as they stand
// ---------------------------------------------------------------------------

export interface GearSeen extends GearAt {
  angle: number;
  /** Whether it goes on its peg: one that is too big leans in front of the board and does not turn. */
  sits: boolean;
  /** Whether it turns when the handle is turned. */
  turns: boolean;
}

/** Where the gear on a peg is: on the peg, or in the third round slid up to the one before it. */
function placed(board: GearBoard, gears: readonly number[], i: number): GearAt {
  const { x, y } = board.pegs[i];
  const teeth = gears[i];
  if (board.wish === null || !board.open.includes(i) || teeth === 0) return { x, y, teeth };
  return { x: board.pegs[i - 1].x + gearRadius(gears[i - 1] + teeth, GEARS.per), y, teeth };
}

/** Every gear as it is to be seen: where, how far round, and whether it goes on its peg and turns. */
export function gearsNow(state: Pick<GearState, "board" | "gears" | "gone">): GearSeen[] {
  const { board, gears, gone } = state;
  const seen: GearSeen[] = [];
  gears.forEach((_, i) => {
    const at = placed(board, gears, i);
    if (i === 0) {
      seen.push({ ...at, angle: (-board.way * gone * Math.PI * 2) / at.teeth, sits: true, turns: true });
      return;
    }
    const before = seen[i - 1];
    const gap = before.sits && before.teeth > 0 ? gearGap(before, at, GEARS.per) : Infinity;
    // One that is there already is in the way too.
    const after = i + 1 < gears.length && board.teeth[i + 1] > 0 ? gearGap(at, placed(board, gears, i + 1), GEARS.per) : Infinity;
    const sits = at.teeth === 0 || (gap > -NEAR && after > -NEAR);
    const touches = sits && at.teeth > 0 && Math.abs(gap) < NEAR;
    seen.push({ ...at, sits, turns: touches && before.turns, angle: touches ? drivenAngle(before, at, before.angle) : 0 });
  });
  return seen;
}

/** Which way the last gear turns: the way of the handle, and the other for every one after it. */
const lastWay = (board: GearBoard): GearWay => (board.teeth.length % 2 === 1 ? board.way : board.way === 1 ? -1 : 1);

/** How many arrows of the second round are to be seen, from the handle on: each says which way its gear turns. */
export function arrowsNow(state: GearState): number {
  if (state.round !== 2) return 0;
  const all = state.board.teeth.length;
  if (state.phase !== "play" && state.phase !== "run") return all;
  const told = state.lit ? all - 1 : 1;
  if (state.phase === "play") return told;
  return Math.min(all, Math.max(told, 1 + Math.floor((state.played - state.since) / GEARS.arrow)));
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** A round of the Gear Train, ready to play. */
export function startGears(round: number, seed: number, now: number): GearState {
  const bench = newBench(round, seed, now, GEARS.turns);
  return { ...bench, ...dealt(bench.round, seed, 0), sent: 0 };
}

/** The very next thing to do: the first peg from the handle that has not the right gear, or which way the last will turn; and then the handle. */
export function gearsHint(state: GearState): GearsHint {
  const { board, gears, guess } = state;
  if (state.round === 2) {
    const way = lastWay(board);
    return guess === way ? { kind: "go" } : { kind: "way", way };
  }
  const peg = board.open.find((i) => gears[i] !== board.right[i]);
  return peg === undefined ? { kind: "go" } : { kind: "gear", peg, teeth: board.right[peg] };
}

/** The teeth that have gone by so long after the handle was turned, of all that are to: it gets going gently, and stops gently. */
function goneBy(t: number, need: number): number {
  const { pace, ramp } = GEARS;
  const whole = need / pace + ramp;
  if (t <= 0) return 0;
  if (t >= whole) return need;
  if (t < ramp) return (pace * t * t) / (2 * ramp);
  if (t > whole - ramp) return need - (pace * (whole - t) * (whole - t)) / (2 * ramp);
  return pace * (t - ramp / 2);
}

/** The teeth to go by in this run. */
const needOf = (s: GearState): number => (s.board.wish ? s.board.wish.turns * s.gears[0] : GEARS.run);

/** How the train that has just run did. */
function outcome(s: GearState): Played {
  const well = (): Played => ({ state: wellDone(s), events: [{ type: "right", right: s.right + 1, need: s.need }] });
  const hint = gearsHint(s);
  if (hint.kind === "go") return well();
  if (hint.kind === "way") return { state: tried(s), events: [{ type: "other", why: "way", way: hint.way, length: s.board.teeth.length }] };
  const { wish } = s.board;
  if (wish) return { state: tried(s), events: [{ type: "other", why: "bell", rings: s.rings, turns: wish.turns, wish }] };
  const there = s.gears[hint.peg];
  // That peg is the one with the ring round it from now on: what is said of it is about the gear that the buttons change.
  return { state: { ...tried(s), pick: hint.peg }, events: [{ type: "other", why: there === 0 ? "empty" : there < hint.teeth ? "small" : "big", peg: hint.peg }] };
}

const BENCH_OF: Bench<GearState, GearEvent> = {
  ask: ({ round, turn, board }, first) => ({ type: "ask", round, turn, first, pegs: board.open.length, length: board.teeth.length, prize: board.prize, wish: board.wish }),
  remind: (s) => ({ type: "remind", plain: !s.lit, hint: gearsHint(s) }),
  next: (s) => ({ ...s, ...dealt(s.round, s.seed, s.turn + 1) }),
  again: (s) => {
    // After a guess everybody knows the answer: there is another train of the same length to ask about.
    if (s.round === 2) return { ...s, ...dealt(s.round, s.seed, s.turn, s.tries), asked: false };
    // The bell is set back, so that it is counted from the beginning.
    return s.round === 3 ? { ...s, gone: 0, from: 0, rounds: 0, rings: 0 } : s;
  },
  run: (s) => {
    // What is to be counted waits for quiet.
    const talked = s.round === 3 && s.gone === 0 && s.played - s.heard < GEARS.hush && s.played - s.sent < BENCH.longestHush;
    if (talked) return { state: stirred(s), events: [] };
    const into = s.played - s.since;
    const need = needOf(s);
    if (into >= need / GEARS.pace + GEARS.ramp + GEARS.look) return outcome(s);
    const by = goneBy(into, need);
    const now = { ...s, gone: s.from + by };
    if (s.round !== 3) return { state: now, events: [] };
    const events: GearEvent[] = [];
    // A hair's breadth early is as good as there.
    const [rounds, rings] = [s.gears[0], s.gears[s.gears.length - 1]].map((teeth) => Math.floor((by + 0.01) / teeth));
    if (rings > s.rings) events.push({ type: "ring", rings });
    if (rounds > s.rounds) events.push({ type: "round", turns: rounds });
    return { state: { ...now, rounds, rings }, events };
  },
};

/** Moves the game on to `now`. */
export function tickGears(state: GearState, now: number, talking = false): Played {
  return tickBench(state, now, BENCH_OF, talking);
}

/** Another peg picked out. */
export function pickPeg(state: GearState, peg: number): Played {
  if (state.phase !== "play" || !state.board.open.includes(peg)) return { state, events: [] };
  return { state: { ...stirred(state), pick: peg }, events: peg === state.pick ? [] : [{ type: "pick", peg }] };
}

/** A gear put on the peg that is picked out, or with 0 teeth the one there taken off. */
export function putGear(state: GearState, teeth: number): Played {
  if (state.phase !== "play" || state.round === 2 || (teeth !== 0 && !GEAR_TEETH[state.round].includes(teeth))) return { state, events: [] };
  const { pick: peg } = state;
  const s = { ...stirred(state), gears: state.gears.map((n, i) => (i === peg ? teeth : n)) };
  if (teeth === 0) return { state: s, events: [{ type: "take", peg }] };
  const seen = gearsNow(s);
  const touches = [peg - 1, peg + 1].some((i) => i < seen.length && seen[i].teeth > 0 && seen[i].sits && Math.abs(gearGap(seen[i], seen[peg], GEARS.per)) < NEAR);
  return { state: s, events: [{ type: "put", peg, teeth, sits: !seen[peg].sits ? "big" : touches ? "touching" : "loose" }] };
}

/** The child says which way the last one will turn. */
export function sayWay(state: GearState, way: GearWay): Played {
  if (state.phase !== "play" || state.round !== 2) return { state, events: [] };
  return { state: { ...stirred(state), guess: way }, events: [{ type: "say", way }] };
}

const nudged = (state: GearState, why: "biggest" | "empty" | "gear" | "way"): Played => ({ state: stirred(state), events: [{ type: "nudge", why }] });

/**
 * A button pressed. Left and right pick out a peg, up puts a bigger gear on
 * it and down a smaller one, or none; in the second round left and right say
 * which way the last gear will turn. Go turns the handle. While the gears
 * turn, no button does anything.
 */
export function pressGears(state: GearState, press: GearPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  const { board, gears, round } = state;
  if (press === "go") {
    if (round === 2 && state.guess === 0) return nudged(state, "way");
    if (round === 3 && gears[gears.length - 1] === 0) return nudged(state, "gear");
    return { state: { ...stirred(state), phase: "run", from: state.gone, sent: state.played, rounds: 0, rings: 0 }, events: [{ type: "turn", way: board.way }] };
  }
  const end: Played = { state: stirred(state), events: [{ type: "end" }] };
  if (round === 2) return press === "right" ? sayWay(state, 1) : press === "left" ? sayWay(state, -1) : end;
  if (press === "left" || press === "right") {
    const to = state.pick + (press === "right" ? 1 : -1);
    return board.open.includes(to) ? pickPeg(state, to) : end;
  }
  const sizes = [0, ...GEAR_TEETH[round]];
  const to = sizes.indexOf(gears[state.pick]) + (press === "up" ? 1 : -1);
  if (to < 0) return nudged(state, "empty");
  return to >= sizes.length ? nudged(state, "biggest") : putGear(state, sizes[to]);
}
