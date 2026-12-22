/** The shape of Dino Valley: a pure height function with a lake, a river, two hills and a mountain to climb. */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance, sampleSpline } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { HILLS, LAKE, MOUNTAIN, PATHS, RIVER, RIVER_CONTROL_POINTS, STATIONS } from "./sites";

const BASE_HEIGHT = 1.6;
const ROLLING_AMPLITUDE = 1.3;
const ROLLING_FREQUENCY = 0.045;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.8;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Smooth centre line of the river, from the lake to the sea. */
export const RIVER_CENTERLINE: readonly Point2[] = sampleSpline(RIVER_CONTROL_POINTS, 8);

/** Distance from a point to the middle of the river. */
export function riverDistance(x: number, z: number): number {
  return polylineDistance(RIVER_CENTERLINE, x, z);
}

/** Distance from a point to the middle of the lake. */
export function lakeDistance(x: number, z: number): number {
  return Math.hypot(x - LAKE.x, z - LAKE.z);
}

/** Distance from a point to the middle of the mountain. */
export function mountainDistance(x: number, z: number): number {
  return Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast, with a broad cape in the south where the egg house stands. */
export function coastRadius(angle: number): number {
  return (
    WORLD.islandRadius +
    3.2 * Math.sin(3 * angle + 3.0) +
    1.9 * Math.sin(5 * angle + 1.0) +
    1.5 * Math.sin(2 * angle + 5.5)
  );
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // The mountain is smooth: the rolling of the valley floor fades out on its sides.
  const fromMountain = mountainDistance(x, z);
  const onMountain = smoothstep(MOUNTAIN.radius, MOUNTAIN.topRadius, fromMountain);

  // A gently rolling valley floor.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE * (1 - onMountain * 0.85);

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  // Bubble Mountain, with a shallow bowl in its top.
  if (onMountain > 0) {
    h += MOUNTAIN.height * onMountain;
    const { crater } = MOUNTAIN;
    if (fromMountain < crater.radius) h -= crater.depth * smoothstep(crater.radius, crater.floorRadius, fromMountain);
  }

  // Flat clearings for the egg house, the animal friends and the musical stones.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the river and the lake it comes from. Carving only ever lowers the ground.
  const riverMask = smoothstep(RIVER.halfWidth + RIVER.bank, RIVER.halfWidth * 0.5, riverDistance(x, z));
  if (riverMask > 0) h = Math.min(h, lerp(h, RIVER.bedHeight, riverMask));

  const lakeMask = smoothstep(LAKE.radius + LAKE.bank, LAKE.radius * 0.6, lakeDistance(x, z));
  if (lakeMask > 0) h = Math.min(h, lerp(h, LAKE.bedHeight, lakeMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
