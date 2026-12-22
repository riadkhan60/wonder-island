/** The shape of Rainbow Forest: a pure height function with a river, a pond and two hills. */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance, sampleSpline } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { HILLS, PATHS, POND, RIVER, RIVER_CONTROL_POINTS, STATIONS } from "./sites";

const BASE_HEIGHT = 1.5;
const ROLLING_AMPLITUDE = 1.5;
const ROLLING_FREQUENCY = 0.05;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.7;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Smooth centre line of the river, west to east. */
export const RIVER_CENTERLINE: readonly Point2[] = sampleSpline(RIVER_CONTROL_POINTS, 8);

/** Distance from a point to the middle of the river. */
export function riverDistance(x: number, z: number): number {
  return polylineDistance(RIVER_CENTERLINE, x, z);
}

/** Distance from a point to the nearest footpath. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** Wobbly coast so the island reads as a friendly blob rather than a disc. */
export function coastRadius(angle: number): number {
  return (
    WORLD.islandRadius +
    3.2 * Math.sin(3 * angle + 0.8) +
    1.8 * Math.sin(5 * angle + 2.1) +
    1.2 * Math.sin(2 * angle + 4.0)
  );
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // Gently rolling meadow.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE;

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  // Flat clearings for the home and the animal friends.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Beach: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the river bed and the pond. Carving only ever lowers the ground.
  const toRiver = riverDistance(x, z);
  const riverMask = smoothstep(RIVER.halfWidth + RIVER.bank, RIVER.halfWidth * 0.45, toRiver);
  if (riverMask > 0) h = Math.min(h, lerp(h, RIVER.bedHeight, riverMask));

  const toPond = Math.hypot(x - POND.x, z - POND.z);
  const pondMask = smoothstep(POND.radius + POND.bank, POND.radius * 0.55, toPond);
  if (pondMask > 0) h = Math.min(h, lerp(h, POND.bedHeight, pondMask));

  // A little dry islet in the middle of the pond.
  const isletMask = smoothstep(POND.isletRadius + 1.6, POND.isletRadius * 0.4, toPond);
  if (isletMask > 0) h = Math.max(h, lerp(h, POND.isletHeight, isletMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}

/** True where Milo is allowed to stand: dry land or shallow water. */
export function isWalkable(x: number, z: number): boolean {
  return terrainHeight(x, z) > WORLD.deepWaterLimit;
}
