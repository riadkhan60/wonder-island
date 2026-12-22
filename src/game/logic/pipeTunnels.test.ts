import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import {
  PIPING,
  flowTime,
  joined,
  makeBoard,
  openings,
  pipeGlow,
  pipeLever,
  pipesResult,
  pressPipes,
  startPipes,
  tapPipes,
  tickPipes,
  waterSteps,
  wetCells,
  type PipeBoard,
  type PipeEvent,
  type PipeKind,
  type PipePress,
  type PipeState,
  type PipeTile,
  type Side4,
} from "./pipeTunnels";

const FPS = 60;
const STEP = 1 / FPS;
const TURNS = [0, 1, 2, 3] as const;

interface Played {
  state: PipeState;
  events: PipeEvent[];
}

/** Lets the game run on, a frame at a time. */
function run(from: PipeState, seconds: number): Played {
  let state = from;
  const events: PipeEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickPipes(state, from.time + frame * STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** Lets the game run on until it tells of `type`, and no further. */
function until(from: PipeState, type: PipeEvent["type"], most = 60): Played {
  let state = from;
  const events: PipeEvent[] = [];
  for (let frame = 0; !events.some((event) => event.type === type); frame++) {
    if (frame > most * FPS) throw new Error(`the game never tells of ${type}`);
    const tick = tickPipes(state, state.time + STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

const of = <T extends PipeEvent["type"]>(events: readonly PipeEvent[], type: T) =>
  events.filter((event): event is Extract<PipeEvent, { type: T }> => event.type === type);

/** A game that has just begun: the first board asked for, and nothing pressed. */
const begun = (round = 1, seed = 7): PipeState => tickPipes(startPipes(round, seed, 0), STEP).state;

const pipe = (kind: PipeKind, turn: PipeTile["turn"] = 0): PipeTile => ({ kind, turn });

/** A 3×2 yard with its path along the top row and the middle pipe turned across it; below, a corner, a tee and a blank. */
const yard: PipeBoard = {
  across: 3,
  down: 2,
  tiles: [pipe("straight", 1), pipe("straight", 0), pipe("straight", 1), pipe("corner"), pipe("tee"), pipe("blank")],
  from: { cell: 0, side: 3 },
  to: { cell: 2, side: 1 },
  path: [0, 1, 2],
};

/** A board with some of its tiles changed. */
const withTiles = (board: PipeBoard, changes: Partial<Record<number, PipeTile>>): PipeBoard => ({
  ...board,
  tiles: board.tiles.map((tile, cell) => changes[cell] ?? tile),
});

/** A game just begun, playing the given board. */
const playing = (board: PipeBoard): PipeState => ({ ...begun(), board, cursor: board.from.cell });

const rowOf = (board: PipeBoard, cell: number) => Math.floor(cell / board.across);

/** The cells beside a cell, never past the board's edges. */
function beside(board: PipeBoard, cell: number): number[] {
  const col = cell % board.across;
  const row = rowOf(board, cell);
  const cells: number[] = [];
  if (row > 0) cells.push(cell - board.across);
  if (col < board.across - 1) cells.push(cell + 1);
  if (row < board.down - 1) cells.push(cell + board.across);
  if (col > 0) cells.push(cell - 1);
  return cells;
}

/** The side of a cell that faces the cell beside it. */
function facing(board: PipeBoard, cell: number, next: number): Side4 {
  if (next === cell - board.across) return 0;
  if (next === cell + 1) return 1;
  return next === cell + board.across ? 2 : 3;
}

/** The two sides the path's `i`th pipe must open on to carry the water along: where it comes in, and where it goes on. */
function ends(board: PipeBoard, i: number): [Side4, Side4] {
  const cell = board.path[i];
  const into = i === 0 ? board.from.side : facing(board, cell, board.path[i - 1]);
  const out = i === board.path.length - 1 ? board.to.side : facing(board, cell, board.path[i + 1]);
  return [into, out];
}

const carries = (tile: PipeTile, [into, out]: [Side4, Side4]) =>
  openings(tile).includes(into) && openings(tile).includes(out);

/** The board with every pipe on its path turned to carry the water along, where one can be. */
function solved(board: PipeBoard): PipeBoard {
  return {
    ...board,
    tiles: board.tiles.map((tile, cell) => {
      const i = board.path.indexOf(cell);
      if (i < 0) return tile;
      const turn = TURNS.find((t) => carries({ ...tile, turn: t }, ends(board, i)));
      return turn === undefined ? tile : { ...tile, turn };
    }),
  };
}

/** The first pipe along the path, from the tap, that does not carry the water along. */
const firstWrong = (board: PipeBoard) => board.path.find((cell, i) => !carries(board.tiles[cell], ends(board, i)));

const wrongCount = (board: PipeBoard) => board.path.filter((cell, i) => !carries(board.tiles[cell], ends(board, i))).length;

/** Waits for a turning pipe to stop, then taps the cell. */
function tapAt(from: PipeState, cell: number): Played {
  const waited = from.played < from.busy ? run(from, from.busy - from.played + STEP) : { state: from, events: [] };
  const tap = tapPipes(waited.state, cell);
  return { state: tap.state, events: [...waited.events, ...tap.events] };
}

/** Taps a pipe on the path round until it carries the water along. */
function turnRight(from: PipeState, cell: number): Played {
  let state = from;
  const events: PipeEvent[] = [];
  const i = from.board.path.indexOf(cell);
  for (let taps = 0; !carries(state.board.tiles[cell], ends(state.board, i)); taps++) {
    if (taps > 3) throw new Error("the pipe never carries the water along");
    const tap = tapAt(state, cell);
    state = tap.state;
    events.push(...tap.events);
  }
  return { state, events };
}

/** Turns the first wrong pipe along the path right, again and again, until the board joins. */
function solve(from: PipeState): Played {
  let state = from;
  const events: PipeEvent[] = [];
  for (let pipes = 0; state.phase === "turn"; pipes++) {
    const cell = firstWrong(state.board);
    if (pipes > state.board.path.length || cell === undefined) throw new Error("the board never joins");
    const turned = turnRight(state, cell);
    state = turned.state;
    events.push(...turned.events);
  }
  return { state, events };
}

/** The water left to run and the rest, until the next board, or the cheer once the last board is joined. */
function flowOn(from: PipeState): Played {
  let state = from;
  const events: PipeEvent[] = [];
  for (let frame = 0; state.phase === "flow"; frame++) {
    if (frame > 10 * FPS) throw new Error("the water never stops");
    const tick = tickPipes(state, state.time + STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** A whole round played, every board joined, to the start of the cheer. */
function playRound(round: number, seed: number): Played {
  let state = begun(round, seed);
  const events: PipeEvent[] = [];
  for (let boards = 0; state.phase === "turn"; boards++) {
    if (boards > 5) throw new Error("the round never ends");
    const solving = solve(state);
    const flowing = flowOn(solving.state);
    state = flowing.state;
    events.push(...solving.events, ...flowing.events);
  }
  return { state, events };
}

/** Every board of a round as it was dealt, the round played through. */
function boardsOf(round: number, seed: number): PipeBoard[] {
  let state = begun(round, seed);
  const boards = [state.board];
  for (let n = 0; state.phase === "turn"; n++) {
    if (n > 5) throw new Error("the round never ends");
    state = flowOn(solve(state).state).state;
    if (state.phase === "turn") boards.push(state.board);
  }
  return boards;
}

function seedWhere(test: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 500; seed++) if (test(seed)) return seed;
  throw new Error("no seed found");
}

describe("Pipe Tunnels", () => {
  it("starts with the cursor at the tap and asks for the first board once", () => {
    const state = startPipes(2, 7, 3);
    expect(state).toMatchObject({
      phase: "turn",
      round: 2,
      seed: 7,
      time: 3,
      played: 0,
      since: 0,
      busy: 0,
      boards: 1,
      right: 0,
      need: 3,
      said: false,
      lit: false,
    });
    expect(state.board).toEqual(makeBoard(3, 3, createRng(7)));
    expect(state.cursor).toBe(state.board.from.cell);
    expect(pipeGlow(state)).toBeNull();
    expect(pipesResult(state)).toEqual({ right: 0, need: 3, passed: false });
    const first = tickPipes(state, 3 + STEP);
    expect(first.events).toEqual([{ type: "ask", across: 3, down: 3, first: true }]);
    expect(first.state.said).toBe(true);
    expect(run(first.state, 2).events).toEqual([]);
    expect(startPipes(0, 7, 0)).toMatchObject({ round: 1, need: 3 });
    expect(startPipes(9, 7, 0)).toMatchObject({ round: 3, need: 2 });
    const starts = Array.from({ length: 20 }, (_, i) => startPipes(3, i + 1, 0));
    for (const start of starts) expect(start.cursor).toBe(start.board.from.cell);
    expect(new Set(starts.map((start) => start.cursor)).size).toBeGreaterThan(1);
  });

  it("opens each kind of pipe on its own sides, turned clockwise a quarter at a time", () => {
    expect(TURNS.map((turn) => openings(pipe("straight", turn)))).toEqual([[0, 2], [1, 3], [0, 2], [1, 3]]);
    expect(TURNS.map((turn) => openings(pipe("corner", turn)))).toEqual([[0, 1], [1, 2], [2, 3], [0, 3]]);
    expect(TURNS.map((turn) => openings(pipe("tee", turn)))).toEqual([[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]]);
    expect(TURNS.map((turn) => openings(pipe("blank", turn)))).toEqual([[], [], [], []]);
  });

  it("makes a board with one path of pipes from the tap to the fountain, every path tile able to carry water along it once turned right", () => {
    for (const { across, down } of PIPING.rounds) {
      for (let seed = 1; seed <= 60; seed++) {
        const board = makeBoard(across, down, createRng(seed));
        expect(board).toMatchObject({ across, down });
        expect(board.tiles).toHaveLength(across * down);
        expect(board.from).toEqual({ cell: rowOf(board, board.from.cell) * across, side: 3 });
        expect(board.to).toEqual({ cell: rowOf(board, board.to.cell) * across + across - 1, side: 1 });
        expect(board.to.cell).toBeLessThan(across * down);
        expect(board.path[0]).toBe(board.from.cell);
        expect(board.path[board.path.length - 1]).toBe(board.to.cell);
        expect(new Set(board.path).size).toBe(board.path.length);
        board.path.forEach((cell, i) => {
          if (i > 0) expect(beside(board, cell)).toContain(board.path[i - 1]);
          expect(["straight", "corner"]).toContain(board.tiles[cell].kind);
        });
        const fixed = solved(board);
        expect(firstWrong(fixed)).toBeUndefined();
        expect(joined(fixed)).toBe(true);
        expect(wetCells(fixed)).toEqual(expect.arrayContaining([...board.path]));
      }
    }
  });

  it("lays the path the shortest way or one detour longer, by more than one way between any two rows, and fills the rest with blanks, corners and tees, every tile turned at random", () => {
    for (const { across, down } of PIPING.rounds) {
      const detours = new Set<number>();
      const rows = new Map<string, Set<string>>();
      const pipes = new Set<PipeKind>();
      const fills = new Set<PipeKind>();
      const pipeTurns = new Set<number>();
      const fillTurns = new Set<number>();
      for (let seed = 1; seed <= 200; seed++) {
        const board = makeBoard(across, down, createRng(seed));
        const from = rowOf(board, board.from.cell);
        const to = rowOf(board, board.to.cell);
        detours.add(board.path.length - (across + Math.abs(to - from)));
        const key = `${from} to ${to}`;
        rows.set(key, (rows.get(key) ?? new Set<string>()).add(board.path.join(" ")));
        board.tiles.forEach((tile, cell) => {
          (board.path.includes(cell) ? pipes : fills).add(tile.kind);
          (board.path.includes(cell) ? pipeTurns : fillTurns).add(tile.turn);
        });
      }
      expect([...detours].sort()).toEqual([0, 2]);
      expect(rows.size).toBe(down * down);
      for (const found of rows.values()) expect(found.size).toBeGreaterThan(1);
      expect(pipeTurns.size).toBe(4);
      expect(fillTurns.size).toBe(4);
      expect([...pipes].sort()).toEqual(["corner", "straight"]);
      expect([...fills].sort()).toEqual(["blank", "corner", "tee"]);
    }
  });

  it("never deals a board that is already joined", () => {
    for (const { across, down } of PIPING.rounds) {
      for (let seed = 1; seed <= 300; seed++) expect(joined(makeBoard(across, down, createRng(seed)))).toBe(false);
    }
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 10; seed++) for (const board of boardsOf(round, seed)) expect(joined(board)).toBe(false);
    }
  });

  it("turns a pipe a quarter turn clockwise for each tap", () => {
    let state = playing(yard);
    for (let tap = 1; tap <= 4; tap++) {
      const turned = tapAt(state, 3);
      expect(turned.events).toEqual([{ type: "turn", cell: 3, wet: 1 }]);
      expect(turned.state.board.tiles[3]).toEqual(pipe("corner", (tap % 4) as PipeTile["turn"]));
      expect(openings(turned.state.board.tiles[3])).toEqual(
        openings(state.board.tiles[3])
          .map((side) => (side + 1) % 4)
          .sort(),
      );
      expect(turned.state.board.tiles.filter((_, cell) => cell !== 3)).toEqual(yard.tiles.filter((_, cell) => cell !== 3));
      expect(turned.state.cursor).toBe(3);
      state = turned.state;
    }
    expect(state.board.tiles).toEqual(yard.tiles);
    for (const kind of ["straight", "corner", "tee"] as const) {
      for (const turn of TURNS) {
        expect(openings(pipe(kind, ((turn + 1) % 4) as PipeTile["turn"]))).toEqual(
          openings(pipe(kind, turn))
            .map((side) => (side + 1) % 4)
            .sort(),
        );
      }
    }
  });

  it("lets water run as far as the pipes are joined, and counts the wet tiles", () => {
    expect(wetCells(yard)).toEqual([0]);
    expect(joined(yard)).toBe(false);
    expect(wetCells(withTiles(yard, { 0: pipe("straight", 0) }))).toEqual([]);
    const through = withTiles(yard, { 1: pipe("straight", 1) });
    expect(wetCells(through)).toEqual([0, 1, 2]);
    expect(joined(through)).toBe(true);
    expect(wetCells(withTiles(through, { 2: pipe("straight", 0) }))).toEqual([0, 1]);
    const blind = withTiles(through, { 2: pipe("corner", 2) });
    expect(wetCells(blind)).toEqual([0, 1, 2]);
    expect(joined(blind)).toBe(false);
    const branch = withTiles(yard, { 1: pipe("tee", 0), 4: pipe("corner", 0) });
    expect(wetCells(branch)).toEqual([0, 1, 2, 4]);
    expect(joined(branch)).toBe(true);
    // every turn tells how many tiles are wet after it
    expect(pressPipes({ ...playing(yard), cursor: 1 }, "go").events[0]).toEqual({ type: "turn", cell: 1, wet: 3 });
    expect(tapPipes(playing(yard), 0).events).toEqual([{ type: "turn", cell: 0, wet: 0 }]);
  });

  it("runs the water to the fountain a tile every 0.3 seconds once they are joined", () => {
    const through = withTiles(yard, { 1: pipe("straight", 1) });
    expect(flowTime(through)).toBeCloseTo(3 * PIPING.flow, 9);
    expect(flowTime(withTiles(yard, { 1: pipe("tee", 0), 4: pipe("corner", 0) }))).toBeCloseTo(3 * PIPING.flow, 9);
    const around = withTiles(yard, { 0: pipe("corner", 2), 3: pipe("corner", 0), 4: pipe("corner", 3), 1: pipe("corner", 1) });
    expect(wetCells(around)).toEqual([0, 3, 4, 1, 2]);
    expect(joined(around)).toBe(true);
    expect(flowTime(around)).toBeCloseTo(5 * PIPING.flow, 9);
    expect(flowTime(yard)).toBe(0);
    expect(flowTime(withTiles(through, { 2: pipe("corner", 2) }))).toBe(0);
  });

  it("fills the fountain when the path is joined, rests, then deals the next board", () => {
    const solving = solve(begun(1, 7));
    expect(solving.events.slice(-2)).toEqual([
      { type: "turn", cell: expect.any(Number), wet: wetCells(solving.state.board).length },
      { type: "joined", right: 1, need: 3 },
    ]);
    expect(of(solving.events, "joined")).toHaveLength(1);
    const flowing = solving.state;
    expect(flowing).toMatchObject({ phase: "flow", right: 1, boards: 1, lit: false });
    expect(flowing.since).toBe(flowing.played);
    expect(joined(flowing.board)).toBe(true);
    const resting = run(flowing, flowTime(flowing.board) + PIPING.rest - 0.05);
    expect(resting.events).toEqual([]);
    expect(resting.state.phase).toBe("flow");
    expect(resting.state.board).toEqual(flowing.board);
    const next = until(resting.state, "ask", 0.1);
    expect(next.events).toEqual([{ type: "ask", across: 3, down: 2, first: false }]);
    expect(next.state).toMatchObject({ phase: "turn", boards: 2, right: 1, lit: false });
    expect(next.state.since).toBe(next.state.played);
    expect(next.state.board).toEqual(makeBoard(3, 2, createRng(7 + 7919)));
    expect(next.state.cursor).toBe(next.state.board.from.cell);
  });

  it("moves the cursor with the arrows, never off the board, and turns the pipe under it with Go", () => {
    const state = playing(yard);
    expect(state.cursor).toBe(0);
    const moves: [PipePress, number | null][] = [
      ["left", null],
      ["up", null],
      ["right", 1],
      ["right", 2],
      ["right", null],
      ["down", 5],
      ["down", null],
      ["left", 4],
      ["left", 3],
      ["left", null],
      ["up", 0],
    ];
    let moving = state;
    for (const [press, cursor] of moves) {
      const step = pressPipes(moving, press);
      if (cursor === null) {
        expect(step).toEqual({ state: moving, events: [] });
        continue;
      }
      expect(step.events).toEqual([{ type: "move", cursor }]);
      expect(step.state).toEqual({ ...moving, cursor });
      moving = step.state;
    }
    const atCorner = pressPipes(pressPipes(state, "down").state, "go");
    expect(atCorner.events).toEqual([{ type: "turn", cell: 3, wet: 1 }]);
    expect(atCorner.state.board.tiles).toEqual(withTiles(yard, { 3: pipe("corner", 1) }).tiles);
    const atBlank = { ...state, cursor: 5 };
    expect(pressPipes(atBlank, "go")).toEqual({ state: atBlank, events: [] });
    // a tap moves the cursor to the tile tapped; off the board, it does nothing
    const tapped = tapPipes(state, 4);
    expect(tapped.events).toEqual([{ type: "turn", cell: 4, wet: 1 }]);
    expect(tapped.state.cursor).toBe(4);
    expect(tapPipes(state, 5)).toEqual({ state: { ...state, cursor: 5 }, events: [] });
    for (const cell of [-1, 6, 1.5, Number.NaN]) expect(tapPipes(state, cell)).toEqual({ state, events: [] });
  });

  it("ignores taps while water is flowing", () => {
    const flowing = tapPipes(playing(yard), 1);
    expect(flowing.events).toEqual([
      { type: "turn", cell: 1, wet: 3 },
      { type: "joined", right: 1, need: 3 },
    ]);
    let state = flowing.state;
    for (let moment = 0; moment < 3; moment++) {
      expect(state.phase).toBe("flow");
      for (const press of ["left", "right", "up", "down", "go"] as const) {
        expect(pressPipes(state, press)).toEqual({ state, events: [] });
      }
      for (let cell = 0; cell < 6; cell++) expect(tapPipes(state, cell)).toEqual({ state, events: [] });
      state = run(state, 0.3).state;
    }
    // nor while a pipe is still turning, and nothing is saved for later; the arrows still move the cursor
    const once = tapPipes(playing(yard), 3);
    expect(tapPipes(once.state, 3)).toEqual({ state: once.state, events: [] });
    const turning = run(once.state, PIPING.turn - 0.05).state;
    expect(tapPipes(turning, 4).events).toEqual([]);
    expect(tapPipes(turning, 4).state.board).toEqual(once.state.board);
    expect(pressPipes(turning, "go")).toEqual({ state: turning, events: [] });
    expect(pressPipes(turning, "right").events).toEqual([{ type: "move", cursor: 4 }]);
    const still = run(once.state, PIPING.turn + 0.05).state;
    expect(still.board).toEqual(once.state.board);
    expect(tapPipes(still, 3).events).toEqual([{ type: "turn", cell: 3, wet: 1 }]);
  });

  it("deals 3×2 boards, then 3×3, then 4×4", () => {
    const sizes = [
      { across: 3, down: 2, boards: 3 },
      { across: 3, down: 3, boards: 3 },
      { across: 4, down: 4, boards: 2 },
    ];
    sizes.forEach(({ across, down, boards }, i) => {
      const round = i + 1;
      expect(startPipes(round, 1, 0)).toMatchObject({ round, need: boards });
      for (let seed = 1; seed <= 5; seed++) {
        let state = begun(round, seed);
        let dealt = 0;
        while (state.phase === "turn") {
          if (dealt >= boards) throw new Error("the round deals too many yards");
          dealt += 1;
          expect(state.board).toMatchObject({ across, down });
          expect(state.cursor).toBe(state.board.from.cell);
          expect(state.boards).toBe(dealt);
          state = flowOn(solve(state).state).state;
        }
        expect(dealt).toBe(boards);
      }
    });
    expect(startPipes(0, 1, 0).board).toMatchObject({ across: 3, down: 2 });
    expect(startPipes(4, 1, 0).board).toMatchObject({ across: 4, down: 4 });
  });

  it("lights a path pipe that is turned the wrong way after forty seconds", () => {
    const seed = seedWhere((s) => wrongCount(begun(2, s).board) >= 2);
    let state = begun(2, seed);
    // presses do not put the light off: the cursor moved every ten seconds
    const quiet: PipeEvent[] = [];
    for (const press of ["right", "left", "right"] as const) {
      const waited = run(state, 10);
      quiet.push(...waited.events);
      const moved = pressPipes(waited.state, press);
      expect(moved.events).toHaveLength(1);
      state = moved.state;
    }
    // nor does a turn: the first wrong pipe tapped once, five seconds before the light
    const waited = run(state, 5);
    const wrongBefore = firstWrong(waited.state.board);
    if (wrongBefore === undefined) throw new Error("no pipe is turned the wrong way");
    const tapped = tapPipes(waited.state, wrongBefore);
    expect(of(tapped.events, "turn")).toHaveLength(1);
    expect(tapped.state.phase).toBe("turn");
    quiet.push(...waited.events);
    const early = run(tapped.state, PIPING.glowTime - 35 - 0.1);
    expect([...quiet, ...early.events]).toEqual([]);
    expect(pipeGlow(early.state)).toBeNull();
    const lit = run(early.state, 0.2);
    const wrong = firstWrong(lit.state.board);
    if (wrong === undefined) throw new Error("no pipe is turned the wrong way");
    expect(lit.events).toEqual([{ type: "glow", cell: wrong }]);
    expect(lit.state.lit).toBe(true);
    expect(pipeGlow(lit.state)).toBe(wrong);
    // turned right, that pipe hands the light on to the next wrong one along, with nothing more said
    const fixed = turnRight(lit.state, wrong);
    expect(fixed.state.phase).toBe("turn");
    expect(of(fixed.events, "glow")).toEqual([]);
    expect(pipeGlow(fixed.state)).toBe(firstWrong(fixed.state.board));
    expect(pipeGlow(fixed.state)).not.toBe(wrong);
    const later = run(fixed.state, 60);
    expect(of(later.events, "glow")).toEqual([]);
    const done = solve(later.state);
    expect(done.state.lit).toBe(false);
    expect(pipeGlow(done.state)).toBeNull();
    // the next board's light comes forty seconds after that board is dealt
    const next = until(done.state, "ask", 10);
    const quietAgain = run(next.state, PIPING.glowTime - 0.1);
    expect(of(quietAgain.events, "glow")).toEqual([]);
    const litAgain = run(quietAgain.state, 0.2);
    expect(litAgain.events).toEqual([{ type: "glow", cell: firstWrong(litAgain.state.board) }]);
    // on every yard, the light is on the first pipe along the way that is turned wrong
    for (const round of [1, 2, 3]) {
      for (let s = 1; s <= 30; s++) {
        const glowing = run(begun(round, s), PIPING.glowTime + 0.1);
        expect(glowing.events).toEqual([{ type: "glow", cell: firstWrong(glowing.state.board) }]);
      }
    }
  });

  it("finishes after the round's last board", () => {
    const round = playRound(1, 9);
    expect(of(round.events, "joined").map((event) => event.right)).toEqual([1, 2, 3]);
    expect(of(round.events, "ask")).toEqual([
      { type: "ask", across: 3, down: 2, first: false },
      { type: "ask", across: 3, down: 2, first: false },
    ]);
    expect(round.events.slice(-1)).toEqual([{ type: "finish" }]);
    // the last board: the cheer starts when the water reaches the fountain, with no rest before it
    const first = flowOn(solve(begun(3, 4)).state).state;
    const last = solve(first);
    expect(of(last.events, "joined")).toEqual([{ type: "joined", right: 2, need: 2 }]);
    const fill = flowTime(last.state.board);
    const running = run(last.state, fill - 0.05);
    expect(running.events).toEqual([]);
    const finishing = until(running.state, "finish", 1);
    expect(finishing.events).toEqual([{ type: "finish" }]);
    expect(finishing.state).toMatchObject({ phase: "finish", right: 2 });
    expect(finishing.state.since).toBe(finishing.state.played);
    expect(finishing.state.played - last.state.played).toBeLessThan(fill + 0.05);
    for (const press of ["left", "right", "up", "down", "go"] as const) {
      expect(pressPipes(finishing.state, press)).toEqual({ state: finishing.state, events: [] });
    }
    const cheering = run(finishing.state, PIPING.cheer - 0.05);
    expect(cheering.events).toEqual([]);
    const ended = until(cheering.state, "done", 1);
    expect(ended.events).toEqual([{ type: "done", passed: true }]);
    expect(ended.state.phase).toBe("done");
    expect(pipesResult(ended.state)).toEqual({ right: 2, need: 2, passed: true });
    expect(run(ended.state, 10).events).toEqual([]);
    for (const press of ["left", "right", "up", "down", "go"] as const) {
      expect(pressPipes(ended.state, press)).toEqual({ state: ended.state, events: [] });
    }
    expect(tapPipes(ended.state, 0)).toEqual({ state: ended.state, events: [] });
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const state = begun();
    const after = tickPipes(state, state.time + 60).state;
    expect(after.played).toBeCloseTo(state.played + 0.1, 9);
    expect(after.time).toBe(state.time + 60);
    const back = tickPipes(after, after.time - 5);
    expect(back.events).toEqual([]);
    expect(back.state.played).toBe(after.played);
    expect(tickPipes(startPipes(1, 7, 500), 500 + STEP).state.played).toBeCloseTo(STEP, 9);
  });

  it("deals the same boards from the same seed", () => {
    for (const round of [1, 2, 3]) {
      expect(boardsOf(round, 11)).toEqual(boardsOf(round, 11));
      expect(boardsOf(round, 11)).not.toEqual(boardsOf(round, 12));
      const { across, down, boards } = PIPING.rounds[round - 1];
      const each = Array.from({ length: boards }, (_, n) => makeBoard(across, down, createRng(11 + n * 7919)));
      expect(boardsOf(round, 11)).toEqual(each);
    }
    expect(makeBoard(4, 4, createRng(3))).toEqual(makeBoard(4, 4, createRng(3)));
  });
});

describe("how far the water has to run", () => {
  it("counts the tiles the water runs through to reach each one, and nothing where it never comes", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const { across, down } of PIPING.rounds) {
        const board = makeBoard(across, down, createRng(seed));
        const steps = waterSteps(board);
        expect(steps).toHaveLength(across * down);
        const wetNow = wetCells(board);
        // Every wet tile has a count, and no dry one has.
        steps.forEach((count, cell) => expect(count > 0).toBe(wetNow.includes(cell)));
        // The tap's tile is the first, when the water gets in at all; and the tiles are reached in the order of their counts.
        if (wetNow.length > 0) expect(steps[board.from.cell]).toBe(1);
        for (let i = 1; i < wetNow.length; i++) expect(steps[wetNow[i]]).toBeGreaterThanOrEqual(steps[wetNow[i - 1]]);
        // The water takes a `flow` for each tile on the way to the fountain.
        if (joined(board)) expect(flowTime(board)).toBeCloseTo(PIPING.flow * steps[board.to.cell], 9);
      }
    }
  });
});

describe("the button lit to help in the pipe yard", () => {
  /** A yard with its light on, as after forty seconds. */
  const lit = (round: number, seed = 7): PipeState => ({ ...tickPipes(startPipes(round, seed, 0), STEP).state, lit: true });

  it("is none until the light is on", () => {
    expect(pipeLever(tickPipes(startPipes(1, 7, 0), STEP).state)).toBeNull();
  });

  it("leads the cursor to the lit pipe, across first and then up or down, and lights Go once it is there", () => {
    for (const round of [1, 2, 3]) {
      const yard = lit(round);
      const cell = pipeGlow(yard);
      if (cell === null) throw new Error("no pipe is lit");
      const { across, tiles } = yard.board;
      for (let cursor = 0; cursor < tiles.length; cursor++) {
        const col = (cursor % across) - (cell % across);
        const row = Math.floor(cursor / across) - Math.floor(cell / across);
        const want = col < 0 ? "right" : col > 0 ? "left" : row < 0 ? "down" : row > 0 ? "up" : "go";
        expect(pipeLever({ ...yard, cursor }), `round ${round}, cursor on ${cursor}`).toBe(want);
      }
    }
  });

  it("gets the cursor to the lit pipe by following the lit button, and never off the yard", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let yard = lit(3, seed);
      const cell = pipeGlow(yard);
      for (let presses = 0; yard.cursor !== cell; presses++) {
        if (presses > 8) throw new Error("the lit button never gets there");
        const lever = pipeLever(yard);
        if (lever === null || lever === "go") throw new Error("no way is lit");
        const moved = pressPipes(yard, lever).state;
        expect(moved.cursor, `seed ${seed}`).not.toBe(yard.cursor);
        yard = moved;
      }
      expect(pipeLever(yard)).toBe("go");
    }
  });

  it("is none while the water runs, and once the round is over", () => {
    const yard = lit(1);
    expect(pipeLever({ ...yard, phase: "flow" })).toBeNull();
    expect(pipeLever({ ...yard, phase: "finish" })).toBeNull();
  });
});
