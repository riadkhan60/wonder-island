/**
 * Where the games at Cogwheel City's benches are played out in the world, in
 * plain numbers: where a tile of the robots' yard, a peg of Gordon's board or
 * a spot of Iris's court is, which of them a finger has landed on, where Milo
 * stands meanwhile, and what the camera shows on a screen of any shape. The
 * rules are in `src/game/logic/`; what is drawn goes by both.
 */
import type { BeamBoard } from "@/game/logic/beamCourt";
import { WIRE_EDGES, WIRE_NODES, type SparkBoard } from "@/game/logic/brightSparks";
import type { GearBoard } from "@/game/logic/gearTrain";
import { SORTING, type SortSeen, type SortState } from "@/game/logic/sortMachine";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { BEAM_COURT, GEAR_BOARD, ROBOT_YARD, SORT_BELT, SPARK_BOARD, SWITCH_SITE } from "@/game/world/city/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import { lerp } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { carryInCabin } from "../peaks/carry";
import { LIFT } from "./roads";
import { stageOf, stageShot, type Look } from "./stage";

/** The games Milo plays standing at a bench, a board or a yard. */
export type BenchGame = "coding" | "gearing" | "wiring" | "beaming" | "sifting";
export const BENCHES: readonly BenchGame[] = ["coding", "gearing", "wiring", "beaming", "sifting"];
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

/** A place on an upright board as the rules have it, from the middle of its lower edge: `x` to the right, `y` up, and `off` in front of its face. */
function onBoard(site: { x: number; z: number; foot: number }, x: number, y: number, off: number, out: Point3): Point3 {
  out.x = site.x + x;
  out.y = BASE_HEIGHT + site.foot + y;
  out.z = site.z + off;
  return out;
}
/** A place on Gordon's board. */
export const boardSpot = (x: number, y: number, off = 0.01, out: Point3 = spotOf()): Point3 => onBoard(GEAR_BOARD, x, y, off, out);

/** How far to the right of the board's middle the things stand on its frame that the first trains set going: there no words lie over them. */
export const PRIZE_X = 1.9;

/** How near to one of the child's pegs or places a finger has to land. */
const PEG_REACH = 0.75;

/** The peg that a finger on the board means: the nearest of the child's, or where none is near the first of all, 0, which the handle is on; and -1 for none. */
export function pegAt(board: Pick<GearBoard, "pegs" | "open">, at: Point3): number {
  const [x, y] = [at.x - GEAR_BOARD.x, at.y - BASE_HEIGHT - GEAR_BOARD.foot];
  const far = (i: number) => Math.hypot(board.pegs[i].x - x, board.pegs[i].y - y);
  let best = -1;
  let least = PEG_REACH;
  for (const i of board.open) {
    const away = far(i);
    if (away >= least) continue;
    least = away;
    best = i;
  }
  return best < 0 && far(0) < PEG_REACH ? 0 : best;
}

// ---------------------------------------------------------------------------
// Bright Sparks: the board and the big switch
// ---------------------------------------------------------------------------

/** A place on Greta's board; the leaf with the big switch goes on beyond its right edge. */
export const sparkSpot = (x: number, y: number, off = 0.01, out: Point3 = spotOf()): Point3 => onBoard(SPARK_BOARD, x, y, off, out);

/** The middle of a stretch between two knots, and whether it goes upwards. */
export function wireMiddle(edge: number): { x: number; y: number; up: boolean } {
  const [a, b] = [WIRE_NODES[WIRE_EDGES[edge][0]], WIRE_NODES[WIRE_EDGES[edge][1]]];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, up: a.x === b.x };
}

/**
 * The big switch, in the board's own measures: what its lever turns on, and
 * how far from upright it stands, over to the left while it is off and to the
 * right while it is on; and over it the pictures of what is to light, one
 * above the other, by the height of their middles and how big they are.
 */
export const SWITCH = { x: SWITCH_SITE.x - SPARK_BOARD.x, y: 0.72, swing: 0.72, goals: [3.35, 2.42], goal: 0.42 } as const;

/** How high up the leaf the big switch reaches for a finger: over its lever's knob, and under the pictures of what is to light. */
const SWITCH_REACH = 1.9;

/** The place of the child's that a finger on the board means, or the one after the last for the big switch beside it; and -1 for none. */
export function gapAt(board: Pick<SparkBoard, "places">, at: Point3): number {
  const [x, y] = [at.x - SPARK_BOARD.x, at.y - BASE_HEIGHT - SPARK_BOARD.foot];
  if (Math.abs(x - SWITCH.x) < SWITCH_SITE.width / 2 + 0.16) return y < SWITCH_REACH ? board.places.length : -1;
  let best = -1;
  let least = PEG_REACH;
  board.places.forEach((edge, i) => {
    const middle = wireMiddle(edge);
    const away = Math.hypot(middle.x - x, middle.y - y);
    if (away >= least) return;
    least = away;
    best = i;
  });
  return best;
}

// ---------------------------------------------------------------------------
// Bounce the Beam: the court
// ---------------------------------------------------------------------------

/** How high the painted floor of the court lies. */
export const COURT_FLOOR = terrainHeight(BEAM_COURT.x, BEAM_COURT.z) + LIFT.paint;

/** A place in the court as the rules have it, from its middle: `x` to the east, `z` to the south, and `up` over its floor. */
export function courtSpot(x: number, z: number, up = 0, out: Point3 = spotOf()): Point3 {
  out.x = BEAM_COURT.x + x;
  out.y = COURT_FLOOR + up;
  out.z = BEAM_COURT.z + z;
  return out;
}

/** How near to a mirror a finger has to land. No two of them stand closer to each other than twice as far, but for a little. */
const MIRROR_REACH = 1.6;

/** The mirror that a finger in the court means, or -1 for none. */
export function mirrorAt(board: Pick<BeamBoard, "mirrors">, at: Point3): number {
  let best = -1;
  let least = MIRROR_REACH;
  board.mirrors.forEach((mirror, i) => {
    const away = Math.hypot(BEAM_COURT.x + mirror.x - at.x, BEAM_COURT.z + mirror.z - at.z);
    if (away >= least) return;
    least = away;
    best = i;
  });
  return best;
}

// ---------------------------------------------------------------------------
// The Sorting Machine: the belt, the two boxes behind it, and the lever
// ---------------------------------------------------------------------------

/** How big across a thing on the belt is: a big one and a small one, always as big as they are, wherever they stand. */
export const TOY_SIZE = { big: 0.72, small: 0.42 } as const;

/**
 * Pascal's machine as one sees it from the south, measured from the ground
 * under its gate: how far `out` to either side something is, how high `up`,
 * and how far `back` from the middle of the belt. The belt runs along the
 * front, so that what is to be sorted is nearest to the child; behind it
 * stand the two boxes, with the machine's own face between them, and behind
 * the left one the sign with the rule; and before that one stands the lever.
 */
export const SORTER = {
  belt: { up: SORT_BELT.height, apart: 0.95, half: 0.45 },
  /** The boxes: how far out their middles are, how wide they are to either side of that, where they begin and end, the two rows in them, the front one first, and how far to either side of the middle the two places of a row are. */
  box: { out: 1.32, half: 0.88, front: 0.6, end: 2.28, rows: [{ up: 0.74, back: 1.05 }, { up: 0.88, back: 1.85 }], beside: 0.42 },
  /** The middle of the sign, and half of how wide and how high it is. */
  sign: { out: 1.32, up: 1.84, back: 2.42, half: 0.88, high: 0.54 },
  /** What the lever turns on, how long it is, and how far over it goes to either side. */
  lever: { out: 1.36, up: 0.6, long: 0.58, swing: 0.62 },
  /** The middle between the machine's two eyes. */
  face: { up: 1.52, back: 0.98, apart: 0.17 },
  /** The upright sheet of air that is tapped. */
  tap: 0.7,
} as const;

/** A place at the machine. */
export function sorterSpot(out: number, up: number, back: number, spot: Point3 = spotOf()): Point3 {
  spot.x = SORT_BELT.gate + out;
  spot.y = BASE_HEIGHT + up;
  spot.z = SORT_BELT.z - back;
  return spot;
}

/** How many places there are in a box: two rows of two. */
export const BOX_PLACES = SORTER.box.rows.length * 2;

/** A place in a box, over from its middle and up and back as everything here. The back is filled first, and the far side before the near one, so that nothing has to climb over what is there already. */
function boxPlace(place: number) {
  const { out, rows, beside } = SORTER.box;
  const at = Math.max(0, Math.min(BOX_PLACES - 1, place));
  const row = rows[at < 2 ? 1 : 0];
  return { out: out + (at % 2 === 0 ? beside : -beside), up: row.up, back: row.back };
}

/** The way from the gate: along a ramp to the near corner of a box, as far as a thing gets that does not belong there, and from there in a hop to its place. */
const CORNER = { out: 0.62, up: 0.98, back: 0.62 } as const;
const BEND = { out: 0.12, up: 0.72, back: 0.5 } as const;
const HOP = 0.34;

/**
 * Where a thing stands, by where the rules have it: on the belt, on its way
 * to a box, or in one. `place` is which place of the box it is bound for
 * while it is on its way.
 */
export function thingSpot({ on, at, yes }: SortSeen, place: number, spot: Point3 = spotOf()): Point3 {
  const { belt } = SORTER;
  if (on === "belt") return sorterSpot(at * belt.apart, belt.up, 0, spot);
  const side = yes ? -1 : 1;
  const goal = boxPlace(on === "tray" ? at : place);
  if (on === "tray") return sorterSpot(side * goal.out, goal.up, goal.back, spot);
  if (at <= SORTING.reach) {
    const [s, rest] = [at / SORTING.reach, 1 - at / SORTING.reach];
    const [bend, corner] = [2 * s * rest, s * s];
    return sorterSpot(side * (bend * BEND.out + corner * CORNER.out), rest * rest * belt.up + bend * BEND.up + corner * CORNER.up, bend * BEND.back + corner * CORNER.back, spot);
  }
  const u = (at - SORTING.reach) / (1 - SORTING.reach);
  return sorterSpot(side * lerp(CORNER.out, goal.out, u), lerp(CORNER.up, goal.up, u) + 4 * u * (1 - u) * HOP, lerp(CORNER.back, goal.back, u), spot);
}

/** What a finger at the machine means: 0 for the box with the rule on it, or its sign, 1 for the other, in the third round 2 for the lever and nothing else, and -1 for none of them. */
export function sorterAt({ round }: Pick<SortState, "round">, at: Point3): number {
  const [out, up] = [at.x - SORT_BELT.gate, at.y - BASE_HEIGHT];
  const { box, lever } = SORTER;
  if (round === 3) return Math.abs(out + lever.out) < 0.8 && up < 0.98 ? 2 : -1;
  if (up < 0.8 || Math.abs(out) < 0.3 || Math.abs(out) > box.out + box.half + 0.3) return -1;
  return out < 0 ? 0 : 1;
}

// ---------------------------------------------------------------------------
// Where Milo stands, and what the camera shows
// ---------------------------------------------------------------------------

/** Where Milo stands to play, and which way he faces: beside what is played with, on the left. */
export const STAND: Readonly<Record<BenchGame, { x: number; z: number; yaw: number }>> = {
  coding: { x: ROBOT_YARD.x - 7.6, z: ROBOT_YARD.z + 3.8, yaw: 2 },
  gearing: { x: GEAR_BOARD.x - 5.5, z: GEAR_BOARD.z + 1.5, yaw: 2.2 },
  wiring: { x: SPARK_BOARD.x - 4.7, z: SPARK_BOARD.z + 1.5, yaw: 2.2 },
  beaming: { x: BEAM_COURT.x - BEAM_COURT.halfX - 1.7, z: BEAM_COURT.z + 4.4, yaw: 1.95 },
  sifting: { x: SORT_BELT.gate - 3.5, z: SORT_BELT.z + 0.4, yaw: 1.95 },
};

export function carryAtBench(id: BenchGame, out: CarryRuntime): CarryRuntime {
  const spot = STAND[id];
  return carryInCabin({ x: spot.x, y: terrainHeight(spot.x, spot.z), z: spot.z, facing: spot.yaw }, out);
}

/** The way the camera looks at each: from the south, straight at the boards, down on the yard and into the boxes, and on the court from so high that a corner the light goes round is seen as it is. */
export const LOOKS: Readonly<Record<BenchGame, Look>> = {
  coding: { yaw: Math.PI, pitch: 0.85 },
  gearing: { yaw: Math.PI, pitch: 0.07 },
  wiring: { yaw: Math.PI, pitch: 0.07 },
  beaming: { yaw: Math.PI, pitch: 1.08 },
  sifting: { yaw: Math.PI, pitch: 0.5 },
};
/** How many rows of buttons each has on a phone held upright. */
export const ROWS: Readonly<Record<BenchGame, 1 | 2>> = { coding: 2, gearing: 2, wiring: 1, beaming: 1, sifting: 1 };

/** The corners of a box: what a view has to show, in the fewest points. */
const corners = (west: number, east: number, low: number, high: number, north: number, south: number): Point3[] =>
  [west, east].flatMap((x) => [low, high].flatMap((y) => [north, south].map((z) => ({ x, y, z }))));

/** How high over its tile a robot and the card over its head reach, and how high the tallest thing in the court stands: a flower that is awake. */
export const ROBOT_ROOM = 2.5;
export const COURT_ROOM = 1.6;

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
    case "wiring": {
      const [low, high] = [sparkSpot(-SPARK_BOARD.width / 2 - 0.1, -0.1), sparkSpot(SWITCH.x + SWITCH_SITE.width / 2 + 0.1, SPARK_BOARD.height + 0.1)];
      return { played: corners(low.x, high.x, low.y, high.y, low.z, low.z), also: [] };
    }
    case "beaming": {
      const { halfX, halfZ } = BEAM_COURT;
      const [back, front] = [courtSpot(-halfX, -halfZ), courtSpot(halfX, halfZ)];
      // No flower has its middle nearer to the back edge than its own reach.
      const top = COURT_FLOOR + COURT_ROOM;
      return { played: [...corners(back.x, front.x, COURT_FLOOR, COURT_FLOOR, back.z, front.z), ...corners(back.x, front.x, top, top, back.z + 0.9, back.z + 0.9)], also: [] };
    }
    case "sifting": {
      const { belt, box, sign } = SORTER;
      const wide = box.out + box.half;
      return {
        played: [
          // The edge of the belt, the biggest thing at the gate, those that stand highest in the boxes, and the sign.
          ...[-wide, wide].map((out) => sorterSpot(out, belt.up - 0.04, -belt.half)),
          ...[0, 1].map((high) => sorterSpot(0, belt.up + TOY_SIZE.big * high, -TOY_SIZE.big / 2)),
          ...[-wide, wide].map((out) => sorterSpot(out, box.rows[1].up + 1, box.rows[1].back)),
          ...[-sign.half, sign.half].map((out) => sorterSpot(-sign.out + out, sign.up + sign.high + 0.06, sign.back)),
        ],
        also: [],
      };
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
