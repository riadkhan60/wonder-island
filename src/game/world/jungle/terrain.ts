/**
 * The shape of Jungle Falls: a pure height function with a high plateau, the
 * pool on its top that feeds the waterfall, the plunge pool the waterfall
 * lands in, a river from there to the sea, and two little hills.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance, sampleSpline } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { HILLS, PATHS, PLATEAU, POOL, RIVER, RIVER_CONTROL_POINTS, SKY_POOL, STATIONS } from "./sites";

export const BASE_HEIGHT = 1.6;
const ROLLING_AMPLITUDE = 1.3;
const ROLLING_FREQUENCY = 0.045;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.8;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** The path behind the waterfall is level, at the height of the ground around it. */
const BEHIND_THE_FALLS = PATHS[2];
const WALKWAY_HALF_WIDTH = 2.2;

/** Smooth centre line of the river, from the plunge pool to the sea. */
export const RIVER_CENTERLINE: readonly Point2[] = sampleSpline(RIVER_CONTROL_POINTS, 8);

/** Distance from a point to the middle of the river. */
export function riverDistance(x: number, z: number): number {
  return polylineDistance(RIVER_CENTERLINE, x, z);
}

/** Distance from a point to the middle of the plunge pool. */
export function poolDistance(x: number, z: number): number {
  return Math.hypot(x - POOL.x, z - POOL.z);
}

/** Distance from a point to the middle of the plateau. */
export function plateauDistance(x: number, z: number): number {
  return Math.hypot(x - PLATEAU.x, z - PLATEAU.z);
}

/** Distance from a point to the middle of the pool on top of the plateau. */
export function skyPoolDistance(x: number, z: number): number {
  return Math.hypot(x - SKY_POOL.x, z - SKY_POOL.z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast that reaches further out in the north, round the plateau, and a little in the south, behind the hut. */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  return (
    WORLD.islandRadius +
    3.2 * Math.sin(3 * angle + 0.7) +
    2.2 * Math.sin(5 * angle + 2.1) +
    1.4 * Math.sin(2 * angle + 0.4) +
    8 * north * north +
    5 * south * south
  );
}

/** How much the side of the plateau a point is on faces the waterfall: 1 straight south, 0 from about 60 degrees round. */
export function faceShare(x: number, z: number): number {
  const d = plateauDistance(x, z);
  if (d < 1e-6) return 0;
  return smoothstep(0.5, 0.92, (z - PLATEAU.z) / d);
}

/** How far the slope of the plateau runs from its rim to its foot, on the side a point is on. */
export function plateauRun(x: number, z: number): number {
  return lerp(PLATEAU.run, PLATEAU.faceRun, faceShare(x, z));
}

/** How far up the plateau a point is, from 0 at its foot to 1 on its top. */
export function plateauRise(x: number, z: number): number {
  const d = plateauDistance(x, z);
  if (d <= PLATEAU.topRadius) return 1;
  const u = 1 - (d - PLATEAU.topRadius) / plateauRun(x, z);
  if (u <= 0) return 0;
  const s = smoothstep(0, 1, u);
  // Under the falls the slope is nearly straight: steep all the way down, but nowhere too steep to scramble up.
  return lerp(s, 0.7 * u + 0.3 * s, faceShare(x, z));
}

/** How far from the middle of the plunge pool its dry bank begins, on the side a point is on. */
export function poolReach(x: number, z: number): number {
  const d = poolDistance(x, z);
  // 1 on the side towards the falls, where the path behind the water runs.
  const towardsFalls = d > 1e-6 ? Math.max(0, (POOL.z - z) / d) : 0;
  return POOL.radius + lerp(POOL.bank, POOL.fallsBank, smoothstep(0.55, 0.95, towardsFalls));
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  const rise = plateauRise(x, z);

  // Gently rolling jungle floor. The plateau is smooth: the rolling fades out as its sides go up.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE * (1 - Math.min(1, rise * 3) * 0.9);

  // The path behind the waterfall is level.
  const walkway = polylineDistance(BEHIND_THE_FALLS, x, z);
  if (walkway < WALKWAY_HALF_WIDTH + 3) h = lerp(h, BASE_HEIGHT, smoothstep(WALKWAY_HALF_WIDTH + 3, WALKWAY_HALF_WIDTH, walkway));

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  h += PLATEAU.height * rise;

  // The pool on top of the plateau, that the waterfall pours out of.
  const sky = skyPoolDistance(x, z);
  if (sky < SKY_POOL.radius + 1) h -= SKY_POOL.depth * smoothstep(SKY_POOL.radius + 1, SKY_POOL.radius - 0.8, sky);

  // Flat clearings for the hut, the animal friends and the singing logs.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the river and the plunge pool it comes from. Carving only ever lowers the ground.
  const riverMask = smoothstep(RIVER.halfWidth + RIVER.bank, RIVER.halfWidth * 0.5, riverDistance(x, z));
  if (riverMask > 0) h = Math.min(h, lerp(h, RIVER.bedHeight, riverMask));

  const poolMask = smoothstep(poolReach(x, z), POOL.radius * 0.6, poolDistance(x, z));
  if (poolMask > 0) h = Math.min(h, lerp(h, POOL.bedHeight, poolMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
