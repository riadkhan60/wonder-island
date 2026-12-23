/**
 * Robot Orders, in Ada's yard on the north side of Cogwheel City. Tock, a
 * little clockwork robot, wants to go home to its mat, and does exactly what
 * the cards on its back say, one after another: forward one tile, turn left,
 * turn right. The child lays the row of cards first, and then presses Go.
 *
 * In the first round the row is done once. In the second it is done three
 * times over, and the way home is painted on the tiles in three equal parts:
 * the child looks for the part that comes again and again. In the third there
 * is a new card, forward until the wall, and one row has to bring both Tock
 * and its friend Tick home, who start from different places.
 *
 * A row that ends somewhere else is a prototype, as every inventor has them:
 * the robots go back to where they were, and the cards stay as they were
 * laid, to be changed. A robot that comes to a wall or a crate stops softly,
 * and goes on with the next card.
 */
import { createRng, pick, randInt, shuffle, type Rng } from "@/game/core/rng";
import { BENCH_SPREAD, newBench, stirred, tickBench, tried, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

/** The yard, in tiles: counted from its north-west corner, which is at the back on the left for the child. */
export const YARD = { cols: 7, rows: 6 } as const;

export const ORDERS = {
  /** The fewest cards that bring everybody home, from and to, in each turn of each round. */
  lengths: [
    [[3, 3], [4, 4], [5, 5]],
    [[3, 3], [4, 4], [5, 5]],
    [[2, 2], [3, 3], [4, 5]],
  ],
  /** The cards there is room for: at least one more than are needed. */
  slots: [
    [5, 6, 6],
    [4, 5, 6],
    [4, 5, 6],
  ],
  /** The crates that stand about in the yard. */
  crates: [
    [2, 5, 8],
    [0, 1, 1],
    [2, 3, 5],
  ],
  turns: 3,
  /** Times the row is done over in the second round. */
  times: 3,
  /** The time a robot takes over a tile, over a turn, and over a tile on its way to the wall. */
  tile: 0.6,
  turn: 0.5,
  trot: 0.4,
  /** How much of that each time over takes, where the row is done three times. */
  again: [1, 0.8, 0.65],
  /** The moment before the first card, and after the last, so that the child sees where everybody has got to. */
  before: 0.5,
  after: 0.7,
} as const;

/** What a card tells the robot to do. */
export type OrderCard = "forward" | "left" | "right" | "until";
export type RobotId = "tock" | "tick";
/** Which way a robot faces: 0 is north, away from the child; 1 east, to their right; 2 south, towards them; 3 west, to their left. */
export type RobotWay = 0 | 1 | 2 | 3;

export interface RobotPose {
  col: number;
  row: number;
  way: RobotWay;
}

export interface OrdersBoard {
  /** The tiles that crates stand on. */
  crates: readonly number[];
  robots: readonly { id: RobotId; start: RobotPose; home: number }[];
  /** The painted way home in the second round, tile by tile from the start to the mat; nothing in the others. */
  trail: readonly number[];
  /** The cards to lay, how many there is room for, and how many times over the row is done. */
  cards: readonly OrderCard[];
  slots: number;
  times: number;
}

/** What a robot does in a step: it goes on a tile, turns, stops at a wall, or has done with this card and waits for the other. */
export type RobotMove = "go" | "turn" | "bump" | "wait";

export interface OrderStep {
  /** The place in the row of the card being done, and which time over it is. */
  card: number;
  pass: number;
  moves: readonly RobotMove[];
  /** Where everybody is at the end of the step. */
  poses: readonly RobotPose[];
}

/**
 * Why a row did not come out: only one of the two is home; no card went on; it
 * went over its mat and on, and with some of the cards left out it would have
 * stopped there, or it needs another card for that; it stopped at a wall on
 * the way; or it only ended somewhere else.
 */
export type OrdersMiss = "one" | "still" | "beyond" | "past" | "bump" | "elsewhere";

/** The next thing to do for a row that comes out. */
export type OrdersHint = { kind: "lay"; card: OrderCard } | { kind: "take"; at: number } | { kind: "go" };

export interface OrdersState extends BenchState {
  turn: number;
  board: OrdersBoard;
  /** Every row there is room for that brings everybody home, the shortest first. */
  answers: readonly (readonly OrderCard[])[];
  /** The cards laid, and the card of the tray that is picked out. */
  row: readonly OrderCard[];
  pick: number;
  /** The run: its steps, when each begins, and the one being done, or -1 before the first. Empty while everybody stands at the start. */
  steps: readonly OrderStep[];
  starts: readonly number[];
  at: number;
}

export type OrdersPress = "left" | "right" | "up" | "down" | "go";

export type OrdersEvent =
  | { type: "ask"; round: 1 | 2 | 3; turn: number; first: boolean }
  /** A child who has been quiet: `plain` the first time, which tells what the game is about. */
  | { type: "remind"; plain: boolean; hint: OrdersHint }
  | { type: "pick"; card: OrderCard; at: number }
  | { type: "lay"; card: OrderCard; at: number }
  | { type: "take"; card: OrderCard; at: number }
  | { type: "nudge"; why: "full" | "empty" }
  /** An arrow pressed at the end of the tray, where it goes no further. */
  | { type: "end" }
  | { type: "send"; cards: number }
  | { type: "step"; card: number; pass: number; moves: readonly RobotMove[] }
  | { type: "right"; right: number; need: number }
  | { type: "other"; why: OrdersMiss }
  | BenchEvent;

type Played = { state: OrdersState; events: OrdersEvent[] };

const ALONG = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** A tile by its number: along the back row first, from the left. */
export const cellAt = (col: number, row: number): number => row * YARD.cols + col;

const under = (pose: RobotPose): number => cellAt(pose.col, pose.row);
const inYard = (col: number, row: number): boolean => col >= 0 && col < YARD.cols && row >= 0 && row < YARD.rows;

// ---------------------------------------------------------------------------
// What the robots do
// ---------------------------------------------------------------------------

/** Those robots go one tile on that may: not into a wall, a crate or each other. */
function stepped(board: OrdersBoard, poses: readonly RobotPose[], going: readonly boolean[]): { poses: RobotPose[]; moves: RobotMove[] } {
  const wish = poses.map((pose, i) => {
    if (!going[i]) return null;
    const [col, row] = [pose.col + ALONG[pose.way][0], pose.row + ALONG[pose.way][1]];
    return inYard(col, row) && !board.crates.includes(cellAt(col, row)) ? { col, row, way: pose.way } : null;
  });
  const [a, b] = wish;
  if (poses.length === 2) {
    const swap = a !== null && b !== null && under(a) === under(poses[1]) && under(b) === under(poses[0]);
    // Both on to one tile: Tock goes, and Tick lets it.
    if (swap || (b !== null && under(b) === under(a ?? poses[0]))) wish[1] = null;
    if (swap || (a !== null && under(a) === under(wish[1] ?? poses[1]))) wish[0] = null;
  }
  return { poses: poses.map((pose, i) => wish[i] ?? pose), moves: poses.map((_, i) => (!going[i] ? "wait" : wish[i] ? "go" : "bump")) };
}

/** One card done by everybody at once. */
function follow(board: OrdersBoard, from: readonly RobotPose[], card: OrderCard): { poses: readonly RobotPose[]; moves: RobotMove[] }[] {
  if (card === "left" || card === "right") {
    const by = card === "left" ? 3 : 1;
    return [{ poses: from.map((pose) => ({ ...pose, way: ((pose.way + by) % 4) as RobotWay })), moves: from.map(() => "turn" as const) }];
  }
  const steps = [stepped(board, from, from.map(() => true))];
  if (card === "forward") return steps;
  // On until the wall: whoever has come to one has done with this card.
  let going = steps[0].moves.map((move) => move === "go");
  while (going.some(Boolean)) {
    const next = stepped(board, steps[steps.length - 1].poses, going);
    going = next.moves.map((move) => move === "go");
    if (!going.some(Boolean)) break;
    // Stopping at the wall takes no step of its own.
    steps.push({ poses: next.poses, moves: next.moves.map((move) => (move === "bump" ? "wait" : move)) });
  }
  return steps;
}

/** Everything the robots do when a row of cards is sent off. */
export function runOrders(board: OrdersBoard, row: readonly OrderCard[]): OrderStep[] {
  const steps: OrderStep[] = [];
  let poses: readonly RobotPose[] = board.robots.map((robot) => robot.start);
  for (let pass = 0; pass < board.times; pass++) {
    row.forEach((order, card) => {
      for (const step of follow(board, poses, order)) steps.push({ card, pass, ...step });
      poses = steps[steps.length - 1].poses;
    });
  }
  return steps;
}

const allHome = (board: OrdersBoard, poses: readonly RobotPose[]): boolean => board.robots.every((robot, i) => under(poses[i]) === robot.home);

/** Whether a row brings everybody home. */
export function ordersSolved(board: OrdersBoard, row: readonly OrderCard[]): boolean {
  const steps = runOrders(board, row);
  return steps.length > 0 && allHome(board, steps[steps.length - 1].poses);
}

/** Something made a little at a time: it is made in full when it says so. */
type Making<T> = Generator<undefined, T>;
/** The rows tried, and the yards thought of, before whoever makes a yard lets others have a go. */
const AT_ONCE = 40;

/** Every row of no more than so many cards that brings everybody home, the shortest first; `first` stops at the shortest length there is any of. */
function* answersFor(board: OrdersBoard, cards: readonly OrderCard[], most: number, first = false): Making<OrderCard[][]> {
  const found: OrderCard[][] = [];
  let tried = 0;
  let rows: { row: OrderCard[]; poses: readonly RobotPose[] }[] = [{ row: [], poses: board.robots.map((robot) => robot.start) }];
  for (let n = 1; n <= most && !(first && found.length > 0); n++) {
    const longer: typeof rows = [];
    for (const { row, poses } of rows) {
      for (const card of cards) {
        const next = [...row, card];
        // A row done once goes on from where the row before its last card ended.
        const steps = board.times === 1 ? follow(board, poses, card) : runOrders(board, next);
        const after = steps[steps.length - 1].poses;
        if (allHome(board, after)) found.push(next);
        if (n < most) longer.push({ row: next, poses: after });
        if (++tried % AT_ONCE === 0) yield;
      }
    }
    rows = longer;
  }
  return found;
}

/** The tiles a robot comes to on a row, its start among them. */
function wayOf(board: OrdersBoard, row: readonly OrderCard[]): number[] {
  const tiles = [under(board.robots[0].start)];
  for (const step of runOrders(board, row)) if (step.moves[0] === "go") tiles.push(under(step.poses[0]));
  return tiles;
}

// ---------------------------------------------------------------------------
// The yards
// ---------------------------------------------------------------------------

const PLAIN_CARDS: readonly OrderCard[] = ["forward", "left", "right"];
const ALL_CARDS: readonly OrderCard[] = ["forward", "until", "left", "right"];

/** A row for the robots to be sent along, with a turn in it and nothing that undoes itself; or null if this one is not worth it. */
function drawnRow(rng: Rng, cards: readonly OrderCard[], length: number, looped: boolean): OrderCard[] | null {
  const row = Array.from({ length }, () => pick(rng, cards));
  const turns = (card: OrderCard) => card === "left" || card === "right";
  if (!row.some(turns) || row.every(turns)) return null;
  // Done over and over, its last card is followed by its first.
  for (let i = looped ? 0 : 1; i < length; i++) {
    const [a, b] = [row[(i + length - 1) % length], row[i]];
    // Left and right again; round on the spot, which a painted way cannot show; or up to a wall it is at already.
    if (turns(a) && turns(b) && (a !== b || looped)) return null;
    if (a === "until" && !turns(b)) return null;
  }
  return row;
}

/** One try at a yard, or null if this one will not do: what is quickly seen is looked at first. */
function* drawnBoard(rng: Rng, round: 1 | 2 | 3, turn: number): Making<OrdersBoard | null> {
  const [least, most] = ORDERS.lengths[round - 1][turn];
  const cards = round === 3 ? ALL_CARDS : PLAIN_CARDS;
  const times = round === 2 ? ORDERS.times : 1;
  const row = drawnRow(rng, cards, randInt(rng, least, most), times > 1);
  if (!row || (round === 3 && !row.includes("until"))) return null;
  // The first yard of a round faces away from the child, so that the robot's left is their own.
  const way = (turn === 0 ? 0 : randInt(rng, 0, 3)) as RobotWay;
  const tiles = shuffle(rng, Array.from({ length: YARD.cols * YARD.rows }, (_, i) => i));
  const starts = tiles.slice(0, round === 3 ? 2 : 1).map((tile) => ({ col: tile % YARD.cols, row: Math.floor(tile / YARD.cols), way }));
  const crates = tiles.slice(2, 2 + ORDERS.crates[round - 1][turn]);
  const bare: OrdersBoard = {
    crates,
    robots: starts.map((start, i) => ({ id: i === 0 ? "tock" : "tick", start, home: -1 })),
    trail: [],
    cards,
    slots: ORDERS.slots[round - 1][turn],
    times,
  };
  const steps = runOrders(bare, row);
  // Nobody stops at a wall on this way but where a card says so.
  if (steps.some((step) => step.moves.includes("bump"))) return null;
  const homes = steps[steps.length - 1].poses.map(under);
  if (new Set([...homes, ...starts.map(under), ...crates]).size !== homes.length + starts.length + crates.length) return null;
  let board: OrdersBoard = { ...bare, robots: bare.robots.map((robot, i) => ({ ...robot, home: homes[i] })) };
  if (round === 2) {
    // It never comes to one tile twice, or the painted way could not be read.
    const trail = wayOf(board, row);
    if (new Set(trail).size !== trail.length) return null;
    board = { ...board, trail };
  }
  // In the last yard of the third round one of the two runs up to a crate, and not only to the wall.
  if (round === 3 && turn === 2 && ordersSolved({ ...board, crates: [] }, row)) return null;
  if ((yield* answersFor(board, cards, least - 1)).length > 0) return null;
  // In the last yard of the first a crate is in the way of a row that would do as well without it.
  if (round === 1 && turn === 2 && (yield* answersFor({ ...board, crates: [] }, cards, most)).every((other) => ordersSolved(board, other))) return null;
  if (round === 3) {
    const shortest = yield* answersFor(board, cards, most, true);
    if (turn === 2 && shortest.every((other) => ordersSolved({ ...board, crates: [] }, other))) return null;
    const run = runOrders(board, shortest[0]);
    const [tock, tick] = [0, 1].map((i) => run.filter((step) => step.moves[i] === "go").length);
    if (tock === tick) return null;
    // Without the new card nobody gets both of them home.
    if ((yield* answersFor(board, PLAIN_CARDS, board.slots, true)).length > 0) return null;
  }
  return board;
}

function* yardOf(round: number, seed: number, turn: number): Making<OrdersBoard> {
  const rng = createRng(seed + turn * BENCH_SPREAD + round * 101);
  for (let n = 1; ; n++) {
    const board = yield* drawnBoard(rng, round as 1 | 2 | 3, turn);
    if (board) return board;
    if (n % AT_ONCE === 0) yield;
  }
}

/** A turn, dealt: everybody at the start and no card laid. */
export function* turnOf(round: number, seed: number, turn: number) {
  const board = yield* yardOf(round, seed, turn);
  const answers = yield* answersFor(board, board.cards, board.slots);
  if (board.trail.length > 0) {
    // Of rows of one length, the ones that keep to the painted way come first, for the help to go by.
    const keeps = new Map(answers.map((row) => [row, wayOf(board, row).join() === board.trail.join()] as const));
    answers.sort((a, b) => a.length - b.length || Number(keeps.get(b)) - Number(keeps.get(a)));
  }
  return { turn, board, answers, row: [], pick: 0, steps: [], starts: [], at: -1 };
}

/** Makes the rest of it in one go. */
function made<T>(making: Making<T>): T {
  for (;;) {
    const { done, value } = making.next();
    if (done) return value as T;
  }
}

/** The yard of a turn of a round: the same one for the same seed. */
export const dealOrders = (round: number, seed: number, turn: number): OrdersBoard => made(yardOf(round, seed, turn));

type Turn = ReturnType<typeof turnOf> extends Making<infer T> ? T : never;

/**
 * The turn after the one that is played, in the making. Made in one go it can
 * take a slow phone as long as several pictures, and everything would stand
 * still; so a few steps of it are done with every picture of the turn before.
 */
let ahead: { of: string; making: Making<Turn>; turn: Turn | null } | null = null;
const STEPS_AHEAD = 4;
const called = (round: number, seed: number, turn: number) => `${round} ${seed} ${turn}`;

/** Whether the next turn of this round is made; so it is where there is none. */
export const nextIsMade = ({ round, seed, turn, need }: OrdersState): boolean => turn + 1 >= need || (ahead !== null && ahead.of === called(round, seed, turn + 1) && ahead.turn !== null);

function makeAhead(state: OrdersState): void {
  if (nextIsMade(state)) return;
  const { round, seed, turn } = state;
  const of = called(round, seed, turn + 1);
  if (ahead?.of !== of) ahead = { of, making: turnOf(round, seed, turn + 1), turn: null };
  for (let i = 0; i < STEPS_AHEAD && ahead.turn === null; i++) {
    const { done, value } = ahead.making.next();
    if (done) ahead.turn = value;
  }
}

/** A turn, dealt: as far as it is made already, and the rest in one go. */
function dealt(round: number, seed: number, turn: number): Turn {
  if (ahead?.of !== called(round, seed, turn)) return made(turnOf(round, seed, turn));
  ahead.turn ??= made(ahead.making);
  return ahead.turn;
}

// ---------------------------------------------------------------------------
// A round
// ---------------------------------------------------------------------------

/** A round of Robot Orders, ready to play. */
export function startOrders(round: number, seed: number, now: number): OrdersState {
  const bench = newBench(round, seed, now, ORDERS.turns);
  return { ...bench, ...dealt(bench.round, seed, 0) };
}

/**
 * The very next thing to do for a row that comes out: a card to lay or one to
 * take out, on the way to the row that is the fewest changes from here, or Go.
 * Cards that are to come out go first, the one furthest to the left before
 * the others.
 */
export function ordersHint(state: OrdersState): OrdersHint {
  let least = Infinity;
  let next: OrdersHint = { kind: "go" };
  for (const answer of state.answers) {
    // As much of the answer as is there already, in its order: whatever else lies between is to come out.
    let there = 0;
    let first = -1;
    state.row.forEach((card, i) => {
      if (there < answer.length && card === answer[there]) there++;
      else if (first < 0) first = i;
    });
    const changes = state.row.length - there + (answer.length - there);
    if (changes >= least) continue;
    least = changes;
    next = first >= 0 ? { kind: "take", at: first } : there < answer.length ? { kind: "lay", card: answer[there] } : { kind: "go" };
  }
  return next;
}

/** Whether one row is what is left of another once some of its cards are taken out. */
function within(row: readonly OrderCard[], of: readonly OrderCard[]): boolean {
  let there = 0;
  for (const card of of) if (card === row[there]) there++;
  return there === row.length;
}

/** Why the row that has just been done did not come out. */
function missOf({ board, steps, answers, row }: OrdersState): OrdersMiss {
  const end = steps[steps.length - 1].poses;
  if (board.robots.some((robot, i) => under(end[i]) === robot.home)) return "one";
  const did = (move: RobotMove) => steps.some((step) => step.moves.includes(move));
  if (!did("go")) return did("bump") ? "bump" : "still";
  if (steps.some((step) => step.poses.some((pose, i) => under(pose) === board.robots[i].home))) return answers.some((answer) => within(answer, row)) ? "beyond" : "past";
  return did("bump") ? "bump" : "elsewhere";
}

/** How long a step takes. */
const spanOf = (row: readonly OrderCard[], step: OrderStep): number => {
  const card = row[step.card];
  return (card === "until" ? ORDERS.trot : card === "forward" ? ORDERS.tile : ORDERS.turn) * ORDERS.again[step.pass];
};

const BENCH_OF: Bench<OrdersState, OrdersEvent> = {
  ask: (s, first) => ({ type: "ask", round: s.round, turn: s.turn, first }),
  remind: (s) => ({ type: "remind", plain: !s.lit, hint: ordersHint(s) }),
  next: (s) => ({ ...s, ...dealt(s.round, s.seed, s.turn + 1) }),
  again: (s) => ({ ...s, steps: [], starts: [], at: -1 }),
  run: (s) => {
    const into = s.played - s.since;
    const next = s.at + 1;
    if (next < s.steps.length) {
      if (into < s.starts[next]) return { state: s, events: [] };
      const { card, pass, moves } = s.steps[next];
      return { state: { ...s, at: next }, events: [{ type: "step", card, pass, moves }] };
    }
    if (into < s.starts[s.at] + spanOf(s.row, s.steps[s.at]) + ORDERS.after) return { state: s, events: [] };
    if (allHome(s.board, s.steps[s.at].poses)) return { state: wellDone(s), events: [{ type: "right", right: s.right + 1, need: s.need }] };
    return { state: tried(s), events: [{ type: "other", why: missOf(s) }] };
  },
};

/** Moves the game on to `now`. */
export function tickOrders(state: OrdersState, now: number, talking = false): Played {
  makeAhead(state);
  return tickBench(state, now, BENCH_OF, talking);
}

/** A card of the tray laid at the end of the row. */
export function layOrder(state: OrdersState, card: number): Played {
  const order = state.board.cards[card];
  if (state.phase !== "play" || order === undefined) return { state, events: [] };
  const s = { ...stirred(state), pick: card };
  if (state.row.length >= state.board.slots) return { state: s, events: [{ type: "nudge", why: "full" }] };
  return { state: { ...s, row: [...state.row, order] }, events: [{ type: "lay", card: order, at: state.row.length }] };
}

/** A card taken out of the row, and the rest closed up. */
export function liftOrder(state: OrdersState, at: number): Played {
  const order = state.row[at];
  if (state.phase !== "play" || order === undefined) return { state, events: [] };
  return { state: { ...stirred(state), row: state.row.filter((_, i) => i !== at) }, events: [{ type: "take", card: order, at }] };
}

/** A button pressed: left and right pick out a card of the tray, up lays it, down takes the last one back, and go sends the robots off. */
export function pressOrders(state: OrdersState, press: OrdersPress): Played {
  if (state.phase !== "play") return { state, events: [] };
  const { row, board } = state;
  if (press === "up") return layOrder(state, state.pick);
  if (press === "left" || press === "right") {
    const to = Math.max(0, Math.min(board.cards.length - 1, state.pick + (press === "right" ? 1 : -1)));
    return { state: { ...stirred(state), pick: to }, events: [to === state.pick ? { type: "end" } : { type: "pick", card: board.cards[to], at: to }] };
  }
  if (row.length === 0) return { state: stirred(state), events: [{ type: "nudge", why: "empty" }] };
  if (press === "down") return liftOrder(state, row.length - 1);
  const steps = runOrders(board, row);
  const starts: number[] = [];
  steps.reduce((t, step) => {
    starts.push(t);
    return t + spanOf(row, step);
  }, ORDERS.before as number);
  return { state: { ...stirred(state), phase: "run", steps, starts, at: -1 }, events: [{ type: "send", cards: row.length }] };
}

// ---------------------------------------------------------------------------
// Where everybody is to be seen
// ---------------------------------------------------------------------------

export interface RobotSeen {
  /** In tiles from the middle of the yard's north-west one, to the east and to the south. */
  x: number;
  z: number;
  /** Which way it is turned, as everything in the game is: 0 is south, and turning right makes it less. */
  yaw: number;
  /** What it is doing, and how much of that is done, from 0 to 1. */
  move: RobotMove | null;
  part: number;
}

/** How far a robot leans towards a wall it has come to, in tiles. */
const LEAN = 0.14;

const yawOf = (way: number): number => Math.PI - (way * Math.PI) / 2;

/** Where the robots are to be seen at this moment. */
export function robotsNow(state: OrdersState): RobotSeen[] {
  const { board, steps, starts, at, phase } = state;
  const starting = board.robots.map((robot) => robot.start);
  if (at < 0) return starting.map((pose) => ({ x: pose.col, z: pose.row, yaw: yawOf(pose.way), move: null, part: 0 }));
  const step = steps[at];
  const before = at === 0 ? starting : steps[at - 1].poses;
  const card = state.row[step.card];
  const part = phase === "run" ? Math.min(1, Math.max(0, (state.played - state.since - starts[at]) / spanOf(state.row, step))) : 1;
  return step.poses.map((pose, i) => {
    const from = before[i];
    const move = step.moves[i];
    // On the way to the wall it keeps up its pace from tile to tile; otherwise it starts and stops gently.
    const eased = card === "until" ? part : part * part * (3 - 2 * part);
    const lean = move === "bump" ? Math.sin(part * Math.PI) * LEAN : 0;
    const turned = move === "turn" ? (card === "left" ? 1 : -1) * (Math.PI / 2) * eased : 0;
    return {
      x: from.col + (pose.col - from.col) * eased + ALONG[pose.way][0] * lean,
      z: from.row + (pose.row - from.row) * eased + ALONG[pose.way][1] * lean,
      yaw: yawOf(from.way) + turned,
      move,
      part,
    };
  });
}
