/**
 * Where the games at Cogwheel City's benches are played out in the world, in
 * plain numbers: where a tile of the robots' yard and a peg of Gordon's board
 * are, which of them a finger has landed on, where Milo stands meanwhile, and
 * what the camera shows on a screen of any shape. The rules are in
 * `src/game/logic/`; what is drawn goes by both.
 */
import type { GearBoard } from "@/game/logic/gearTrain";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { GEAR_BOARD, ROBOT_YARD } from "@/game/world/city/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import type { Point3 } from "@/game/world/types";
import { carryInCabin } from "../peaks/carry";
import { LIFT } from "./roads";
import { stageOf, stageShot, type Look } from "./stage";

/** The games Milo plays standing at a bench, a board or a yard. */
export type BenchGame = "coding" | "gearing";
export const BENCHES: readonly BenchGame[] = ["coding", "gearing"];
export const isBench = (id: string): id is BenchGame => (BENCHES as readonly string[]).includes(id);

const spotOf = (): Point3 => ({ x: 0, y: 0, z: 0 });

// ---------------------------------------------------------------------------
// Robot Orders: the yard
// ---------------------------------------------------------------------------

/** How high the painted floor of the yard lies. */
export const YARD_FLOOR = terrainHeight(ROBOT_YARD.x, ROBOT_YARD.z) + LIFT.paint;

/** A place in the yard, counted in tiles from the middle of the first one, which is at the back on the left: `col` to the east, `row` to the south. */
export function tileSpot(col: number, row: number, out: Point3 = spotOf()): Point3 {
  const { x, z, tile, cols, rows } = ROBOT_YARD;
  out.x = x + (col - (cols - 1) / 2) * tile;
  out.y = YARD_FLOOR;
  out.z = z + (row - (rows - 1) / 2) * tile;
  return out;
}

// ---------------------------------------------------------------------------
// The Gear Train: the board
// ---------------------------------------------------------------------------

/** A place on Gordon's board as the rules have it, from the middle of its lower edge: `x` to the right, `y` up, and `off` in front of its face. */
export function boardSpot(x: number, y: number, off = 0.01, out: Point3 = spotOf()): Point3 {
  out.x = GEAR_BOARD.x + x;
  out.y = BASE_HEIGHT + GEAR_BOARD.foot + y;
  out.z = GEAR_BOARD.z + off;
  return out;
}

/** How far to the right of the board's middle the things stand on its frame that the first trains set going: there no words lie over them. */
export const PRIZE_X = 1.9;

/** How near to one of the child's pegs a finger has to land. */
const PEG_REACH = 0.75;

/** The peg of the child's that a finger on the board means, or -1 for none. */
export function pegAt(board: Pick<GearBoard, "pegs" | "open">, at: Point3): number {
  const [x, y] = [at.x - GEAR_BOARD.x, at.y - BASE_HEIGHT - GEAR_BOARD.foot];
  let best = -1;
  let least = PEG_REACH;
  for (const i of board.open) {
    const away = Math.hypot(board.pegs[i].x - x, board.pegs[i].y - y);
    if (away >= least) continue;
    least = away;
    best = i;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Where Milo stands, and what the camera shows
// ---------------------------------------------------------------------------

/** Where Milo stands to play, and which way he faces: beside what is played with, on the left. */
export const STAND: Readonly<Record<BenchGame, { x: number; z: number; yaw: number }>> = {
  coding: { x: ROBOT_YARD.x - 7.6, z: ROBOT_YARD.z + 3.8, yaw: 2 },
  gearing: { x: GEAR_BOARD.x - 5.5, z: GEAR_BOARD.z + 1.5, yaw: 2.2 },
};

export function carryAtBench(id: BenchGame, out: CarryRuntime): CarryRuntime {
  const spot = STAND[id];
  return carryInCabin({ x: spot.x, y: terrainHeight(spot.x, spot.z), z: spot.z, facing: spot.yaw }, out);
}

/** The way the camera looks at each: from the south, down on the yard and straight at the board. */
const LOOKS: Readonly<Record<BenchGame, Look>> = {
  coding: { yaw: Math.PI, pitch: 0.85 },
  gearing: { yaw: Math.PI, pitch: 0.07 },
};
/** How many rows of buttons each has on a phone held upright. */
const ROWS: Readonly<Record<BenchGame, 1 | 2>> = { coding: 2, gearing: 2 };

/** The corners of a box: what a view has to show, in the fewest points. */
const corners = (west: number, east: number, low: number, high: number, north: number, south: number): Point3[] =>
  [west, east].flatMap((x) => [low, high].flatMap((y) => [north, south].map((z) => ({ x, y, z }))));

/** How high over its tile a robot and the card over its head reach. */
export const ROBOT_ROOM = 2.5;

/** What each game is played with, whatever the child does: what has to be clear of all words and buttons, and what has only to be on the screen. `running` is while it runs by itself, and `turn` which turn of the round it is. */
export function benchSights(id: BenchGame, round: number, running = false, turn = 1): { played: Point3[]; also: Point3[] } {
  switch (id) {
    case "coding": {
      const { tile, cols, rows } = ROBOT_YARD;
      const [first, last] = [tileSpot(0, 0), tileSpot(cols - 1, rows - 1)];
      const half = tile / 2;
      return {
        played: [
          ...corners(first.x - half, last.x + half, YARD_FLOOR, YARD_FLOOR, first.z - half, last.z + half),
          ...corners(first.x - 0.4, last.x + 0.4, YARD_FLOOR + ROBOT_ROOM, YARD_FLOOR + ROBOT_ROOM, first.z, first.z),
        ],
        also: [],
      };
    }
    case "gearing": {
      const { width, height } = GEAR_BOARD;
      // The two or three gears that the second round begins with lie round the board's middle: they are looked at from nearer.
      if (round === 2 && turn === 0) {
        const [low, high] = [boardSpot(-2.7, height / 2 - 1.85), boardSpot(2.7, height / 2 + 1.85)];
        return { played: corners(low.x, high.x, low.y, high.y, low.z, low.z), also: [] };
      }
      const [low, high] = [boardSpot(-width / 2 - 0.1, -0.1), boardSpot(width / 2 + 0.1, height + 0.1)];
      const board = corners(low.x, high.x, low.y, high.y, low.z, low.z);
      if (round !== 1) return { played: board, also: [] };
      // What the first round's trains set going stands on top of the frame.
      const top = high.y + 1.28;
      const prize = corners(boardSpot(PRIZE_X - 0.6, 0).x, boardSpot(PRIZE_X + 0.6, 0).x, top, top, low.z, low.z);
      return running ? { played: [...board, ...prize], also: [] } : { played: board, also: prize };
    }
  }
}

/**
 * Where the camera is for a round of a game, on a screen of so many pixels.
 * On a phone held upright the words lie over the top of Gordon's board; so
 * while a train runs the camera draws back a little, and shows what it is for
 * as well.
 */
export function benchShot(id: BenchGame, round: number, width: number, height: number, out: ShotRuntime, running = false, turn = 1): ShotRuntime {
  const { played, also } = benchSights(id, round, running && width < height, turn);
  return stageShot(played, also, width / height, stageOf(width, height, ROWS[id]), LOOKS[id], out);
}
