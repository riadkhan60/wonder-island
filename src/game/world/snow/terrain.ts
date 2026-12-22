/** The shape of Snowflake Hills: a pure height function with a frozen lake and two hills. */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { HILLS, LAKE, PATHS, STATIONS } from "./sites";

const BASE_HEIGHT = 1.5;
const ROLLING_AMPLITUDE = 1.3;
const ROLLING_FREQUENCY = 0.055;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.72;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast with its own outline, so this island does not look like the last one. */
export function coastRadius(angle: number): number {
  return (
    WORLD.islandRadius +
    2.6 * Math.sin(4 * angle + 1.3) +
    1.9 * Math.sin(3 * angle + 4.4) +
    1.1 * Math.sin(7 * angle + 0.4)
  );
}

/** How far a point is from the edge of the ice: negative on the lake, positive on land. */
export function lakeEdgeDistance(x: number, z: number): number {
  const dx = x - LAKE.x;
  const dz = z - LAKE.z;
  const angle = Math.atan2(dz, dx);
  // The shore wanders in and out, so the lake is a friendly blob rather than a disc.
  const radius = LAKE.radius + 1.1 * Math.sin(3 * angle + 0.6) + 0.6 * Math.sin(5 * angle + 2.2);
  return Math.hypot(dx, dz) - radius;
}

/** True on the ice, where Milo slides a little. */
export function onIce(x: number, z: number): boolean {
  return lakeEdgeDistance(x, z) < -0.4;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // Softly rolling snowfields.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE;

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  // Flat clearings for the igloo and the animal friends.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The frozen lake: a perfectly flat sheet of ice with a gentle shore.
  const edge = lakeEdgeDistance(x, z);
  if (edge < LAKE.bank) h = lerp(h, LAKE.iceHeight, smoothstep(LAKE.bank, 0, edge));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
