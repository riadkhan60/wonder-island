/** The shape of Maple Meadow: a pure height function with a pond, a brook and two hills. */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance, sampleSpline } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { BROOK, BROOK_CONTROL_POINTS, HILLS, PATHS, POND, STATIONS } from "./sites";

const BASE_HEIGHT = 1.5;
const ROLLING_AMPLITUDE = 1.3;
const ROLLING_FREQUENCY = 0.055;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.76;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Smooth centre line of the brook, from the pond to the sea. */
export const BROOK_CENTERLINE: readonly Point2[] = sampleSpline(BROOK_CONTROL_POINTS, 8);

/** Distance from a point to the middle of the brook. */
export function brookDistance(x: number, z: number): number {
  return polylineDistance(BROOK_CENTERLINE, x, z);
}

/** Distance from a point to the middle of the pond. */
export function pondDistance(x: number, z: number): number {
  return Math.hypot(x - POND.x, z - POND.z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast, so the island reads as a friendly blob rather than a disc. */
export function coastRadius(angle: number): number {
  return (
    WORLD.islandRadius +
    2.6 * Math.sin(3 * angle + 2.0) +
    1.7 * Math.sin(4 * angle + 0.6) +
    1.1 * Math.sin(2 * angle + 5.1)
  );
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // A gently rolling meadow.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE;

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  // Flat clearings for the pumpkin house and the animal friends.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the brook and the pond it comes from. Carving only ever lowers the ground.
  const brookMask = smoothstep(BROOK.halfWidth + BROOK.bank, BROOK.halfWidth * 0.5, brookDistance(x, z));
  if (brookMask > 0) h = Math.min(h, lerp(h, BROOK.bedHeight, brookMask));

  const pondMask = smoothstep(POND.radius + POND.bank, POND.radius * 0.6, pondDistance(x, z));
  if (pondMask > 0) h = Math.min(h, lerp(h, POND.bedHeight, pondMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
