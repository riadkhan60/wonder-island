/**
 * The shape of Storybook Castle: a pure height function for a green park
 * round a moat, with the castle's own level island inside it. The land is
 * level under everything that stands and along the course of the Gallop, and
 * rolls a little everywhere else; there is one hill in the north, with the
 * orchard on it; two brooks run in shallow beds down to the sea; and the
 * banks of the moat slope gently, so a child can always walk down to the
 * water and back up.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { roundedLoop, type Track, type TrackNearest } from "../track";
import { WORLD } from "./config";
import { BANK, BROOK, BROOKS, COURSE_CORNERS, COURSE_HALF, FORD, HILL, LEVEL_DISCS, MOAT, PATHS, PATH_HALF } from "./sites";

/** The height of the level land. */
export const BASE_HEIGHT = 1.6;
/** How much the grass rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 0.9;
const ROLL_FREQUENCY = 0.055;
const ROLL_EASE = 6;
/** Fraction of the coast radius where the land starts sloping to the sea outside. */
const COAST_START = 0.88;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the nearest path. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** The coast: a wobbly ring that reaches further out in the four main directions, where the den, the maze, the orchard and the start are. */
export function coastRadius(angle: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return WORLD.islandRadius + 1.6 * Math.sin(3 * angle + 0.7) + 1.2 * Math.sin(5 * angle + 2.1) + 8 * (c * c * c * c + s * s * s * s);
}

// ---------------------------------------------------------------------------
// The course of the Gallop
// ---------------------------------------------------------------------------

/** The middle line of the course, once round the castle. */
export const COURSE: Track = roundedLoop(COURSE_CORNERS, 1);
/** One lap of the Gallop. */
export const COURSE_LAP = COURSE.length;

/** The ground is laid out in squares, each with a list of the stretches of the course that come within `NEAR` of it, so the nearest is found without looking all the way round. */
const SQUARE = 8;
const NEAR = 16;
const STRETCHES = new Map<number, number[]>();
const squareOf = (v: number) => Math.floor(v / SQUARE) + 64;
for (let i = 0; i + 1 < COURSE.xs.length; i++) {
  const x = (COURSE.xs[i] + COURSE.xs[i + 1]) / 2;
  const z = (COURSE.zs[i] + COURSE.zs[i + 1]) / 2;
  const reach = NEAR + 1;
  for (let ix = squareOf(x - reach); ix <= squareOf(x + reach); ix++) {
    for (let iz = squareOf(z - reach); iz <= squareOf(z + reach); iz++) {
      const key = ix * 128 + iz;
      const list = STRETCHES.get(key);
      if (list) list.push(i);
      else STRETCHES.set(key, [i]);
    }
  }
}

/** The nearest point of the course to a spot: how far round the lap it is, how far away, and how far to the right of the middle. Null further away than 16. */
export function courseNearest(x: number, z: number): TrackNearest | null {
  const list = STRETCHES.get(squareOf(x) * 128 + squareOf(z));
  if (!list) return null;
  const { xs, zs, along } = COURSE;
  // Compared by their squares, which is much quicker: this is asked for every hoof on the ground.
  let nearest = Infinity;
  let at = 0;
  let side = 0;
  for (const i of list) {
    const ex = xs[i + 1] - xs[i];
    const ez = zs[i + 1] - zs[i];
    const lengthSq = ex * ex + ez * ez || 1;
    const t = Math.min(1, Math.max(0, ((x - xs[i]) * ex + (z - zs[i]) * ez) / lengthSq));
    const dx = x - (xs[i] + ex * t);
    const dz = z - (zs[i] + ez * t);
    const squared = dx * dx + dz * dz;
    if (squared >= nearest) continue;
    nearest = squared;
    at = along[i] + (along[i + 1] - along[i]) * t;
    // Right of the way it runs: (-dirZ, dirX).
    side = (dx * -ez + dz * ex) / Math.sqrt(lengthSq);
  }
  const distance = Math.sqrt(nearest);
  return distance > NEAR ? null : { along: at, distance, side };
}

/** How far a point is from the middle of the course, or Infinity when it is further than 16. */
export function courseDistance(x: number, z: number): number {
  return courseNearest(x, z)?.distance ?? Infinity;
}

// ---------------------------------------------------------------------------
// The water
// ---------------------------------------------------------------------------

/** How far a point is outside a rectangle with rounded corners round the moat's middle: less than nothing inside it. */
function outsideOf(shape: { halfX: number; halfZ: number; corner: number }, x: number, z: number): number {
  const dx = Math.abs(x - MOAT.x) - (shape.halfX - shape.corner);
  const dz = Math.abs(z - MOAT.z) - (shape.halfZ - shape.corner);
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - shape.corner;
}

/** How far a point is from the nearest edge of the moat: less than nothing in the water, more on either bank. */
export function moatDistance(x: number, z: number): number {
  return Math.max(outsideOf(MOAT.outer, x, z), -outsideOf(MOAT.inner, x, z));
}

/** True on the castle's own island, inside the moat. */
export function insideMoat(x: number, z: number): boolean {
  return outsideOf(MOAT.inner, x, z) < 0;
}

/** Distance from a point to the middle of the nearest brook. */
export function brookDistance(x: number, z: number): number {
  return Math.min(...BROOKS.map((brook) => pathsDistance([brook.points], x, z)));
}

/** A smooth curve over a width, from one height to another, that climbs so much a metre where it starts and where it ends. `t` goes from 0 to 1 along it. */
function curve(t: number, width: number, from: number, climbFrom: number, to: number, climbTo: number): number {
  const s = 1 - t;
  return s * s * (1 + 2 * t) * from + t * t * (3 - 2 * t) * to + t * s * width * (s * climbFrom - t * climbTo);
}

/**
 * The height of the bank at a distance from the moat's edge. It is all but
 * straight where the water meets it: the ground is drawn in squares of two
 * flat triangles, and any bend there would show as saw-teeth along the edge
 * of the water.
 */
function bankHeight(d: number): number {
  const { level, water, rise, bed, depth } = BANK;
  if (d >= level) return BASE_HEIGHT;
  if (d >= water) return curve((d - water) / (level - water), level - water, WORLD.seaLevel, rise, BASE_HEIGHT, 0);
  if (d <= bed) return depth;
  return curve((d - bed) / (water - bed), water - bed, depth, 0, WORLD.seaLevel, rise);
}

/** How high the bed of the moat comes up at the ford: the depth of the bed anywhere else. */
function fordBed(x: number, z: number): number {
  if (x > 0) return BANK.depth;
  return lerp(FORD.depth, BANK.depth, smoothstep(FORD.half, FORD.half + FORD.ease, Math.abs(z - FORD.z)));
}

/** How much the grass rolls at a point: not at all along the water, on the course, on a path or round anything that stands; fully a few steps away from all of them. */
function rolling(x: number, z: number, moat: number): number {
  let share = smoothstep(BANK.level + 1, BANK.level + 1 + ROLL_EASE, moat);
  if (share === 0) return 0;
  share = Math.min(share, smoothstep(COURSE_HALF + 1.5, COURSE_HALF + 1.5 + ROLL_EASE, courseDistance(x, z)));
  if (share === 0) return 0;
  share = Math.min(share, smoothstep(PATH_HALF + 0.5, PATH_HALF + 0.5 + ROLL_EASE, pathDistance(x, z)));
  for (const disc of LEVEL_DISCS) {
    if (share === 0) return 0;
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
  }
  return share;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  const moat = moatDistance(x, z);
  if (insideMoat(x, z) && moat >= BANK.level) return BASE_HEIGHT;
  let h = Math.max(bankHeight(moat), fordBed(x, z));
  if (moat > BANK.level) {
    const roll = rolling(x, z, moat);
    if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;
    h += HILL.height * smoothstep(HILL.radius, HILL.radius * 0.12, Math.hypot(x - HILL.x, z - HILL.z));
    const brook = brookDistance(x, z);
    if (brook < BROOK.half + BROOK.ease) h -= BROOK.depth * smoothstep(BROOK.half + BROOK.ease, BROOK.half, brook);
  }
  // The outer shore: slope down to the shelf.
  if (coastT > COAST_START) h = Math.min(h, lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT)));
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
