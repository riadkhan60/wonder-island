/**
 * The shape of Skylark Airfield: a pure height function for a wide green
 * island, level across its middle where the runway is, with a shallow lagoon
 * in the north, a hill in the west, a low rise under the pine wood in the
 * east, and a rock of its own for the lighthouse out in the sea.
 */
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import type { Point2 } from "../types";
import { WORLD } from "./config";
import { HILLS, LAGOON, LAWNS, LAWN_EASE, LEVEL_DISCS, PATHS, PATH_HALF, ROCK } from "./sites";

/** The height of the level land. */
export const BASE_HEIGHT = 1.6;
/** How much the grass rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 1.2;
const ROLL_FREQUENCY = 0.05;
const ROLL_EASE = 7;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.86;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;
/** The bed of the lagoon: ankle deep, and level, at a depth where the sea has no foam: calm and blue as on a map. */
export const LAGOON_BED = -0.25;
/** From the edge of the lagoon the bank takes this far to reach the level land. */
const LAGOON_BANK = 6.5;

/** Distance from a point to the middle of the nearest path. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** How strongly a direction points a given way, falling off to nothing `wide` radians away. */
function towards(angle: number, way: number, wide: number): number {
  const off = Math.abs(((angle - way + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return smoothstep(wide, 0, off);
}

/** The coast: a wobbly ring that reaches further out round the two far corners of the lagoon. */
export function coastRadius(angle: number): number {
  const wobble = 2 * Math.sin(3 * angle + 0.7) + 1.5 * Math.sin(5 * angle + 2.1);
  return WORLD.islandRadius + wobble + 17 * towards(angle, -2.16, 0.62) + 17 * towards(angle, -0.98, 0.62) + 7 * towards(angle, -Math.PI / 2, 0.5) - 4 * towards(angle, 0.72, 0.3);
}

/** How far outside the edge of the lagoon a point is, near enough: less than nothing in the water. */
export function lagoonDistance(x: number, z: number): number {
  const u = Math.abs(x - LAGOON.x) / LAGOON.halfLength;
  const v = Math.abs(z - LAGOON.z) / LAGOON.halfWidth;
  const p = LAGOON.square;
  const f = (u ** p + v ** p) ** (1 / p);
  if (f === 0) return -Math.min(LAGOON.halfLength, LAGOON.halfWidth);
  // The distance along the line to the middle, which near the edge is close to the shortest one.
  const out = Math.hypot(x - LAGOON.x, z - LAGOON.z);
  return out * (1 - 1 / f);
}

/** A place on the lagoon, or the first one so many metres out on the water on the way from there to its middle. */
export function onLagoon(x: number, z: number, out: number): Point2 {
  const back = lagoonDistance(x, z) + out;
  if (back <= 0) return { x, z };
  const share = 1 - back / Math.hypot(x - LAGOON.x, z - LAGOON.z);
  return { x: LAGOON.x + (x - LAGOON.x) * share, z: LAGOON.z + (z - LAGOON.z) * share };
}

/** How far a point is from the level lawns of the airfield; 0 on them. */
function offLawns(x: number, z: number): number {
  let best = Infinity;
  for (const lawn of LAWNS) {
    const dx = Math.max(0, Math.abs(x - lawn.x) - lawn.halfLength);
    const dz = Math.max(0, Math.abs(z - lawn.z) - lawn.halfWidth);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** The hills at a point: where two meet the ground goes smoothly from one to the other. */
function hillHeight(x: number, z: number): number {
  let sum = 0;
  for (const hill of HILLS) sum += (hill.height * smoothstep(hill.radius, hill.top, Math.hypot(x - hill.x, z - hill.z))) ** 3;
  return Math.cbrt(sum);
}

const DISC_HEIGHTS = LEVEL_DISCS.map((disc) => BASE_HEIGHT + hillHeight(disc.x, disc.z));

/** The meadow by itself: hills, a gentle roll of the grass, and level ground round everything that stands. */
function meadowHeight(x: number, z: number): number {
  const open = smoothstep(0, LAWN_EASE, offLawns(x, z));
  const hills = hillHeight(x, z) * open;
  const roll = open * smoothstep(PATH_HALF + 0.5, PATH_HALF + 0.5 + ROLL_EASE, pathDistance(x, z));
  let h = BASE_HEIGHT + hills;
  if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;
  for (let i = 0; i < LEVEL_DISCS.length; i++) {
    const disc = LEVEL_DISCS[i];
    const away = Math.hypot(x - disc.x, z - disc.z);
    if (away < disc.outer) h = lerp(DISC_HEIGHTS[i], h, smoothstep(disc.inner, disc.outer, away));
  }
  return h;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const rock = ROCK.height * smoothstep(ROCK.radius, ROCK.top, Math.hypot(x - ROCK.x, z - ROCK.z));
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const sea = coastT >= 1 ? Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF) : 0;
  if (coastT >= 1) return rock > 0 ? lerp(sea, ROCK.height, rock / ROCK.height) : sea;
  const lagoon = lagoonDistance(x, z);
  let h = lagoon <= 0 ? LAGOON_BED : meadowHeight(x, z);
  if (lagoon > 0 && lagoon < LAGOON_BANK) h = lerp(LAGOON_BED, h, smoothstep(0, 1, clamp(lagoon / LAGOON_BANK, 0, 1)));
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));
  return rock > 0 ? Math.max(h, lerp(h, ROCK.height, rock / ROCK.height)) : h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
