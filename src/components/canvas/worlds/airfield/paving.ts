/**
 * The flat paint on the ground of Skylark Airfield, all in one piece: the
 * lawns mown in stripes, the paths, the runway with its marks and numbers, the
 * apron in slabs of concrete that go on through both hangars, the yellow lines
 * a plane rolls along, a compass rose, a yellow flower at each place where
 * Buttercup waits, the terminal's terrace, and the stones to Milo's door. No
 * React in here: only shapes.
 */
import * as THREE from "three";
import { MAIN_POINTS, type CompassPoint } from "@/game/world/compass";
import { APRON, BAYS, HANGAR, HANGARS, LAWNS, PATH_HALF, PATHS, RUNWAY } from "@/game/world/airfield/sites";
import { HOME, TERMINAL_HOUSE } from "@/game/world/airfield/layout";
import type { Point2 } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { Drape, roundness, softened, wayPatches, type Corner } from "../../lib/drape";
import { flatGlyph } from "../../minigames/glyphs";
import { GROUND, PAVING } from "./palette";

/** How high the paint lies over the ground, one coat over another. The soft shadows lie over all of it. */
const LIFT = { stripe: 0.008, tiles: 0.0095, band: 0.011, sand: 0.015, paved: 0.02, rubber: 0.024, mark: 0.028, taxi: 0.031, petal: 0.034, eye: 0.037 } as const;

/** How wide a stripe of the lawns is: a whole number of them goes from one end to the other, one of them in the middle. */
export const STRIPE = (LAWNS[0].halfLength * 2) / 21;

/** How far a path's edge band reaches past its sand. */
export const PATH_BAND = 0.22;

/** The middle of each path as it is drawn: the way that was laid out for it, with soft bends. */
export const PATH_LINES: readonly (readonly Point2[])[] = PATHS.map((path) => softened(path, 0.45));

/** Whatever paint is laid on: it is told the corners of each patch, its colour, and how high the coat lies. */
interface Canvas {
  lay(patch: readonly Corner[], colour: THREE.Color, lift: number): void;
}

/** The marks painted on the runway, in metres. */
export const MARKS = {
  /** The white lines along its edges: how far in from the edge the middle of each is, and half its width. */
  edgeIn: 0.62,
  edgeHalf: 0.17,
  /** The dashes down the middle: how far from the middle of the runway the last of them ends, how many there are, how long each is, and half its width. */
  dashesTo: 38.5,
  dashes: 11,
  dash: 4,
  dashHalf: 0.24,
  /** The row of bars at each end: how far in from the end they begin and end, how far from the middle line each of the four on a side is, and half its width. */
  barsFrom: 1.6,
  barsTo: 8,
  bars: [0.95, 2.35, 3.75, 5.15],
  barHalf: 0.42,
  /** The two broad marks to come down on: how far from the middle of the runway they begin and end, how far from the middle line, and half their width. */
  aimFrom: 27,
  aimTo: 33,
  aimOut: 3.4,
  aimHalf: 0.85,
} as const;

const NUMBER_SIZE = 5.2;
/**
 * The numbers of the runway: at each end a tenth of the compass degrees one
 * rolls in from there, the way real runways have them, its top the way one
 * rolls.
 */
export const RUNWAY_NUMBERS: readonly { text: string; x: number; z: number; yaw: number; size: number; weight: number }[] = [
  { text: "9", yaw: Math.PI / 2, x: RUNWAY.x - RUNWAY.halfLength + 12.4, z: RUNWAY.z, size: NUMBER_SIZE, weight: 0.42 },
  { text: "27", yaw: -Math.PI / 2, x: RUNWAY.x + RUNWAY.halfLength - 12.4, z: RUNWAY.z, size: NUMBER_SIZE, weight: 0.42 },
];

/** The compass rose on the apron, between Buttercup's place and the runway: the middle of it, how far its four points reach, where its ring is, and its letters. */
const ROSE_AT = { x: 0, z: 9.4, reach: 3, waist: 0.62, small: 1.7, ring: 2.15, ringHalf: 0.09, letters: 4 } as const;
const WAY: Record<string, Corner> = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
export const ROSE: Point2 & { size: number; weight: number; letters: readonly (Point2 & { text: string; point: CompassPoint })[] } = {
  x: ROSE_AT.x,
  z: ROSE_AT.z,
  size: 1.45,
  weight: 0.17,
  letters: MAIN_POINTS.map((point) => ({ text: point[0].toUpperCase(), point, x: ROSE_AT.x + WAY[point][0] * ROSE_AT.letters, z: ROSE_AT.z + WAY[point][1] * ROSE_AT.letters })),
};

/** The flower at each place where Buttercup waits: how far its petals reach, how far each petal's middle is from the flower's, and how big its eye is. */
export const FLOWER = { radius: 3, petals: 5, out: 1.9, eye: 0.95 } as const;

const TAXI_HALF = 0.16;

/** Points along a curve from one place to another that sets off one way and comes in another, each way given with how strongly it pulls. */
function curve(from: Point2, off: Point2, to: Point2, into: Point2, steps: number): Point2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const mix = (axis: "x" | "z") => u ** 3 * from[axis] + 3 * u * u * t * (from[axis] + off[axis]) + 3 * u * t * t * (to[axis] - into[axis]) + t ** 3 * to[axis];
    return { x: mix("x"), z: mix("z") };
  });
}

/** From Buttercup's place round the compass rose on one side and out along the middle of the runway: to the west (-1) or to the east (1). */
function toRunway(hand: number): Point2[] {
  const abreast = { x: hand * 6.4, z: ROSE_AT.z };
  return [
    ...curve({ x: 0, z: BAYS[0].z - FLOWER.radius - 0.4 }, { x: 0, z: -5 }, abreast, { x: 0, z: -4.5 }, 12),
    ...curve(abreast, { x: 0, z: -11 }, { x: hand * 19, z: RUNWAY.z + 0.75 }, { x: hand * 9, z: 0 }, 14).slice(1),
  ];
}

/** The yellow lines to roll along: from Buttercup's place to the runway both ways, and straight through both hangars. */
export const TAXI_LINES: readonly (readonly Point2[])[] = [
  toRunway(-1),
  toRunway(1),
  [
    { x: HANGARS[0].x - HANGAR.halfLength - 3, z: HANGARS[0].z },
    { x: HANGARS[1].x + HANGAR.halfLength + 3, z: HANGARS[1].z },
  ],
];

const paint = (hex: string) => new THREE.Color(hex);

/** The terrace in front of the terminal: it begins under the house, and ends under the path. */
export const TERRACE = { west: TERMINAL_HOUSE.x - 7.5, east: TERMINAL_HOUSE.x + 7.5, north: TERMINAL_HOUSE.z + TERMINAL_HOUSE.halfWidth - 1.1, south: 45.6 } as const;

/** The stones from the path to Milo's door, set down by hand: how far out from the middle of his home, and how far to the side. */
export const STEPPING_STONES: readonly Point2[] = ([[6.7, 0.12], [5.75, -0.16], [4.75, 0.1], [3.75, -0.12], [2.9, 0.08]] as const).map(([out, side]) => ({
  x: HOME.x + Math.sin(HOME.yaw) * out + Math.cos(HOME.yaw) * side,
  z: HOME.z + Math.cos(HOME.yaw) * out - Math.sin(HOME.yaw) * side,
}));

interface Rect {
  west: number;
  east: number;
  north: number;
  south: number;
}
const corners = ({ west, east, north, south }: Rect): Corner[] => [
  [west, north],
  [east, north],
  [east, south],
  [west, south],
];
const round = (x: number, z: number, radius: number, sides: number, from = 0): Corner[] =>
  Array.from({ length: sides }, (_, i) => [x + Math.sin(from + (i / sides) * Math.PI * 2) * radius, z + Math.cos(from + (i / sides) * Math.PI * 2) * radius]);

const TARMAC: Rect = { west: RUNWAY.x - RUNWAY.halfLength, east: RUNWAY.x + RUNWAY.halfLength, north: RUNWAY.z - RUNWAY.halfWidth, south: RUNWAY.z + RUNWAY.halfWidth };
/** The apron goes right up to the runway. */
const SLABS: Rect = { west: APRON.x - APRON.halfLength, east: APRON.x + APRON.halfLength, north: TARMAC.south, south: APRON.z + APRON.halfWidth };
/** The floor of each hangar goes from the apron through it and out at its other end. */
const FLOORS: readonly Rect[] = HANGARS.map((hangar) => {
  const [near, far] = [Math.sign(hangar.x) * SLABS.east, hangar.x + Math.sign(hangar.x) * (HANGAR.halfLength + 3)];
  return { west: Math.min(near, far), east: Math.max(near, far), north: hangar.z - HANGAR.radius, south: hangar.z + HANGAR.radius };
});
const PAVED: readonly Rect[] = [TARMAC, SLABS, ...FLOORS];

/** The lawns, in stripes from north to south, with nothing under what is paved. */
function mowLawns(ground: Canvas): void {
  const tones = GROUND.mown.map(paint);
  const lawns = LAWNS.map((lawn): Rect => ({ west: lawn.x - lawn.halfLength, east: lawn.x + lawn.halfLength, north: lawn.z - lawn.halfWidth, south: lawn.z + lawn.halfWidth }));
  const edge = lawns[0].west;
  const inside = (rect: Rect, x: number, z: number) => x > rect.west && x < rect.east && z > rect.north && z < rect.south;
  /** Every line along which something begins or ends, each once, from the least to the greatest. */
  const lines = (values: number[], from: number, to: number) => [...new Set([from, to, ...values.filter((v) => v > from && v < to)])].sort((a, b) => a - b);
  for (let i = 0; edge + i * STRIPE < lawns[0].east - 0.01; i++) {
    const [west, east] = [edge + i * STRIPE, edge + (i + 1) * STRIPE];
    const xs = lines([...lawns, ...PAVED].flatMap((rect) => [rect.west, rect.east]), west, east);
    for (let k = 0; k + 1 < xs.length; k++) {
      const x = (xs[k] + xs[k + 1]) / 2;
      const zs = lines([...lawns, ...PAVED].flatMap((rect) => [rect.north, rect.south]), -1000, 1000);
      // Down the stripe from line to line, and one piece for as long as there is lawn.
      let north: number | null = null;
      for (let j = 0; j + 1 < zs.length; j++) {
        const z = (zs[j] + zs[j + 1]) / 2;
        const lawn = lawns.some((rect) => inside(rect, x, z)) && !PAVED.some((rect) => inside(rect, x, z));
        if (lawn && north === null) north = zs[j];
        if (lawn || north === null) continue;
        ground.lay(corners({ west: xs[k], east: xs[k + 1], north, south: zs[j] }), tones[i % 2], LIFT.stripe);
        north = null;
      }
    }
  }
}

/** The paths. The sand of all of them lies over the bands of all of them, so that where two paths meet no band crosses the sand. */
function layPaths(ground: Canvas): void {
  const [band, sand] = [paint(GROUND.pathEdge), paint(GROUND.path)];
  for (const path of PATH_LINES) {
    for (const patch of wayPatches(path, PATH_HALF + PATH_BAND)) ground.lay(patch, band, LIFT.band);
    for (const patch of wayPatches(path, PATH_HALF)) ground.lay(patch, sand, LIFT.sand);
  }
}

/** Slabs of concrete in two tones that take turns, about six metres to a side. */
function laySlabs(ground: Canvas, rect: Rect, across: number, down: number): void {
  const tones = PAVING.concrete.map(paint);
  const [wide, deep] = [(rect.east - rect.west) / across, (rect.south - rect.north) / down];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const [west, north] = [rect.west + i * wide, rect.north + j * deep];
      ground.lay(corners({ west, east: west + wide, north, south: north + deep }), tones[(i + j) % 2], LIFT.paved);
    }
  }
}

/** Tiles in two warm tones that take turns, with a row of darker ones along the edge. */
function layTerrace(ground: Canvas): void {
  const { west, east, north, south } = TERRACE;
  const edge = 0.22;
  ground.lay(corners(TERRACE), paint(PAVING.tileEdge), LIFT.tiles);
  const [across, down] = [12, 6];
  const [wide, deep] = [(east - west - edge * 2) / across, (south - north) / down];
  const tones = PAVING.tiles.map(paint);
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const [x, z] = [west + edge + i * wide, north + j * deep];
      ground.lay(corners({ west: x, east: x + wide, north: z, south: z + deep }), tones[(i + j) % 2], LIFT.tiles + 0.0005);
    }
  }
}

/** A letter or a number, its top the way it is turned. */
function write(ground: Canvas, text: string, size: number, weight: number, x: number, z: number, yaw: number, colour: THREE.Color, lift: number): void {
  const glyph = flatGlyph(text, size, weight).rotateY(yaw + Math.PI).translate(x, 0, z);
  const at = glyph.attributes.position;
  for (let i = 0; i < at.count; i += 3) ground.lay([i, i + 1, i + 2].map((k): Corner => [at.getX(k), at.getZ(k)]), colour, lift);
  glyph.dispose();
}

/** Where wheels have touched down again and again, near either end: how far along from the middle of the runway each streak begins, how long it is, and how far it is from the middle line. */
const STREAKS: readonly (readonly [from: number, long: number, side: number])[] = [
  [18.5, 7, -1.5],
  [20.4, 9, 1.35],
  [22.6, 6, -1.05],
  [23.4, 8.4, 1.9],
  [25.2, 5.6, -2.1],
  [19.6, 4.6, 2.35],
  [28.4, 6.4, 1.1],
  [30.2, 5, -1.45],
  [16.6, 5.2, 0.85],
];

function layRunway(ground: Canvas): void {
  ground.lay(corners(TARMAC), paint(PAVING.tarmac), LIFT.paved);
  const [white, rubber] = [paint(PAVING.line), paint(PAVING.rubber)];
  /** A patch along the runway: from one distance east of its middle to another, and so far to either side of a line beside its middle line. */
  const strip = (from: number, to: number, side: number, half: number): Rect => ({ west: RUNWAY.x + Math.min(from, to), east: RUNWAY.x + Math.max(from, to), north: RUNWAY.z + side - half, south: RUNWAY.z + side + half });
  for (const end of [-1, 1]) {
    for (const [from, long, side] of STREAKS) {
      // Pointed at both ends, as a wheel leaves it.
      const { west, east, north, south } = strip(end * from, end * (from + long), end * side, 0.17);
      const z = (north + south) / 2;
      ground.lay([[west, z], [west + 1.2, north], [east - 1.2, north], [east, z], [east - 1.2, south], [west + 1.2, south]], rubber, LIFT.rubber);
    }
  }
  const { halfLength, halfWidth } = RUNWAY;
  for (const side of [-1, 1]) ground.lay(corners(strip(-halfLength + 0.5, halfLength - 0.5, side * (halfWidth - MARKS.edgeIn), MARKS.edgeHalf)), white, LIFT.mark);
  const step = (MARKS.dashesTo * 2 - MARKS.dash) / (MARKS.dashes - 1);
  for (let i = 0; i < MARKS.dashes; i++) ground.lay(corners(strip(-MARKS.dashesTo + i * step, -MARKS.dashesTo + i * step + MARKS.dash, 0, MARKS.dashHalf)), white, LIFT.mark);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (const bar of MARKS.bars) ground.lay(corners(strip(end * (halfLength - MARKS.barsFrom), end * (halfLength - MARKS.barsTo), side * bar, MARKS.barHalf)), white, LIFT.mark);
      ground.lay(corners(strip(end * MARKS.aimFrom, end * MARKS.aimTo, side * MARKS.aimOut, MARKS.aimHalf)), white, LIFT.mark);
    }
  }
  for (const { text, x, z, yaw, size, weight } of RUNWAY_NUMBERS) write(ground, text, size, weight, x, z, yaw, white, LIFT.mark);
}

/** The rose: four long points, each painted on one side of its spine and white on the other, four short ones between them, a ring, and a letter past each long point. */
function layRose(ground: Canvas): void {
  const { x, z, reach, waist, small, ring, ringHalf } = ROSE_AT;
  const [navy, red, white] = [paint(PAVING.rose), paint(PAVING.north), paint(PAVING.line)];
  /** A spot so far out from the middle, so many eighths of a turn from north, the way a clock goes. */
  const spot = (out: number, eighths: number): Corner => [x + Math.sin((eighths * Math.PI) / 4) * out, z - Math.cos((eighths * Math.PI) / 4) * out];
  const sides = 32;
  for (let i = 0; i < sides; i++) {
    const [a, b] = [(i / sides) * 8, ((i + 1) / sides) * 8];
    ground.lay([spot(ring - ringHalf, a), spot(ring + ringHalf, a), spot(ring + ringHalf, b), spot(ring - ringHalf, b)], navy, LIFT.mark);
  }
  for (let i = 1; i < 8; i += 2) for (const side of [-1, 1]) ground.lay([[x, z], spot(small, i), spot(waist * 0.9, i + side)], side < 0 ? navy : white, LIFT.taxi);
  MAIN_POINTS.forEach((point, i) => {
    const colour = point === "north" ? red : navy;
    ground.lay([[x, z], spot(reach, i * 2), spot(waist, i * 2 - 1)], colour, LIFT.petal);
    ground.lay([[x, z], spot(reach, i * 2), spot(waist, i * 2 + 1)], white, LIFT.petal);
  });
  for (const { text, point, x: atX, z: atZ } of ROSE.letters) write(ground, text, ROSE.size, ROSE.weight, atX, atZ, Math.PI, point === "north" ? red : navy, LIFT.mark);
}

function layFlowers(ground: Canvas): void {
  const [petal, eye] = [paint(PAVING.petal), paint(PAVING.eye)];
  for (const bay of BAYS) {
    for (let i = 0; i < FLOWER.petals; i++) {
      const way = bay.yaw + (i / FLOWER.petals) * Math.PI * 2;
      ground.lay(round(bay.x + Math.sin(way) * FLOWER.out, bay.z + Math.cos(way) * FLOWER.out, FLOWER.radius - FLOWER.out, roundness(FLOWER.radius - FLOWER.out), way), petal, LIFT.petal);
    }
    ground.lay(round(bay.x, bay.z, FLOWER.eye, roundness(FLOWER.eye)), eye, LIFT.eye);
  }
}

/** All the paint on the ground, in one piece, from the lowest coat to the topmost: whichever is laid last is the one that shows. */
export function buildPaving(): THREE.BufferGeometry {
  const coats: { patch: readonly Corner[]; colour: THREE.Color; lift: number }[] = [];
  const ground: Canvas = { lay: (patch, colour, lift) => coats.push({ patch, colour, lift }) };
  mowLawns(ground);
  layTerrace(ground);
  layPaths(ground);
  STEPPING_STONES.forEach(({ x, z }, i) => ground.lay(round(x, z, 0.44 - (i % 2) * 0.06, 9, i), paint(PAVING.stone), LIFT.sand));
  laySlabs(ground, SLABS, 8, 4);
  for (const floor of FLOORS) laySlabs(ground, floor, 4, 3);
  layRunway(ground);
  const yellow = paint(PAVING.taxi);
  for (const line of TAXI_LINES) for (const patch of wayPatches(line, TAXI_HALF)) ground.lay(patch, yellow, LIFT.taxi);
  layRose(ground);
  layFlowers(ground);
  const drape = new Drape(getWorld("airfield").heightGrid());
  for (const { patch, colour, lift } of coats.sort((a, b) => a.lift - b.lift)) drape.lay(patch, colour, lift);
  return drape.build();
}
