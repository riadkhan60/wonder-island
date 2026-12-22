/**
 * The shape of Puffin Harbour: a pure height function for a ring of green
 * land round a wide bay. The land is level along the shore and rolls a
 * little inland, with one hill in the south-west for the cottages; the bank
 * slopes gently down to the water all the way round, so a child can always
 * walk down to it and back up; and a channel in the north lets the sea in.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { BANK, BAY, HILL, LEVEL_DISCS, MOUTH, PATHS, ROAD_HALF, ROCK } from "./sites";

/** The height of the level land. */
export const BASE_HEIGHT = 1.6;
/** Height of the ground at the foot of the bank, just out of the water. */
const FOOT_HEIGHT = 0.3;
/** How much the grass rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 0.3;
const ROLL_FREQUENCY = 0.08;
const ROLL_EASE = 5;
/** Fraction of the coast radius where the land starts sloping to the sea outside. */
const COAST_START = 0.86;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the nearest road or path. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** The outer coast: a wobbly ring that reaches further out in the four main directions, where the roads and buildings are. */
export function coastRadius(angle: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return WORLD.islandRadius + 1.6 * Math.sin(3 * angle + 0.7) + 1.2 * Math.sin(5 * angle + 2.1) + 8 * (c * c * c * c + s * s * s * s);
}

/** How far a point is from the edge of the bay itself: less than nothing in the water, more on the land. */
export function bayDistance(x: number, z: number): number {
  const dx = Math.abs(x - BAY.x) - (BAY.halfX - BAY.corner);
  const dz = Math.abs(z - BAY.z) - (BAY.halfZ - BAY.corner);
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - BAY.corner;
}

/** How far a point is from the nearest edge of the harbour's water (the bay and its mouth, but not Puffin Rock): less than nothing in the water. */
export function shoreDistance(x: number, z: number): number {
  const mouth = Math.max(Math.abs(x - MOUTH.x) - MOUTH.halfWidth, z - MOUTH.from);
  const rock = ROCK.radius - Math.hypot(x - ROCK.x, z - ROCK.z);
  return Math.max(Math.min(bayDistance(x, z), mouth), rock);
}

/** The height of the bank at a distance from the water's edge. */
function bankHeight(d: number): number {
  if (d >= BANK.level) return BASE_HEIGHT;
  if (d >= BANK.foot) return lerp(FOOT_HEIGHT, BASE_HEIGHT, smoothstep(BANK.foot, BANK.level, d));
  return lerp(BANK.depth, FOOT_HEIGHT, smoothstep(BANK.bed, BANK.foot, d));
}

/** How much the grass rolls at a point: not at all along the shore, on a road or round anything that stands; fully a few steps away from all of them. */
function rolling(x: number, z: number, shore: number): number {
  let share = smoothstep(BANK.level + 1, BANK.level + 1 + ROLL_EASE, shore);
  if (share === 0) return 0;
  share = Math.min(share, smoothstep(ROAD_HALF + 0.5, ROAD_HALF + 0.5 + ROLL_EASE, pathDistance(x, z)));
  for (const disc of LEVEL_DISCS) {
    if (share === 0) return 0;
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
  }
  return share;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const shore = shoreDistance(x, z);
  const bank = bankHeight(shore);
  if (coastT >= 1) return Math.min(bank, Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF));
  let h = bank;
  if (shore > BANK.level) {
    const roll = rolling(x, z, shore);
    if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;
    h += HILL.height * smoothstep(HILL.radius, HILL.top, Math.hypot(x - HILL.x, z - HILL.z));
  }
  // The outer shore: slope down to the shelf, and never up out of the channel.
  if (coastT > COAST_START) h = Math.min(h, lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT)));
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
