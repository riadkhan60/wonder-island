/**
 * The shape of Breezy Peaks: a pure height function with one big mountain
 * filling the north, a flat crest along its top, a lake just past its western
 * foot and gently rolling meadows round the village in the south. The sled
 * run down its western side is painted on, not carved, so it never makes the
 * mountain any steeper.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import type { Ground } from "../types";
import { SNOW_LINE, WORLD } from "./config";
import { runCover } from "./run";
import { LAKE, MOUNTAIN, PATHS, STATIONS } from "./sites";

export const BASE_HEIGHT = 1.6;
/** The meadows roll gently. */
const ROLLING_AMPLITUDE = 1.1;
const ROLLING_FREQUENCY = 0.045;
/** Bumps and hollows on the mountain's sides, so they look like rock under the snow rather than a smooth cone. */
const ROCKY_AMPLITUDE = 0.7;
const ROCKY_FREQUENCY = 0.06;
/** How far the edge of the snow wanders above and below the snow line. */
const SNOW_WANDER = 3;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.8;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** Distance from a point to the line along the mountain's crest. */
export function crestDistance(x: number, z: number): number {
  return polylineDistance(MOUNTAIN.crest, x, z);
}

/** Distance from a point to the middle of the lake. */
export function lakeDistance(x: number, z: number): number {
  return Math.hypot(x - LAKE.x, z - LAKE.z);
}

/**
 * A wobbly coast that reaches further out in the north, behind the mountain,
 * in the west, round the lake, and furthest in the south, round the village.
 */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative; west is -x.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const west = Math.max(0, -Math.cos(angle));
  return (
    WORLD.islandRadius +
    2.5 * Math.sin(3 * angle + 0.4) +
    1.8 * Math.sin(5 * angle + 1.3) +
    1.2 * Math.sin(2 * angle + 2.6) +
    6 * north * north +
    10 * south * south +
    6 * west * west
  );
}

/**
 * How the slope of the mountain falls away from its crest to its foot, as a
 * share of its height already come down: it starts gently off the flat crest,
 * runs at an even steepness down the middle, and eases out onto the meadow at
 * the foot, so there is no sharp edge anywhere.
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

/** How far up the mountain a point is, from 0 at its foot and beyond to 1 on its crest. */
export function mountainRise(x: number, z: number): number {
  const d = crestDistance(x, z);
  return 1 - descent((d - MOUNTAIN.crestWidth) / (MOUNTAIN.footWidth - MOUNTAIN.crestWidth));
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  const rise = mountainRise(x, z);

  // Gently rolling meadows, fading out as the mountain rises so its crest is flat.
  let h = BASE_HEIGHT + (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE * (1 - rise);

  // The mountain, with bumps on its sides but none on its crest or out on the meadow.
  h += MOUNTAIN.height * rise;
  h += (fbm2D(x * ROCKY_FREQUENCY, z * ROCKY_FREQUENCY, WORLD.seed + 31, 3) - 0.5) * ROCKY_AMPLITUDE * 4 * rise * (1 - rise);

  // Flat clearings for the chalet, the animal friends, the bells and the cable car.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The lake. Carving only ever lowers the ground.
  const lakeMask = smoothstep(LAKE.radius + LAKE.shore, LAKE.radius - 3, lakeDistance(x, z));
  if (lakeMask > 0) h = Math.min(h, lerp(h, LAKE.bed, lakeMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}

/**
 * How much of the ground at a point is snow, from 0 (green) to 1 (white):
 * white above a snow line that wanders up and down the mountain's sides, and
 * on the sled run all the way down.
 */
export function snowCover(x: number, z: number, height = terrainHeight(x, z)): number {
  const wander = (fbm2D(x * 0.08, z * 0.08, WORLD.seed + 77, 2) - 0.5) * 2 * SNOW_WANDER;
  const line = SNOW_LINE + wander;
  return Math.max(smoothstep(line - 0.8, line + 0.8, height), runCover(x, z));
}

/** What Milo's feet land on: snow on the upper mountain and the sled run, grass everywhere else. */
export function groundAt(x: number, z: number): Ground {
  return snowCover(x, z) > 0.5 ? "snow" : "grass";
}
