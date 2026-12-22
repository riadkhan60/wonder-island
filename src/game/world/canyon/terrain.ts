/**
 * The shape of Turbo Canyon: a pure height function for a flat red desert
 * with wind-combed ripples in its sand, a few low dunes, a bank either side
 * of the canyon in the north and a shallow pool at the oasis. Under the road,
 * the games and the village the ground is dead level, so a kart rolls
 * smoothly and nothing stands crooked.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { roadDistance, roadWithin } from "./circuit";
import { CANYON_BANKS, CIRCUIT, DUNES, LEVEL_DISCS, OASIS, PATHS, PAVED } from "./sites";

/** The height of the desert floor. */
export const BASE_HEIGHT = 1.6;
/** The ripples in the sand: how high from trough to crest, and how many to a unit of ground. */
const RIPPLE_HEIGHT = 0.26;
const RIPPLE_FREQUENCY = 0.11;
/** How far from level ground the ripples come back to their full height. */
const RIPPLE_EASE = 6;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.82;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;
/** Ground lower than this is under water deep enough to slow a kart to a paddle. */
const WET = 0.05;

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/**
 * A wobbly coast that reaches further out on every side than the island's
 * plain radius: furthest in the south, round the village, and a little less
 * in the west, the east and the north, where houses stand near the sea.
 */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative; west is -x.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const west = Math.max(0, -Math.cos(angle));
  const east = Math.max(0, Math.cos(angle));
  return (
    WORLD.islandRadius +
    2.5 * Math.sin(3 * angle + 0.9) +
    1.6 * Math.sin(5 * angle + 2.1) +
    1.2 * Math.sin(2 * angle + 0.3) +
    6 * north * north +
    14 * south * south +
    8 * west * west +
    5 * east * east
  );
}

/**
 * How a bank falls away from its crest to its foot, as a share of its height
 * already come down: gently off the crest, evenly down the middle, and easing
 * out onto the desert floor, so there is no sharp edge anywhere.
 */
function descent(u: number): number {
  const ease = 0.25;
  const steepness = 1 / (1 - ease);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < ease) return (steepness * u * u) / (2 * ease);
  if (u > 1 - ease) return 1 - (steepness * (1 - u) * (1 - u)) / (2 * ease);
  return steepness * (u - ease / 2);
}

/** How far outside a rectangle a point is: 0 inside it. */
function outside(rect: { west: number; east: number; north: number; south: number }, x: number, z: number): number {
  const dx = Math.max(rect.west - x, 0, x - rect.east);
  const dz = Math.max(rect.north - z, 0, z - rect.south);
  return Math.hypot(dx, dz);
}

/**
 * How much the sand ripples at a point: not at all on the road and its
 * verges, where a game is played, in the pit lane, or round the village, the
 * houses and the friends; fully a few steps away from all of them.
 */
export function rippling(x: number, z: number): number {
  const flat = CIRCUIT.halfWidth + CIRCUIT.verge;
  // On the road or its verges, quickly: not at all.
  if (roadWithin(x, z, flat + 0.5)) return 0;
  let share = smoothstep(flat + 0.5, flat + 0.5 + RIPPLE_EASE, roadDistance(x, z, flat + RIPPLE_EASE + 2));
  if (share === 0) return 0;
  for (const rect of PAVED) {
    share = Math.min(share, smoothstep(0.5, 0.5 + RIPPLE_EASE, outside(rect, x, z)));
    if (share === 0) return 0;
  }
  for (const disc of LEVEL_DISCS) {
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
    if (share === 0) return 0;
  }
  return share;
}

/** How far up one of the canyon's banks a point is: 0 on the desert floor, 1 along a bank's crest. */
function bankRise(bank: (typeof CANYON_BANKS)[number], x: number, z: number): number {
  const d = polylineDistance(bank.ridge, x, z);
  if (d >= bank.foot) return 0;
  return 1 - descent((d - bank.crest) / (bank.foot - bank.crest));
}

/** The last point the ground's height was worked out for, and that height: a kart asks about one point more than once in a moment. */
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
  // On the road, quickly, for everyone driving on it asks at every step: it is dead level all the way round.
  if (roadWithin(x, z, CIRCUIT.halfWidth)) return BASE_HEIGHT;
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  let h = BASE_HEIGHT;

  // Ripples the wind has combed into the sand.
  const ripple = rippling(x, z);
  if (ripple > 0) h += (fbm2D(x * RIPPLE_FREQUENCY, z * RIPPLE_FREQUENCY, WORLD.seed, 2) - 0.5) * RIPPLE_HEIGHT * ripple;

  // Low round dunes.
  for (const dune of DUNES) {
    const d = Math.hypot(x - dune.x, z - dune.z);
    if (d < dune.radius) h += dune.height * smoothstep(dune.radius, dune.radius * 0.15, d);
  }

  // The banks either side of the canyon.
  for (const bank of CANYON_BANKS) h += bank.height * bankRise(bank, x, z);

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The pool of the oasis. Carving only ever lowers the ground.
  const pool = smoothstep(OASIS.radius + OASIS.shore, OASIS.radius - 3, Math.hypot(x - OASIS.x, z - OASIS.z));
  if (pool > 0) h = Math.min(h, lerp(h, OASIS.bed, pool));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}

/** What a kart's wheels are on: the road or something paved, loose sand, or water. */
export type DrivingSurface = "road" | "sand" | "water";

/**
 * What a kart drives on at a point. The circuit, the three game sites and
 * the pit lane are road, where a kart is at its fastest; everything else dry
 * is sand, which slows it down; and the pool of the oasis and the edge of the
 * sea are water, which slows it to a paddle.
 */
export function drivingSurface(x: number, z: number): DrivingSurface {
  if (roadWithin(x, z, CIRCUIT.halfWidth)) return "road";
  for (const rect of PAVED) if (outside(rect, x, z) === 0) return "road";
  return terrainHeight(x, z) < WET ? "water" : "sand";
}
