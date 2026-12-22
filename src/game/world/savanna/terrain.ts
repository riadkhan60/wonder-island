/** The shape of Sunny Savanna: a pure height function with a watering hole, a river, two hills and Table Rock to climb. */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance, sampleSpline } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { HILLS, LAKE, PATHS, RIVER, RIVER_CONTROL_POINTS, STATIONS, TABLE_ROCK } from "./sites";

const BASE_HEIGHT = 1.6;
const ROLLING_AMPLITUDE = 1.2;
const ROLLING_FREQUENCY = 0.04;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.8;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Where Table Rock's two slopes meet the ledge between them. */
const LEDGE_OUTER = TABLE_ROCK.ledge.radius + TABLE_ROCK.ledge.width / 2;
const LEDGE_INNER = TABLE_ROCK.ledge.radius - TABLE_ROCK.ledge.width / 2;

/** Smooth centre line of the river, from the watering hole to the sea. */
export const RIVER_CENTERLINE: readonly Point2[] = sampleSpline(RIVER_CONTROL_POINTS, 8);

/** Distance from a point to the middle of the river. */
export function riverDistance(x: number, z: number): number {
  return polylineDistance(RIVER_CENTERLINE, x, z);
}

/** Distance from a point to the middle of the watering hole. */
export function lakeDistance(x: number, z: number): number {
  return Math.hypot(x - LAKE.x, z - LAKE.z);
}

/** Distance from a point to the middle of Table Rock. */
export function rockDistance(x: number, z: number): number {
  return Math.hypot(x - TABLE_ROCK.x, z - TABLE_ROCK.z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast, with a broad cape in the south where the grass hut stands. */
export function coastRadius(angle: number): number {
  return (
    WORLD.islandRadius +
    3.4 * Math.sin(3 * angle + 1.6) +
    2.0 * Math.sin(5 * angle) +
    1.6 * Math.sin(2 * angle + 1.2)
  );
}

/**
 * How far up Table Rock a point is, from 0 at its foot to 1 on its top: a
 * climb to the ledge, a flat step round, and a second climb to the top.
 */
export function rockRise(x: number, z: number): number {
  const d = rockDistance(x, z);
  if (d >= TABLE_ROCK.radius) return 0;
  const { share } = TABLE_ROCK.ledge;
  return share * smoothstep(TABLE_ROCK.radius, LEDGE_OUTER, d) + (1 - share) * smoothstep(LEDGE_INNER, TABLE_ROCK.topRadius, d);
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // Table Rock is smooth: the rolling of the grassland fades out as its sides rise.
  const onRock = smoothstep(TABLE_ROCK.radius, LEDGE_OUTER, rockDistance(x, z));

  // Gently rolling grassland.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE * (1 - onRock * 0.9);

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  h += TABLE_ROCK.height * rockRise(x, z);

  // Flat clearings for the grass hut, the animal friends and the little drums.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the river and the watering hole it comes from. Carving only ever lowers the ground.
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
