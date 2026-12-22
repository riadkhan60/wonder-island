/**
 * The shape of Builder's Town: a pure height function for a green island,
 * level wherever the town is being built and gently rolling everywhere else,
 * with one sand hill behind the quarry, Bea's pond in the north and the
 * stream that runs from it to the sea. Under the streets, the square, the
 * games and the houses the ground is dead level, so the digger rolls smoothly
 * and nothing stands crooked.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import type { DriveSurface } from "@/game/logic/kart";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { LEVEL_DISCS, PATHS, PAVED, POND, QUARRY, STREAM, STREET, STREETS, type LevelRect } from "./sites";

/** The height of the town's ground. */
export const BASE_HEIGHT = 1.6;
/** How much the grass rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 0.22;
const ROLL_FREQUENCY = 0.08;
/** How far from level ground the grass comes back to its full roll. */
const ROLL_EASE = 5;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.82;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;
/** Ground lower than this is under water deep enough to slow the digger to a paddle. */
const WET = 0.05;

/** Distance from a point to the middle of the nearest street or footpath. */
export function pathDistance(x: number, z: number): number {
  return Math.min(pathsDistance(STREETS, x, z), pathsDistance(PATHS, x, z));
}

/**
 * A wobbly coast that reaches further out on every side than the island's
 * plain radius: furthest in the north, past the music corner, and in the
 * south and the east, where the hut and the new road are.
 */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative; west is -x.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const west = Math.max(0, -Math.cos(angle));
  const east = Math.max(0, Math.cos(angle));
  return (
    WORLD.islandRadius +
    2.2 * Math.sin(3 * angle + 1.3) +
    1.5 * Math.sin(5 * angle + 0.4) +
    1.1 * Math.sin(2 * angle + 2.2) +
    10 * north * north +
    9 * south * south +
    5 * west * west +
    9 * east * east
  );
}

/** How far outside a rectangle a point is: 0 inside it. */
function outside(rect: LevelRect, x: number, z: number): number {
  const dx = Math.max(rect.west - x, 0, x - rect.east);
  const dz = Math.max(rect.north - z, 0, z - rect.south);
  return Math.hypot(dx, dz);
}

/**
 * How much the grass rolls at a point: not at all on a street and its verges,
 * on the square, on the ground of a game, or round a house, the hut, the lodge
 * or a friend; fully a few steps away from all of them.
 */
export function rolling(x: number, z: number): number {
  const flat = STREET.halfWidth + STREET.verge;
  let share = smoothstep(flat + 0.5, flat + 0.5 + ROLL_EASE, pathsDistance(STREETS, x, z));
  if (share === 0) return 0;
  for (const rect of PAVED) {
    share = Math.min(share, smoothstep(0.5, 0.5 + ROLL_EASE, outside(rect, x, z)));
    if (share === 0) return 0;
  }
  for (const disc of LEVEL_DISCS) {
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
    if (share === 0) return 0;
  }
  return share;
}

/** The last point the ground's height was worked out for, and that height: the digger asks about one point more than once in a moment. */
let lastX = NaN;
let lastZ = NaN;
let lastHeight = 0;

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  if (Object.is(x, lastX) && Object.is(z, lastZ)) return lastHeight;
  const height = groundHeight(x, z);
  lastX = x;
  lastZ = z;
  lastHeight = height;
  return height;
}

function groundHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    // The sea's bed, with the stream's channel running out over it: were it to end at the coast,
    // the bed would rise there like a wall, and throw a digger that comes down the stream into the air.
    return channelled(Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF), polylineDistance(STREAM.points, x, z));
  }

  let h = BASE_HEIGHT;

  // The gentle roll of the grass.
  const roll = rolling(x, z);
  if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;

  // The sand hill behind the quarry.
  const hill = QUARRY.hill;
  const fromHill = Math.hypot(x - hill.x, z - hill.z);
  if (fromHill < hill.radius) h += hill.height * smoothstep(hill.radius, hill.radius * 0.15, fromHill);

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Bea's pond. Carving only ever lowers the ground.
  const pond = smoothstep(POND.radius + POND.shore, POND.radius - 3, Math.hypot(x - POND.x, z - POND.z));
  if (pond > 0) h = Math.min(h, lerp(h, POND.bed, pond));

  // The stream from the pond to the sea: a grassy bank sloping gently down to
  // the water's edge, then a channel too deep to wade.
  const fromStream = polylineDistance(STREAM.points, x, z);
  const bank = smoothstep(STREAM.halfWidth + STREAM.bank, STREAM.halfWidth, fromStream);
  if (bank > 0) h = Math.min(h, lerp(h, WORLD.seaLevel, bank));
  return channelled(h, fromStream);
}

/** Ground with the stream's channel cut into it, so far from the middle of the stream. Carving only ever lowers the ground. */
function channelled(ground: number, fromStream: number): number {
  const channel = smoothstep(STREAM.halfWidth, STREAM.halfWidth - 1, fromStream);
  return channel > 0 ? Math.min(ground, lerp(ground, STREAM.bed, channel)) : ground;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}

/**
 * What the digger drives on at a point. The streets, the square and the
 * ground of every game are road, where it is at its fastest; the pond, the
 * stream and the edge of the sea are water, which slows it to a paddle; and
 * the grass everywhere else slows it down like sand.
 */
export function drivingSurface(x: number, z: number): DriveSurface {
  if (pathsDistance(STREETS, x, z) <= STREET.halfWidth) return "road";
  for (const rect of PAVED) if (outside(rect, x, z) === 0) return "road";
  return terrainHeight(x, z) < WET ? "water" : "sand";
}
