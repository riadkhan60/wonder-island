/**
 * The big photograph: where everybody stands in it, all the animals of all
 * nineteen islands, and from where it is taken. They stand on the great cloud,
 * which has lain down in the middle of the runway and makes itself into broad
 * steps: the little ones in front, the tall ones at the back. In the front row
 * there is a gap, and before it a golden star: that is Milo's place.
 */
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point2 } from "@/game/world/types";
import { EVERYBODY, EXTRAS, HOSTS, type Passenger } from "./cast";
import { sizeOf } from "./sizes";

/** How high the ground is all about the runway. */
const GROUND = 1.6;

/** Where Milo stands: on the runway, before the middle of the front row. */
export const STAR: Point2 = { x: 0, z: -2.4 };

/** The paper it is on: how much wider than high that is, as photographs are, and how many pixels wide at the most. */
export const PAPER = { shape: 1.5, wide: 1024 } as const;

export interface PhotoPlace {
  who: Passenger;
  /** Where the feet are or, for a dragonfly, the middle of her; and where they look. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 for the front row, which stands on the runway; -1 for whoever flies. */
  row: number;
  flies: boolean;
}

/** One of the broad steps of the great cloud: from its front edge to its back edge, half as wide as it is, and how high it is on top. */
export interface CloudStep {
  front: number;
  back: number;
  half: number;
  top: number;
}

/** Rows: how many, how wide the first and the last of them are, how far one is behind the other, and how much higher. */
const LITTLE = { rows: 4, first: 16.5, last: 20, deep: 1, step: 0.42 } as const;
const BIG = { rows: 8, first: 22.6, last: 28.8, deep: 1.5, step: 0.9 } as const;
/** From the last row of the little ones to the first behind them. */
const RISE = 1;
/** Where the front row stands, and how wide the gap in the middle of it is. */
const FRONT = -3.4;
const GAP = 2.6;
/** A step reaches so far beyond the last shoulder on it. */
const BESIDE = 0.8;
/** Whoever is not taller than this stands with the little ones. */
const SMALL = 0.86;
/** Those at the sides look to the middle, where the camera is: so many radians for every metre. */
const TURNED = 0.03;
/** In a row with tall and small ones the tall ones are in the middle; so different they have to be for that. */
const ARCHED = 0.35;

const across = (row: readonly Passenger[]): number => row.reduce((sum, one) => sum + 2 * sizeOf(one).wide, 0);
const flies = (one: Passenger): boolean => one.world === "garden" && one.kind === "guest";

/** Fills rows of these widths one after the other, all of them equally full. */
function filled(everyone: readonly Passenger[], widths: readonly number[]): Passenger[][] {
  const full = across(everyone) / widths.reduce((sum, wide) => sum + wide, 0);
  const rows: Passenger[][] = widths.map(() => []);
  let [row, taken] = [0, 0];
  for (const one of everyone) {
    const { wide } = sizeOf(one);
    if (row < rows.length - 1 && taken + wide > widths[row] * full) [row, taken] = [row + 1, 0];
    rows[row].push(one);
    taken += 2 * wide;
  }
  return rows;
}

/**
 * A row from its left end to its right end. It comes with the smallest first,
 * and has them at both ends if there is much of a difference. Every other row
 * is filled from the right, so that a family which does not all fit into one
 * goes on right behind.
 */
function arranged(row: readonly Passenger[], r: number): readonly Passenger[] {
  if (sizeOf(row[row.length - 1]).tall - sizeOf(row[0]).tall >= ARCHED) return [...row.filter((_, i) => i % 2 === 0), ...row.filter((_, i) => i % 2 === 1).reverse()];
  return r % 2 === 0 ? row : [...row].reverse();
}

const inRows = ({ rows, first, last }: { rows: number; first: number; last: number }): number[] => Array.from({ length: rows }, (_, i) => first + ((last - first) * i) / (rows - 1));

function arrangement(): { places: PhotoPlace[]; steps: CloudStep[] } {
  const standing = [...EVERYBODY, ...HOSTS, ...EXTRAS].filter((one) => !flies(one));
  const byHeight = (some: Passenger[]) => some.sort((a, b) => sizeOf(a).tall - sizeOf(b).tall);
  const little = byHeight(standing.filter((one) => sizeOf(one).tall <= SMALL));
  const big = byHeight(standing.filter((one) => sizeOf(one).tall > SMALL));
  const [front, ...others] = inRows(LITTLE);
  const widths = [front - GAP, ...others, ...inRows(BIG)];
  const rows = [...filled(little, widths.slice(0, LITTLE.rows)), ...filled(big, widths.slice(LITTLE.rows))];

  const places: PhotoPlace[] = [];
  const steps: CloudStep[] = [];
  let [z, y] = [FRONT, GROUND];
  rows.forEach((row, r) => {
    const deep = r < LITTLE.rows ? LITTLE.deep : BIG.deep;
    if (r > 0) {
      const before = r <= LITTLE.rows ? LITTLE.deep : BIG.deep;
      z -= (before + deep) / 2;
      y += r < LITTLE.rows ? LITTLE.step : r === LITTLE.rows ? RISE : BIG.step;
      steps.push({ front: z + deep / 2, back: z - deep / 2, half: widths[r] / 2 + BESIDE, top: y });
    }
    const spread = widths[r] / across(row);
    let x = -widths[r] / 2;
    for (const who of arranged(row, r)) {
      const half = sizeOf(who).wide * spread;
      x += half;
      const at = r > 0 ? x : x + (Math.sign(x) * GAP) / 2;
      places.push({ who, x: at, y, z, yaw: -at * TURNED, row: r, flies: false });
      x += half;
    }
  });
  // In twos over both ends of the last rows, the inner ones a little higher.
  EVERYBODY.filter(flies).forEach((who, i) => {
    const [side, inner] = [i % 2 === 0 ? 1 : -1, i < 2];
    places.push({ who, x: side * (inner ? 9.4 : 13), y: y + (inner ? 4.6 : 3.6), z: z + 1, yaw: -side * 0.35, row: -1, flies: true });
  });
  return { places, steps };
}

const { places, steps } = arrangement();

export const PHOTO_PLACES: readonly PhotoPlace[] = places;

/** The great cloud's steps, the lowest first. */
export const GREAT_STEPS: readonly CloudStep[] = steps;

/** How high the steps are at a place, or -Infinity beside them. */
export function onTheSteps(x: number, z: number): number {
  const step = GREAT_STEPS.find(({ front, back }) => z <= front && z > back);
  return step && Math.abs(x) <= step.half ? step.top : -Infinity;
}

/** The whole of the great cloud: half as wide as it is, how far back it goes, and how high it stands up behind the last row, with its face over everybody. */
export const GREAT_CLOUD = { half: 17, back: -22.4, top: 17.2 } as const;

/** What is on the picture: everybody, and the face of the great cloud over them. */
export const PHOTO_FRAME = { half: 16.2, bottom: GROUND - 0.4, top: GREAT_CLOUD.top, front: FRONT + 1, back: GREAT_CLOUD.back } as const;

/** How high up the camera is held, how near it comes at the most, and how much of the screen the picture may fill: across, and up and down. */
const EYE = 8;
const NEAREST = 8;
const FARTHEST = 80;
const FILLS = { across: 0.94, along: 0.86 } as const;

/** The outermost of all there is to be seen, on one side: how far out, how high up and how far back. */
const OUTLINE: readonly { x: number; y: number; z: number }[] = [
  { x: 9, y: PHOTO_FRAME.bottom, z: STAR.z + 0.6 },
  ...PHOTO_PLACES.filter((place) => place.x > 0).map(({ who, x, y, z }) => ({ x: x + sizeOf(who).wide, y: y + sizeOf(who).tall, z })),
  { x: 8, y: GREAT_CLOUD.top, z: GREAT_CLOUD.back + 3 },
];

/** Where the camera looks from `z`, up or down, to have as much air over them as under them; and how much of the screen they fill. */
function from(z: number, aspect: number): { pitch: number; fills: boolean } {
  const angles = OUTLINE.map((point) => Math.atan2(point.y - EYE, z - point.z));
  const pitch = (Math.max(...angles) + Math.min(...angles)) / 2;
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const [up, ahead] = [Math.sin(pitch), Math.cos(pitch)];
  const fills = OUTLINE.some((point) => {
    const [dy, dz] = [point.y - EYE, z - point.z];
    const far = dz * ahead + dy * up;
    return point.x > far * tall * aspect * FILLS.across || Math.abs(dy * ahead - dz * up) > far * tall * FILLS.along;
  });
  return { pitch, fills };
}

let taken: { aspect: number; shot: Readonly<ShotRuntime> } | null = null;

/** The shot of the picture on a screen of this shape: from the south, from as near as has all of them in it. */
export function photoShot(aspect: number): Readonly<ShotRuntime> {
  if (taken?.aspect === aspect) return taken.shot;
  let [near, far] = [NEAREST, FARTHEST];
  while (far - near > 0.05) {
    const middle = (near + far) / 2;
    if (from(middle, aspect).fills) near = middle;
    else far = middle;
  }
  const { pitch } = from(far, aspect);
  const away = far - STAR.z;
  taken = { aspect, shot: { x: 0, y: EYE, z: far, lookX: 0, lookY: EYE + Math.tan(pitch) * away, lookZ: STAR.z } };
  return taken.shot;
}
