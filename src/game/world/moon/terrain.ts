/**
 * The shape of the Stardust Moon: a pure height function with the Big Crater
 * and its ring-shaped wall, nine little craters, a pool the sea of stars has
 * run into, and two hills. All round it lies the sea of stars.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { BIG_CRATER, CRATER_FLOOR, CRATER_SKIRT, CRATERS, GATE, HILLS, PATHS, POOL, STATIONS, type CraterSite } from "./sites";

export const BASE_HEIGHT = 1.6;
/** The moon's ground rolls more gently than an island's. */
const ROLLING_AMPLITUDE = 1;
const ROLLING_FREQUENCY = 0.04;
/** Fraction of the coast radius where the land starts sloping to the sea of stars. */
const COAST_START = 0.8;
/** Height of the shelf under the sea of stars at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the Big Crater. */
export function craterDistance(x: number, z: number): number {
  return Math.hypot(x - BIG_CRATER.x, z - BIG_CRATER.z);
}

/** Distance from a point to the middle of the Star Pool. */
export function poolDistance(x: number, z: number): number {
  return Math.hypot(x - POOL.x, z - POOL.z);
}

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A nearly round coast that reaches a little further out in the north, behind the Big Crater, and in the south, behind the rocket. */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  return (
    WORLD.islandRadius +
    2.4 * Math.sin(3 * angle + 1.9) +
    1.6 * Math.sin(5 * angle + 0.6) +
    1.2 * Math.sin(2 * angle + 2.4) +
    6 * north * north +
    4 * south * south
  );
}

/** How much a point lies in the gap in the Big Crater's wall: 1 right in it, 0 everywhere the wall stands whole. */
export function gateShare(x: number, z: number): number {
  const d = craterDistance(x, z);
  if (d < 1e-6) return 0;
  const towards = ((x - BIG_CRATER.x) * GATE.dirX + (z - BIG_CRATER.z) * GATE.dirZ) / d;
  return smoothstep(GATE.shut, GATE.open, towards);
}

/** How high the top of the Big Crater's wall stands above the plain, on the side a point is on. */
export function crestHeight(x: number, z: number): number {
  return BIG_CRATER.wallHeight * (1 - GATE.lowered * gateShare(x, z));
}

/**
 * How far the Big Crater lifts the ground above the plain at a point: its
 * floor in the middle, up the inside of the wall to the crest, and down the
 * outside to nothing at its foot.
 */
export function craterLift(x: number, z: number): number {
  const d = craterDistance(x, z);
  if (d >= BIG_CRATER.footRadius) return 0;
  const crest = crestHeight(x, z);
  if (d <= BIG_CRATER.floorRadius) return BIG_CRATER.floorHeight;
  if (d <= BIG_CRATER.crestRadius) {
    return lerp(BIG_CRATER.floorHeight, crest, smoothstep(BIG_CRATER.floorRadius, BIG_CRATER.crestRadius, d));
  }
  return crest * smoothstep(BIG_CRATER.footRadius, BIG_CRATER.crestRadius, d);
}

/** How far a little crater raises (its rim) or lowers (its floor) the ground at a point. */
export function dip(crater: CraterSite, x: number, z: number): number {
  const d = Math.hypot(x - crater.x, z - crater.z);
  const skirt = crater.radius * CRATER_SKIRT;
  if (d >= skirt) return 0;
  if (d >= crater.radius) return crater.rim * smoothstep(skirt, crater.radius, d);
  return -crater.depth + (crater.depth + crater.rim) * smoothstep(crater.radius * CRATER_FLOOR, crater.radius, d);
}

/** Ground height at a world position. The sea of stars lies at 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  const lift = craterLift(x, z);

  // Gently rolling moon dust. The Big Crater is smooth: the rolling fades out as its wall goes up.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) *
      ROLLING_AMPLITUDE *
      (1 - Math.min(1, (lift / BIG_CRATER.wallHeight) * 3) * 0.9);

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  h += lift;

  for (const crater of CRATERS) h += dip(crater, x, z);

  // Flat clearings for the rocket, the animal friends and the singing crystals.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the shelf under the sea of stars.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // Carve the Star Pool. Carving only ever lowers the ground.
  const poolMask = smoothstep(POOL.radius + POOL.bank, POOL.radius * 0.6, poolDistance(x, z));
  if (poolMask > 0) h = Math.min(h, lerp(h, POOL.bedHeight, poolMask));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
