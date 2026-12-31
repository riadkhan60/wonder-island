/**
 * Pipe Tunnels of Builder's Town, at Wilf's pipe yard by the square.
 *
 * A yard of pipe tiles lies between a tap on its west edge and the fountain off its east edge. A tap on a
 * pipe, or Go with the cursor on it, turns it a quarter turn clockwise, and the water runs from the tap as
 * far as the pipes are joined. Once the tap and the fountain are joined, the water runs all the way, the
 * fountain sprays, and after a rest the next yard is dealt: three yards of 3×2 in the first round, three of
 * 3×3 in the second, and two of 4×4 in the third.
 *
 * Nothing hurries the child, and nothing is lost. Forty seconds into a yard, the first pipe along the way
 * that is turned wrong lights up, and the light moves on along the way as each one is turned right.
 */
import { createRng, pick, randInt, type Rng } from "@/game/core/rng";
import { WAIT } from "./waiting";

/** A side of a tile: north, east, south, west. */
export type Side4 = 0 | 1 | 2 | 3;

export type PipeKind = "straight" | "corner" | "tee" | "blank";

/** A tile of the yard, and how many quarter turns clockwise it is turned from its first way. */
export interface PipeTile {
  kind: PipeKind;
  turn: 0 | 1 | 2 | 3;
}

/**
 * A yard of tiles, `across` by `down`, numbered across each row from the north-west corner. The water comes
 * in from the tap through `from.side` of `from.cell`, on the west edge, and goes on to the fountain through
 * `to.side` of `to.cell`, on the east edge; `path` is the way the yard was laid, from the tap to the fountain.
 */
export interface PipeBoard {
  across: number;
  down: number;
  tiles: readonly PipeTile[];
  from: { cell: number; side: Side4 };
  to: { cell: number; side: Side4 };
  path: readonly number[];
}

/** How the game is played, in yards and seconds. */
export const PIPING = {
  /** Each round's yards: how many tiles across and down, and how many yards make the round. */
  rounds: [
    { across: 3, down: 2, boards: 3 },
    { across: 3, down: 3, boards: 3 },
    { across: 4, down: 4, boards: 2 },
  ],
  /** How long a pipe takes to turn a quarter turn, and the water to run through a tile. */
  turn: 0.25,
  flow: 0.3,
  /** How long the fountain sprays before the next yard is dealt. */
  rest: 1.8,
  /** Seconds into a yard before the first pipe turned the wrong way lights up. */
  glowTime: WAIT.help,
  /** How long the cheer lasts after the last yard is joined, before the game is done. */
  cheer: 2.4,
} as const;

/** Turning pipes, the water running to the fountain and the rest after it, and the cheer. */
export type PipePhase = "turn" | "flow" | "finish" | "done";

export interface PipeState {
  phase: PipePhase;
  round: number;
  seed: number;
  /** The clock at the last tick. */
  time: number;
  /** Seconds played: the clock, less any long pause. */
  played: number;
  /** When the yard was dealt, its pipes were joined, or the cheer began: the light, the water, the rest and the cheer count from it. */
  since: number;
  board: PipeBoard;
  /** The tile the arrows have the cursor on: Go turns it. */
  cursor: number;
  /** Until when the pipe last turned is still turning: no pipe turns again before then. */
  busy: number;
  /** Yards dealt this round, the one in play among them. */
  boards: number;
  /** Yards joined, and the yards that finish the round. */
  right: number;
  need: number;
  /** Whether the first yard has been told of. */
  said: boolean;
  /** Whether the first pipe turned the wrong way is lit. */
  lit: boolean;
}

export type PipePress = "left" | "right" | "up" | "down" | "go";

export type PipeEvent =
  /** A yard dealt. */
  | { type: "ask"; across: number; down: number; first: boolean }
  /** The cursor moved by an arrow. */
  | { type: "move"; cursor: number }
  /** A pipe turned, and how many tiles the water now runs through. */
  | { type: "turn"; cell: number; wet: number }
  /** The tap and the fountain joined: the water runs to the fountain. */
  | { type: "joined"; right: number; need: number }
  /** The first pipe along the way that is turned the wrong way lit. */
  | { type: "glow"; cell: number }
  | { type: "finish" }
  | { type: "done"; passed: true };

type Played = { state: PipeState; events: PipeEvent[] };

/** The longest step the game takes at once, so a long pause is not played through. */
const MAX_GAP = 0.1;

/** Spreads the seeds of a round's yards apart. */
const SPREAD = 7919;

const SIDES: readonly Side4[] = [0, 1, 2, 3];
const TURNS = [0, 1, 2, 3] as const;

/** What fills the tiles off the way. */
const FILLS: readonly PipeKind[] = ["blank", "corner", "tee"];

/** The sides each kind of pipe opens on, unturned: a straight north and south, a corner north and east, a tee all but north. */
const OPEN: Record<PipeKind, readonly Side4[]> = {
  straight: [0, 2],
  corner: [0, 1],
  tee: [1, 2, 3],
  blank: [],
};

/** Where each arrow takes the cursor. */
const MOVES: Record<Exclude<PipePress, "go">, Side4> = { up: 0, right: 1, down: 2, left: 3 };

/** The sides a tile opens on, smallest first: its kind's, turned clockwise a quarter for each turn. */
export function openings(tile: PipeTile): readonly Side4[] {
  return OPEN[tile.kind].map((side) => SIDES[(side + tile.turn) % 4]).sort((a, b) => a - b);
}

/** The cell beside `cell` through its `side`, or -1 past the yard's edge. */
function beside(size: { across: number; down: number }, cell: number, side: Side4): number {
  const col = cell % size.across;
  const row = Math.floor(cell / size.across);
  if (side === 0) return row > 0 ? cell - size.across : -1;
  if (side === 1) return col < size.across - 1 ? cell + 1 : -1;
  if (side === 2) return row < size.down - 1 ? cell + size.across : -1;
  return col > 0 ? cell - 1 : -1;
}

/** The side of a cell that faces the cell beside it. */
function toward(across: number, cell: number, next: number): Side4 {
  if (next === cell - across) return 0;
  if (next === cell + 1) return 1;
  return next === cell + across ? 2 : 3;
}

type Way = Pick<PipeBoard, "across" | "from" | "to" | "path">;

/** The sides the way's `i`th tile must open on to carry the water along it: where it comes in, and where it goes on. */
function ends(way: Way, i: number): readonly [Side4, Side4] {
  const cell = way.path[i];
  const into = i === 0 ? way.from.side : toward(way.across, cell, way.path[i - 1]);
  const out = i === way.path.length - 1 ? way.to.side : toward(way.across, cell, way.path[i + 1]);
  return [into, out];
}

/** Every way across the yard from `start` to `end` that passes no tile twice, the shortest and those one detour longer, in a fixed order. */
function ways(across: number, down: number, start: number, end: number): number[][] {
  const size = { across, down };
  const apart = (a: number, b: number) =>
    Math.abs((a % across) - (b % across)) + Math.abs(Math.floor(a / across) - Math.floor(b / across));
  const most = apart(start, end) + 3;
  const found: number[][] = [];
  const walk = (way: number[]) => {
    const cell = way[way.length - 1];
    if (cell === end) {
      found.push(way);
      return;
    }
    for (const side of SIDES) {
      const next = beside(size, cell, side);
      if (next >= 0 && !way.includes(next) && way.length + 1 + apart(next, end) <= most) walk([...way, next]);
    }
  };
  walk([start]);
  return found;
}

/**
 * A yard dealt from `rng`. A way is laid from the tap's tile on the west edge to the fountain's on the east
 * edge, the shortest or one detour longer, each of its tiles the straight or corner that carries the water
 * along it; the other tiles are blanks, corners and tees. Every tile is turned at random, and if that
 * happens to join the tap and the fountain, the tap's own pipe is turned away from the tap.
 */
export function makeBoard(across: number, down: number, rng: Rng): PipeBoard {
  const from = { cell: randInt(rng, 0, down - 1) * across, side: 3 as const };
  const to = { cell: randInt(rng, 0, down - 1) * across + across - 1, side: 1 as const };
  const path = pick(rng, ways(across, down, from.cell, to.cell));
  const tiles: PipeTile[] = [];
  for (let cell = 0; cell < across * down; cell++) {
    const i = path.indexOf(cell);
    if (i < 0) {
      tiles.push({ kind: pick(rng, FILLS), turn: pick(rng, TURNS) });
      continue;
    }
    const [into, out] = ends({ across, from, to, path }, i);
    tiles.push({ kind: (into + 2) % 4 === out ? "straight" : "corner", turn: pick(rng, TURNS) });
  }
  const board: PipeBoard = { across, down, tiles, from, to, path };
  if (!joined(board)) return board;
  const tap = tiles[from.cell];
  const away = TURNS.filter((turn) => !openings({ ...tap, turn }).includes(from.side));
  return { ...board, tiles: tiles.map((tile, cell) => (cell === from.cell ? { ...tile, turn: pick(rng, away) } : tile)) };
}

/** How many tiles the water runs through to reach each cell, that cell included (0 where it never comes), and the cells it reaches, nearest the tap first. */
function flood(board: PipeBoard): { reached: number[]; steps: number[] } {
  const steps = board.tiles.map(() => 0);
  const reached: number[] = [];
  if (openings(board.tiles[board.from.cell]).includes(board.from.side)) {
    steps[board.from.cell] = 1;
    reached.push(board.from.cell);
  }
  for (let i = 0; i < reached.length; i++) {
    const cell = reached[i];
    for (const side of openings(board.tiles[cell])) {
      const next = beside(board, cell, side);
      if (next < 0 || steps[next] > 0 || !openings(board.tiles[next]).includes(SIDES[(side + 2) % 4])) continue;
      steps[next] = steps[cell] + 1;
      reached.push(next);
    }
  }
  return { reached, steps };
}

/** The tiles the water from the tap runs through, in the order it reaches them. */
export function wetCells(board: PipeBoard): readonly number[] {
  return flood(board).reached;
}

/** How many tiles the water runs through to reach each tile of the yard, that tile included: 1 at the tap's own tile, and 0 where the water never comes. */
export function waterSteps(board: PipeBoard): readonly number[] {
  return flood(board).steps;
}

/** Whether the water runs all the way from the tap out to the fountain. */
export function joined(board: PipeBoard): boolean {
  return flood(board).steps[board.to.cell] > 0 && openings(board.tiles[board.to.cell]).includes(board.to.side);
}

/** How long the water takes to run from the tap to the fountain, the shortest way, a tile every `PIPING.flow` seconds; none while they are not joined. */
export function flowTime(board: PipeBoard): number {
  return joined(board) ? PIPING.flow * flood(board).steps[board.to.cell] : 0;
}

/** Whether the way's `i`th pipe is turned to carry the water along it. */
function carries(board: PipeBoard, i: number): boolean {
  const open = openings(board.tiles[board.path[i]]);
  return ends(board, i).every((side) => open.includes(side));
}

/** The first pipe along the way, from the tap, that is turned so it does not carry the water along: where the water stops. */
function wrongPipe(board: PipeBoard): number {
  return board.path[board.path.findIndex((_, i) => !carries(board, i))];
}

/** The `n`th yard of a round, counting from 0, dealt from the seed so that the same seed brings the same yards. */
function dealt(round: number, seed: number, n: number): PipeBoard {
  const { across, down } = PIPING.rounds[round - 1];
  return makeBoard(across, down, createRng(seed + n * SPREAD));
}

/** A round of Pipe Tunnels: the first yard dealt, and the cursor on the tap's tile. A round there is none of is played as the nearest there is. */
export function startPipes(round: number, seed: number, now: number): PipeState {
  const at = Math.max(1, Math.min(PIPING.rounds.length, round));
  const board = dealt(at, seed, 0);
  return {
    phase: "turn",
    round: at,
    seed,
    time: now,
    played: 0,
    since: 0,
    board,
    cursor: board.from.cell,
    busy: 0,
    boards: 1,
    right: 0,
    need: PIPING.rounds[at - 1].boards,
    said: false,
    lit: false,
  };
}

/** The game a moment on. The first tick tells of the first yard. */
export function tickPipes(state: PipeState, now: number): Played {
  const events: PipeEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", across: s.board.across, down: s.board.down, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step({ ...s, played: s.played + dt }, events);
  return { state: { ...s, time: now }, events };
}

function step(state: PipeState, events: PipeEvent[]): PipeState {
  switch (state.phase) {
    case "turn":
      return state.played - state.since < PIPING.glowTime ? state : lights(state, events);
    case "flow":
      return flowed(state, events);
    case "finish":
      return cheered(state, events);
    default:
      return state;
  }
}

/** The water at the fountain: after the last yard, the cheer at once; after any other, the rest, then the next yard. */
function flowed(state: PipeState, events: PipeEvent[]): PipeState {
  const last = state.right >= state.need;
  if (state.played - state.since < flowTime(state.board) + (last ? 0 : PIPING.rest)) return state;
  if (last) {
    events.push({ type: "finish" });
    return { ...state, phase: "finish", since: state.played };
  }
  const board = dealt(state.round, state.seed, state.boards);
  events.push({ type: "ask", across: board.across, down: board.down, first: false });
  return { ...state, phase: "turn", since: state.played, board, cursor: board.from.cell, boards: state.boards + 1 };
}

function cheered(state: PipeState, events: PipeEvent[]): PipeState {
  if (state.played - state.since < PIPING.cheer) return state;
  events.push({ type: "done", passed: true });
  return { ...state, phase: "done" };
}

/** The first pipe turned the wrong way lit, unless the light is on already. */
function lights(state: PipeState, events: PipeEvent[]): PipeState {
  if (state.lit) return state;
  events.push({ type: "glow", cell: wrongPipe(state.board) });
  return { ...state, lit: true };
}

/**
 * The pipe under the cursor turned a quarter turn clockwise, unless it is a blank or a pipe is still
 * turning: such a press does nothing, and nothing is kept for later. The turn that joins the tap and the
 * fountain sends the water running to it.
 */
function turned(state: PipeState): Played {
  const cell = state.cursor;
  if (state.board.tiles[cell].kind === "blank" || state.played < state.busy) return { state, events: [] };
  const tiles = state.board.tiles.map((tile, at) => (at === cell ? { ...tile, turn: TURNS[(tile.turn + 1) % 4] } : tile));
  const board: PipeBoard = { ...state.board, tiles };
  const events: PipeEvent[] = [{ type: "turn", cell, wet: wetCells(board).length }];
  const turning: PipeState = { ...state, board, busy: state.played + PIPING.turn };
  if (!joined(board)) return { state: turning, events };
  const right = state.right + 1;
  events.push({ type: "joined", right, need: state.need });
  return { state: { ...turning, phase: "flow", since: state.played, right, lit: false }, events };
}

/**
 * An arrow or Go pressed. The arrows move the cursor a tile, never off the yard, even while a pipe turns;
 * Go turns the pipe under it. While the water runs and the fountain sprays, and during the cheer, a press
 * does nothing.
 */
export function pressPipes(state: PipeState, press: PipePress): Played {
  if (state.phase !== "turn") return { state, events: [] };
  if (press === "go") return turned(state);
  const cursor = beside(state.board, state.cursor, MOVES[press]);
  if (cursor < 0) return { state, events: [] };
  return { state: { ...state, cursor }, events: [{ type: "move", cursor }] };
}

/** A tile tapped: the cursor goes to it, and the pipe there turns as Go would turn it. A tap off the yard, or while the water runs, does nothing. */
export function tapPipes(state: PipeState, cell: number): Played {
  if (state.phase !== "turn" || !Number.isInteger(cell) || cell < 0 || cell >= state.board.tiles.length) {
    return { state, events: [] };
  }
  return turned({ ...state, cursor: cell });
}

/** How the round went: yards joined, yards needed, and whether that was all of them. */
export function pipesResult(state: PipeState): { right: number; need: number; passed: boolean } {
  return { right: state.right, need: state.need, passed: state.right >= state.need };
}

/** The tile lit while the light is on: the first pipe along the way turned the wrong way, which moves on as each is turned right; none once the yard is joined. */
export function pipeGlow(state: PipeState): number | null {
  return state.lit ? wrongPipe(state.board) : null;
}

/**
 * The button to light while a pipe is lit: the arrow that brings the cursor
 * to it, across first and then up or down, and Go once the cursor is on it.
 * None while the water runs or the round is over, when no press is taken.
 */
export function pipeLever(state: PipeState): PipePress | null {
  if (state.phase !== "turn") return null;
  const cell = pipeGlow(state);
  if (cell === null) return null;
  const { across } = state.board;
  const col = (state.cursor % across) - (cell % across);
  if (col !== 0) return col < 0 ? "right" : "left";
  const row = Math.floor(state.cursor / across) - Math.floor(cell / across);
  if (row !== 0) return row < 0 ? "down" : "up";
  return "go";
}
