/**
 * The shape of Sparkle Reef: a pure height function with the long coral
 * ridge, two sandy mounds, the flat bed the sunken ship lies on and gently
 * rolling sand between them. All round it the sand slopes down and falls
 * away into the deep.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { HILLS, PATHS, RIDGE, SHIP_BED, STATIONS } from "./sites";

export const BASE_HEIGHT = 1.6;
/** The sand rolls gently, as the tide left it. */
const ROLLING_AMPLITUDE = 1;
const ROLLING_FREQUENCY = 0.04;
/** Fraction of the edge radius where the sand starts sloping down to the deep. */
const COAST_START = 0.8;
/** Height of the sand at the edge of the reef: just inside the blue of the deep. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the line along the top of the coral ridge. */
export function ridgeDistance(x: number, z: number): number {
  return polylineDistance(RIDGE.line, x, z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/**
 * How far from the middle the reef reaches in a direction. A wobbly round
 * shape that reaches furthest out in the north-west, behind the coral ridge,
 * and a little further in the south, behind the submarine.
 */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative; west is -x.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const northWest = Math.max(0, Math.cos(angle + Math.PI * 0.75));
  return (
    WORLD.islandRadius +
    2 * Math.sin(3 * angle + 1.83) +
    1.5 * Math.sin(5 * angle + 2.2) +
    1.2 * Math.sin(2 * angle + 4.1) +
    1.5 * north * north +
    3 * south * south +
    6 * northWest * northWest
  );
}

/** How far the coral ridge lifts the ground above the sand at a point: its full height along its top, nothing beyond its foot. */
export function ridgeLift(x: number, z: number): number {
  const d = ridgeDistance(x, z);
  if (d >= RIDGE.footWidth) return 0;
  return RIDGE.height * smoothstep(RIDGE.footWidth, RIDGE.topWidth, d);
}

/** Ground height at a world position. The blue of the deep begins at 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  const lift = ridgeLift(x, z);

  // Gently rolling sand. The ridge is smooth old coral: the rolling fades out as it rises.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) *
      ROLLING_AMPLITUDE *
      (1 - Math.min(1, (lift / RIDGE.height) * 3) * 0.9);

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  h += lift;

  // Flat clearings for the submarine, the animal friends and the singing shells, and the wide bed the ship lies on.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }
  const bed = Math.hypot(x - SHIP_BED.x, z - SHIP_BED.z);
  if (bed < SHIP_BED.outer) h = lerp(h, SHIP_BED.height, smoothstep(SHIP_BED.outer, SHIP_BED.inner, bed));

  // The edge of the reef: slope down into the deep.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
