/**
 * Where everything of the garden's five standing games is: the seeds of the
 * patch, the drops on the two leaves, the squares of the butterfly, the parts
 * of the cake, the places of the drum's row, where Milo stands to play, and
 * what the camera has to show of each. The drawing and the taps on it both
 * go by these, so a finger always lands on what is seen.
 */
import { DRUMMING } from "@/game/logic/beatAndRest";
import { DOUBLING } from "@/game/logic/doubleDew";
import { MIRRORING } from "@/game/logic/matchingWings";
import { SLICING, type CakeShape, type SliceState } from "@/game/logic/petalCake";
import { PLANTING, type PlantState } from "@/game/logic/seedRows";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { CAKE_TABLE, DEW_LEAVES, DRUM, PAINTING, PATCH } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import type { Point3 } from "@/game/world/types";
import { carryInCabin } from "../peaks/carry";
import { fitShot, type Frame } from "../town/playKit";
import { THING_HEIGHT } from "./solids";

export type StandingGame = "planting" | "doubling" | "mirroring" | "slicing" | "drumming";
const STANDING: readonly string[] = ["planting", "doubling", "mirroring", "slicing", "drumming"] satisfies readonly StandingGame[];
export const isStanding = (id: string): id is StandingGame => STANDING.includes(id);

const p3 = (x: number, y: number, z: number): Point3 => ({ x, y, z });
const DEGREE = Math.PI / 180;

// --- The vegetable patch ---------------------------------------------------

/** From one seed to the next along a row, and from one row to the next. */
export const SEED_GAP = { along: 1.75, rows: 2.35 } as const;
export const MOST_SEEDS = PLANTING.mostRows * PLANTING.mostEach;
/** The middle of the seeds, a little north of the patch's own so that Milo has room to stand before them. */
const SEEDS_MIDDLE = { x: PATCH.middle.x, z: PATCH.middle.z - 1.5 };

/** Seed `seed` of row `row`, of so many: the first row is the furthest off, and seeds are counted from the left. */
export function seedSpot(rows: number, each: number, row: number, seed: number, out: Point3 = p3(0, 0, 0)): Point3 {
  out.x = SEEDS_MIDDLE.x + (seed - (each - 1) / 2) * SEED_GAP.along;
  out.z = SEEDS_MIDDLE.z + (row - (rows - 1) / 2) * SEED_GAP.rows;
  out.y = terrainHeight(out.x, out.z);
  return out;
}

// --- Ember's two leaves ----------------------------------------------------

/** How far each leaf's middle is from the stalk between them, how far a leaf reaches, and how high its face lies. */
export const DEW_LEAF = { out: 3, reach: 2.7, high: THING_HEIGHT.dew, columns: 4, gap: 1.12 } as const;
const DEW_GROUND = terrainHeight(DEW_LEAVES.x, DEW_LEAVES.z);

/** The `i`th drop on a leaf: in rows of four from the back, so twos are easy to see. */
export function dropSpot(side: -1 | 1, i: number, out: Point3 = p3(0, 0, 0)): Point3 {
  const { columns, gap } = DEW_LEAF;
  const rows = DOUBLING.most / columns;
  out.x = DEW_LEAVES.x + side * DEW_LEAF.out + ((i % columns) - (columns - 1) / 2) * gap;
  out.z = DEW_LEAVES.z + (Math.floor(i / columns) - (rows - 1) / 2) * gap;
  out.y = DEW_GROUND + DEW_LEAF.high + 0.1;
  return out;
}

// --- Bert's butterfly ------------------------------------------------------

/** The painting's board: its middle, half its width and height, and how far its face stands in front of the middle of it. */
export const BOARD = { x: PAINTING.x, z: PAINTING.z - 0.3, y: terrainHeight(PAINTING.x, PAINTING.z) + 2.55, halfWide: 3.15, halfHigh: 1.95, face: 0.14 } as const;
/** One square, and half the width of the body between the wings. */
export const SQUARE = { size: 0.84, body: 0.3 } as const;

/** The middle of a square in the board's own frame: on Bert's wing (-1, on the left) or the child's (1). */
export function squareSpot(rows: number, cols: number, cell: number, side: -1 | 1, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  const row = Math.floor(cell / cols);
  const col = cell % cols;
  out.x = side * (SQUARE.body + (col + 0.5) * SQUARE.size);
  out.y = ((rows - 1) / 2 - row) * SQUARE.size;
  return out;
}

/** The square of the child's wing at a point of the world, or -1. */
export function squareAt(rows: number, cols: number, x: number, y: number): number {
  const col = Math.floor((x - BOARD.x - SQUARE.body) / SQUARE.size);
  const row = Math.floor((BOARD.y + (rows * SQUARE.size) / 2 - y) / SQUARE.size);
  return col < 0 || col >= cols || row < 0 || row >= rows ? -1 : row * cols + col;
}

// --- Barnaby's cake --------------------------------------------------------

const TABLE_TOP = terrainHeight(CAKE_TABLE.x, CAKE_TABLE.z) + THING_HEIGHT.table;
/** How far a cake reaches from its middle, how high it is, from one stop of the cutter to the next, how far parts are drawn apart, and how a cake that is served is made smaller to leave room for the plate beside it. */
export const CAKE = { reach: 1.45, high: 0.62, stop: 0.42, apart: 0.34, served: 0.62, aside: 0.98, y: TABLE_TOP + 0.05 } as const;

/** A corner of a cake or of a part of one: across, and towards the back. */
export type Corner = readonly [x: number, z: number];

/** The outline of a whole cake, anticlockwise seen from above with its back up. */
export function cakeOutline(shape: CakeShape): Corner[] {
  const r = CAKE.reach;
  if (shape === "square") return [[-r * 0.9, -r * 0.9], [r * 0.9, -r * 0.9], [r * 0.9, r * 0.9], [-r * 0.9, r * 0.9]];
  if (shape === "round") return Array.from({ length: 32 }, (_, i) => [Math.cos((i / 32) * Math.PI * 2) * r, Math.sin((i / 32) * Math.PI * 2) * r] as const);
  // A leaf: round at the sides and pointed at both ends.
  const half = 9;
  const side = (s: number, i: number): Corner => {
    const t = -1 + (2 * i) / half;
    return [s * r * 0.98 * (1 - t * t), t * r * 1.12];
  };
  return [...Array.from({ length: half + 1 }, (_, i) => side(1, i)), ...Array.from({ length: half - 1 }, (_, i) => side(-1, half - 1 - i))];
}

/** What is left of an outline on one side of a line: where `(x, z) · normal` is no more than `most`. */
export function clipOutline(outline: readonly Corner[], normal: Corner, most: number): Corner[] {
  const out: Corner[] = [];
  const reach = (c: Corner) => c[0] * normal[0] + c[1] * normal[1] - most;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const [da, db] = [reach(a), reach(b)];
    if (da <= 0) out.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

export function areaOf(outline: readonly Corner[]): number {
  return Math.abs(outline.reduce((sum, [x, z], i) => {
    const [x2, z2] = outline[(i + 1) % outline.length];
    return sum + x * z2 - x2 * z;
  }, 0)) / 2;
}

/** One part of a cake: its outline round the cake's own middle, and the way it is drawn aside from the others. */
export interface CakePart {
  outline: Corner[];
  away: Corner;
}

/** A cake cut in two along the line `x = at`. */
export function halvesOf(shape: CakeShape, at: number): CakePart[] {
  const whole = cakeOutline(shape);
  return [
    { outline: clipOutline(whole, [1, 0], at), away: [-1, 0] },
    { outline: clipOutline(whole, [-1, 0], -at), away: [1, 0] },
  ];
}

/** A round cake cut across its middle, and across again `degrees` round from there. */
export function quartersOf(degrees: number): CakePart[] {
  const turn = degrees * DEGREE;
  const cut = (outline: readonly Corner[], side: 1 | -1) => clipOutline(outline, [-Math.sin(turn) * side, Math.cos(turn) * side], 0);
  const ways: [number, number][] = [[0, turn], [turn, Math.PI], [Math.PI, Math.PI + turn], [Math.PI + turn, Math.PI * 2]];
  const whole = cakeOutline("round");
  const upper = clipOutline(whole, [0, -1], 0);
  const lower = clipOutline(whole, [0, 1], 0);
  const parts = [cut(upper, 1), cut(upper, -1), cut(lower, -1), cut(lower, 1)];
  return parts.map((outline, i) => {
    const middle = (ways[i][0] + ways[i][1]) / 2;
    return { outline, away: [Math.cos(middle), Math.sin(middle)] };
  });
}

/** Where the cake's middle is, to the side of the table's: in the first round it is put down a little to one side. */
export function cakeAside(s: Pick<SliceState, "round" | "want">): number {
  if (s.round === 1) return (s.want - (SLICING.stops - 1) / 2) * CAKE.stop;
  return s.round === 3 ? -CAKE.aside : 0;
}

/** Where the cutter is over the table: how far to the side, and how it is turned. At no turn it runs from front to back. */
export function cutterAt(s: Pick<SliceState, "round" | "at">): { x: number; turn: number } {
  if (s.round === 1) return { x: (s.at - (SLICING.stops - 1) / 2) * CAKE.stop, turn: 0 };
  return { x: 0, turn: SLICING.angles[Math.min(s.at, SLICING.angles.length - 1)] * DEGREE - Math.PI / 2 };
}

// --- Griff's drum ----------------------------------------------------------

const DRUM_GROUND = terrainHeight(DRUM.x, DRUM.z);
/** The line the places of the row hang on, behind the drum: how high, how far back, and from one place to the next in a row of four and of eight. */
export const ROW = { y: DRUM_GROUND + 2.75, back: 1.7, gap4: 1.5, gap8: 0.98, reach: 0.44 } as const;

export function placeSpot(places: number, place: number, out: Point3 = p3(0, 0, 0)): Point3 {
  const gap = places > 4 ? ROW.gap8 : ROW.gap4;
  out.x = DRUM.x + (place - (places - 1) / 2) * gap;
  out.y = ROW.y - 0.16 * (1 - ((place - (places - 1) / 2) / (places / 2)) ** 2);
  out.z = DRUM.z - ROW.back;
  return out;
}

/** The place of a row at a point of the world, or -1. */
export function placeAt(places: number, x: number, y: number): number {
  const spot = p3(0, 0, 0);
  for (let i = 0; i < places; i++) {
    placeSpot(places, i, spot);
    if (Math.abs(spot.x - x) <= (places > 4 ? ROW.gap8 : ROW.gap4) / 2 && Math.abs(spot.y - y) <= 0.75) return i;
  }
  return -1;
}

/** Whether a place shows that it is a beat or a rest: in Griff's row once the light has been there, in the child's own row and the band's always, and on the child's turn once the beats are lit up to help. */
export function placeShown(s: { phase: string; at: number }, place: number, lit: boolean): boolean {
  if (s.phase === "make" || s.phase === "band" || s.phase === "finish" || s.phase === "done" || s.phase === "rest") return true;
  if (s.phase === "listen") return place <= s.at;
  return lit;
}

// --- Where Milo stands, and what the camera shows ----------------------------

/** Where Milo stands to play, and which way he faces. */
export const STAND: Readonly<Record<StandingGame, { x: number; z: number; yaw: number }>> = {
  planting: { x: PATCH.middle.x + 7.2, z: PATCH.ground.south - 5.6, yaw: Math.PI + 0.35 },
  doubling: { x: DEW_LEAVES.x, z: DEW_LEAVES.z + 2.7, yaw: Math.PI },
  mirroring: { x: PAINTING.x + 3.9, z: PAINTING.z + 0.7, yaw: -Math.PI / 2 - 0.5 },
  slicing: { x: CAKE_TABLE.x + 2.9, z: CAKE_TABLE.z + 0.3, yaw: -Math.PI / 2 },
  drumming: { x: DRUM.x - 2.3, z: DRUM.z + 0.7, yaw: Math.PI / 2 + 0.4 },
};

export function carryAtGame(id: StandingGame, out: CarryRuntime): CarryRuntime {
  const spot = STAND[id];
  return carryInCabin({ x: spot.x, y: terrainHeight(spot.x, spot.z), z: spot.z, facing: spot.yaw }, out);
}

/** The band of the screen a game is seen in: under the plate, the friend's card and, on a phone held upright, the kind words under that, and over the buttons at the bottom. */
export const BAND = { wide: { top: 0.27, bottom: -0.62 }, short: { top: 0.16, bottom: -0.82 }, shorter: { top: 0.16, bottom: -0.36 }, underTall: { top: 0.05, bottom: -0.88 }, underTallMiddle: { top: 0.05, bottom: -0.42 }, tall: { top: 0.18, bottom: -0.36 } } as const;
type Screen = keyof typeof BAND;
/** A phone held sideways, on which the card and the buttons take more of the screen: as high as this many pixels, as in the styles (31rem). */
const SHORT = 496;
const framed = (pitch: number, across = 0.9): Record<Screen, Frame> => ({
  wide: { yaw: Math.PI, pitch, across: Math.min(across, 0.8), ...BAND.wide },
  short: { yaw: Math.PI, pitch, across: Math.min(across, 0.8), ...BAND.short },
  shorter: { yaw: Math.PI, pitch, across: Math.min(across, 0.8), ...BAND.shorter },
  underTall: { yaw: Math.PI, pitch, across: Math.min(across, 0.8), ...BAND.underTall },
  underTallMiddle: { yaw: Math.PI, pitch, across: Math.min(across, 0.8), ...BAND.underTallMiddle },
  tall: { yaw: Math.PI, pitch, across, ...BAND.tall },
});
const FRAMES: Readonly<Record<StandingGame, Record<Screen, Frame>>> = {
  planting: framed(0.85),
  doubling: framed(0.85),
  mirroring: framed(0.12),
  slicing: framed(0.72),
  drumming: framed(0.24),
};

/** The corners of a box: what a shot has to show, in the least points. */
function corners(west: number, east: number, low: number, high: number, north: number, south: number): Point3[] {
  return [west, east].flatMap((x) => [low, high].flatMap((y) => [north, south].map((z) => p3(x, y, z))));
}

/** How many rows of how many seeds the camera has to show. */
export interface Planted {
  rows: number;
  each: number;
}
const FULL_PATCH: Planted = { rows: PLANTING.mostRows, each: PLANTING.mostEach };

/** What the camera shows of the patch: what is planted and what is asked for, and never less than a small patch, so that it does not jump about for one seed. */
export function patchInView(s: Pick<PlantState, "rows" | "each" | "ask" | "round">): Planted {
  // In the third round what is asked for is what the child is to find out, so the whole patch is shown.
  const ask = s.round === 3 ? { rows: PLANTING.mostRows, each: s.each } : s.ask;
  return { rows: Math.max(3, s.rows, ask.rows), each: Math.max(5, s.each, ask.each) };
}

/** What each game is played with, all of it, whatever the child does with it. */
export function sightsOf(id: StandingGame, round: number, { rows, each }: Planted = FULL_PATCH): Point3[] {
  switch (id) {
    case "planting": {
      const a = seedSpot(rows, each, 0, 0);
      const b = seedSpot(rows, each, rows - 1, each - 1);
      return corners(a.x - 0.7, b.x + 0.7, a.y, a.y + 1, a.z - 0.7, b.z + 0.7);
    }
    case "doubling": {
      const [a, b] = [dropSpot(-1, 0), dropSpot(1, DOUBLING.most - 1)];
      return corners(a.x - 0.9, b.x + 0.9, a.y, a.y + 0.6, a.z - 0.9, b.z + 0.9);
    }
    case "mirroring":
      return corners(BOARD.x - BOARD.halfWide, BOARD.x + BOARD.halfWide, BOARD.y - BOARD.halfHigh, BOARD.y + BOARD.halfHigh, BOARD.z, BOARD.z + 0.2);
    case "slicing":
      return corners(CAKE_TABLE.x - 2.05, CAKE_TABLE.x + 2.05, CAKE.y - 0.2, CAKE.y + 1.5, CAKE_TABLE.z - 1.9, CAKE_TABLE.z + 1.9);
    case "drumming": {
      const places = round === 1 ? DRUMMING.rows[0][0].length : DRUMMING.places;
      const [a, b] = [placeSpot(places, 0), placeSpot(places, places - 1)];
      return [...corners(a.x - 0.6, b.x + 0.6, ROW.y - 0.6, ROW.y + 0.6, a.z, a.z), ...corners(DRUM.x - 1.7, DRUM.x + (round === 3 ? 4 : 1.7), DRUM_GROUND, DRUM_GROUND + 1, DRUM.z, DRUM.z + 1.4)];
    }
  }
}

/** Where the camera is for a game on a screen of a shape, `high` pixels high. */
export function gameShot(id: StandingGame, round: number, aspect: number, out: ShotRuntime, planted?: Planted, high = 720): ShotRuntime {
  // On a phone held sideways the buttons stand in the two corners, out of the way, but for the numbers to choose from and a second pair of buttons; and Ember's two leaves are so wide that a corner would cover drops.
  const middle = id === "doubling" || (id === "planting" && round < 3);
  // The third rounds of the two games that ask for a number say it on a taller card, and what is counted stands clear under it.
  const under = round === 3 && (id === "doubling" || id === "planting");
  const sideways: Screen = under ? (middle ? "underTallMiddle" : "underTall") : middle ? "shorter" : "short";
  const screen: Screen = aspect < 1 ? "tall" : high > SHORT ? "wide" : sideways;
  return fitShot(sightsOf(id, round, planted), [], aspect, FRAMES[id][screen], out);
}

/** How many squares a wing can have at the most. */
export const MOST_SQUARES = Math.max(...MIRRORING.rounds.map((r) => r.rows * r.cols));

/** How the butterfly that is finished flies away: how far its wings are folded, and how far up and off it is, `since` seconds after it matched. */
export function flyAway(since: number): { fold: number; up: number; off: number } {
  const t = Math.max(0, Math.min(1, since / MIRRORING.flap));
  return { fold: Math.abs(Math.sin(since * 7)) * 1.05 * Math.min(1, t * 6), up: 7 * t * t, off: 3.5 * t * t };
}

/** Where the band stands in the third round, to the right of the drum. */
export const BAND_SPOTS: readonly { x: number; z: number }[] = [
  { x: DRUM.x + 2.25, z: DRUM.z - 0.1 },
  { x: DRUM.x + 3.2, z: DRUM.z - 0.5 },
  { x: DRUM.x + 3.15, z: DRUM.z + 0.75 },
];
