/**
 * Captain's Compass of Puffin Harbour, with Sylvie.
 *
 * The bay is laid out like the chart on Sylvie's wall: four columns of
 * squares, A to D from west to east, and four rows, 1 to 4 from south to
 * north. Milo sails to the square he is told of and stops there. In the first
 * round it is named ("Sail to C2"); in the second it is so many squares this
 * way and that from where he is ("2 north, then 1 east"); in the last the way
 * starts from a named square and has three legs. Three squares make a round.
 *
 * There is no clock and nothing to lose. Stopping in another square, Milo is
 * told which one it is. After two such stops, or a long while, the right
 * square lights up; after three, or longer, an arrow shows the way there.
 */
import { createRng, pick, randInt } from "@/game/core/rng";
import type { CompassPoint } from "@/game/world/compass";
import { mooredBoat, stepBoat, type Boat, type BoatWater } from "./boat";
import { IDLE, type KartEvent, type KartInput } from "./kart";
import { readySea, seaYaw } from "./seaWay";
import { onItsWay } from "./idling";
import { WAIT } from "./waiting";

/** A square of the chart: its column and its row, each counted from 0, from the west and from the south. */
export interface Square {
  col: number;
  row: number;
}

/** One leg of a way: so many squares towards a main point of the compass. */
export interface Leg {
  count: number;
  point: Extract<CompassPoint, "north" | "east" | "south" | "west">;
}

export interface CompassCourse {
  water: BoatWater;
  /** The middle of each column and row, and how wide a square is. */
  columns: readonly number[];
  rows: readonly number[];
  size: number;
  /** Squares that are never asked for or led through: there is a rock in them. */
  shut: readonly Square[];
  start: { x: number; z: number; yaw: number };
}

export interface CompassClue {
  square: Square;
  /** From the second round on: the legs that lead there, and the square they start from. */
  from: Square | null;
  legs: readonly Leg[];
}

export const COMPASS_GAME = {
  need: 3,
  /** The boat has stopped when it has gone slower than this for this long with the go pedal let go: one held up against a jetty has not. */
  slow: 1,
  settle: 0.6,
  glowAfter: 2,
  glowTime: WAIT.help,
  leadAfter: 3,
  leadTime: 40,
  /** How near the middle of a square the arrow leads. */
  within: 4,
  cheer: 2.4,
} as const;

export type CompassPhase = "sail" | "finish" | "done";

export interface CompassState {
  phase: CompassPhase;
  round: number;
  seed: number;
  time: number;
  played: number;
  /** When this square was asked for, or the last one reached. */
  since: number;
  boat: Boat;
  clue: CompassClue;
  said: boolean;
  asked: readonly Square[];
  right: number;
  /** Other squares stopped in with this clue, and how many such stops. */
  tried: readonly Square[];
  stops: number;
  still: number;
  /** The square this stop has already been taken up with. */
  spent: Square | null;
}

export type CompassEvent =
  | { type: "ask"; clue: CompassClue; number: number; first: boolean }
  | { type: "reached"; square: Square; right: number; need: number }
  | { type: "other"; square: Square; stops: number }
  | { type: "glow" }
  | { type: "lead" }
  | { type: "kart"; event: KartEvent }
  | { type: "finish" }
  | { type: "done"; passed: true };

const MAX_GAP = 0.1;
export const sameSquare = (a: Square | null, b: Square | null): boolean => a !== null && b !== null && a.col === b.col && a.row === b.row;

/** What a square is called: its column's letter and its row's number, as "C2". */
export const squareName = (square: Square): string => `${"ABCDEFGH"[square.col]}${square.row + 1}`;

/** The square a point is in, or none off the chart. */
export function squareAt(course: Pick<CompassCourse, "columns" | "rows" | "size">, x: number, z: number): Square | null {
  const col = course.columns.findIndex((middle) => Math.abs(x - middle) <= course.size / 2);
  const row = course.rows.findIndex((middle) => Math.abs(z - middle) <= course.size / 2);
  return col < 0 || row < 0 ? null : { col, row };
}

/**
 * The square nearest a point: where the boat is said to be, also just off
 * the chart's edge. The bay reaches up to half a square past the chart on
 * every side, and there the chart on the screen shows the boat at its edge.
 */
function nearestSquare(course: CompassCourse, x: number, z: number): Square {
  const near = (middles: readonly number[], at: number) => middles.reduce((best, middle, i) => (Math.abs(at - middle) < Math.abs(at - middles[best]) ? i : best), 0);
  return { col: near(course.columns, x), row: near(course.rows, z) };
}

const MOVES: Record<Leg["point"], readonly [number, number]> = { north: [0, 1], east: [1, 0], south: [0, -1], west: [-1, 0] };

/** Every square a way goes through, from the one after its start to its end. */
export function squaresAlong(from: Square, legs: readonly Leg[]): Square[] {
  const out: Square[] = [];
  let at = from;
  for (const leg of legs) {
    const [dc, dr] = MOVES[leg.point];
    for (let i = 0; i < leg.count; i++) out.push((at = { col: at.col + dc, row: at.row + dr }));
  }
  return out;
}

function posed(round: number, seed: number, asked: readonly Square[], boat: Boat, course: CompassCourse): CompassClue {
  const rng = createRng(seed + asked.length * 7919);
  const here = nearestSquare(course, boat.x, boat.z);
  const shut = (square: Square) => course.shut.some((s) => sameSquare(s, square));
  const all = course.rows.flatMap((_, row) => course.columns.map((__, col) => ({ col, row }))).filter((square) => !shut(square));
  const free = (square: Square) => !sameSquare(square, here) && !asked.some((s) => sameSquare(s, square));
  if (round === 1) return { square: pick(rng, all.filter(free)), from: null, legs: [] };

  // Every way of the right number of legs from the start that stays on open squares and ends somewhere new.
  const starts = round === 2 ? [here] : all.filter((square) => !sameSquare(square, here));
  const inside = (square: Square) => square.col >= 0 && square.row >= 0 && square.col < course.columns.length && square.row < course.rows.length && !shut(square);
  const upDown = ["north", "south"] as const;
  const across = ["east", "west"] as const;
  const ways: CompassClue[] = [];
  for (const from of starts) {
    for (const [first, second] of [[upDown, across], [across, upDown]] as const) {
      for (const a of first) {
        for (const b of second) {
          for (let i = 1; i <= 3; i++) {
            for (let k = 1; k <= 3; k++) {
              for (let m = round === 2 ? 0 : 1; m <= (round === 2 ? 0 : 2); m++) {
                const legs: Leg[] = [{ count: i, point: a }, { count: k, point: b }];
                if (m > 0) legs.push({ count: m, point: a });
                const through = squaresAlong(from, legs);
                const square = through[through.length - 1];
                if (through.every(inside) && free(square)) ways.push({ square, from, legs });
              }
            }
          }
        }
      }
    }
  }
  // Drawn by where it ends first, so that no corner of the bay is asked for much more than the rest.
  const ends = all.filter((square) => ways.some((way) => sameSquare(way.square, square)));
  const end = ends[randInt(rng, 0, ends.length - 1)];
  return pick(rng, ways.filter((way) => sameSquare(way.square, end)));
}

export function startCompass(round: number, seed: number, now: number, course: CompassCourse): CompassState {
  const played = Math.max(1, Math.min(3, Math.round(round)));
  const boat = mooredBoat(course.start);
  const clue = posed(played, seed, [], boat, course);
  // Worked out now, so that an arrow later shows without a pause.
  readySea(course.water, middlesOf(course));
  return {
    phase: "sail",
    round: played,
    seed,
    time: now,
    played: 0,
    since: 0,
    boat,
    clue,
    said: false,
    asked: [clue.square],
    right: 0,
    tried: [],
    stops: 0,
    still: 0,
    // Lying where it starts is no stop.
    spent: nearestSquare(course, boat.x, boat.z),
  };
}

/** How much help has come: none, the square lit, or the way shown too. */
export function compassHelp(state: CompassState): 0 | 1 | 2 {
  if (state.phase !== "sail") return 0;
  const long = state.played - state.since;
  if (state.stops >= COMPASS_GAME.leadAfter || long >= COMPASS_GAME.leadTime) return 2;
  return state.stops >= COMPASS_GAME.glowAfter || long >= COMPASS_GAME.glowTime ? 1 : 0;
}

/** How a square looks on the chart and on the water. */
export function squareLook(state: CompassState, square: Square): "plain" | "glow" | "tried" | "done" {
  if (state.phase === "sail" && sameSquare(square, state.clue.square)) return compassHelp(state) >= 1 ? "glow" : "plain";
  if (state.asked.slice(0, state.right).some((s) => sameSquare(s, square))) return "done";
  return state.tried.some((s) => sameSquare(s, square)) ? "tried" : "plain";
}

/** The middles of the chart's squares row by row, for the arrow, worked out once for each course. */
const MIDDLES = new WeakMap<CompassCourse, { x: number; z: number }[]>();

function middlesOf(course: CompassCourse): { x: number; z: number }[] {
  let middles = MIDDLES.get(course);
  if (!middles) MIDDLES.set(course, (middles = course.rows.flatMap((z) => course.columns.map((x) => ({ x, z })))));
  return middles;
}

/** The arrow, once it shows: which way to head for the right square, and how far off its middle is. */
export function compassGuide(state: CompassState, course: CompassCourse): { yaw: number; distance: number } | null {
  if (compassHelp(state) < 2) return null;
  const { square } = state.clue;
  const spot = { x: course.columns[square.col], z: course.rows[square.row] };
  const index = square.row * course.columns.length + square.col;
  return { yaw: seaYaw(course.water, middlesOf(course), index, COMPASS_GAME.within, state.boat), distance: Math.hypot(spot.x - state.boat.x, spot.z - state.boat.z) };
}

export function tickCompass(state: CompassState, now: number, input: KartInput, course: CompassCourse): { state: CompassState; events: CompassEvent[] } {
  const events: CompassEvent[] = [];
  let s = state;
  if (!s.said) {
    events.push({ type: "ask", clue: s.clue, number: 1, first: true });
    s = { ...s, said: true };
  }
  const dt = Math.min(Math.max(0, now - state.time), MAX_GAP);
  if (dt > 0) s = step(s, dt, input, course, events);
  return { state: { ...s, time: now }, events };
}

function step(state: CompassState, dt: number, input: KartInput, course: CompassCourse, events: CompassEvent[]): CompassState {
  if (state.phase === "done") return state;
  const played = state.played + dt;
  const sailing = state.phase === "sail";
  const moved = stepBoat(state.boat, sailing ? input : IDLE, dt, course.water, sailing);
  for (const event of moved.events) events.push({ type: "kart", event });
  const boat = moved.kart;
  if (!sailing) {
    if (played - state.since < COMPASS_GAME.cheer) return { ...state, played, boat };
    events.push({ type: "done", passed: true });
    return { ...state, phase: "done", played, boat };
  }

  const { square } = state.clue;
  // The time counts only while the boat lies still, or sails away from the square.
  const since = onItsWay(boat, { x: course.columns[square.col], z: course.rows[square.row] }) ? state.since + dt : state.since;
  const still = input.throttle <= 0 && Math.abs(boat.speed) < COMPASS_GAME.slow ? state.still + dt : 0;
  const at = nearestSquare(course, boat.x, boat.z);
  const spent = sameSquare(at, state.spent) ? state.spent : null;
  const on: CompassState = { ...state, played, since, boat, still, spent };
  if (spent !== null || still < COMPASS_GAME.settle) return helped(state, on, events);

  if (!sameSquare(at, state.clue.square)) {
    const stops = state.stops + 1;
    events.push({ type: "other", square: at, stops });
    const tried = state.tried.some((s) => sameSquare(s, at)) ? state.tried : [...state.tried, at];
    return helped(state, { ...on, tried, stops, spent: at }, events);
  }
  const right = state.right + 1;
  events.push({ type: "reached", square: at, right, need: COMPASS_GAME.need });
  const there: CompassState = { ...on, since: played, right, tried: [], stops: 0, spent: at };
  if (right >= COMPASS_GAME.need) {
    events.push({ type: "finish" });
    return { ...there, phase: "finish" };
  }
  const clue = posed(state.round, state.seed, state.asked, boat, course);
  events.push({ type: "ask", clue, number: right + 1, first: false });
  return { ...there, clue, asked: [...state.asked, clue.square] };
}

function helped(before: CompassState, after: CompassState, events: CompassEvent[]): CompassState {
  const had = compassHelp(before);
  const has = compassHelp(after);
  if (had < 1 && has >= 1) events.push({ type: "glow" });
  if (had < 2 && has >= 2) events.push({ type: "lead" });
  return after;
}
