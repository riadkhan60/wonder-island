/**
 * The shape of Cogwheel City: a pure height function for a round, level
 * island with a canal cut into it from the west and one green hill. The banks
 * of the canal and the shore all round slope gently, so whoever is in the
 * water, walking or hovering, can always come up out of it, on either side.
 */
import { distanceToSegment2D, lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { slopeDegrees } from "../heights";
import { roadNearest } from "./circuit";
import { WORLD } from "./config";
import { CANAL, CIRCUIT, HILL, LEVEL_SITES, PATHS } from "./sites";

/** The height of the city's level ground. */
export const BASE_HEIGHT = 1.6;
/** The green outside the race road rolls a little: how much, how many rolls to a unit of ground, and how far it takes to begin. */
const ROLL_HEIGHT = 0.35;
const ROLL_FREQUENCY = 0.09;
const ROLL_FROM = CIRCUIT.halfWidth + 2.5;
const ROLL_EASE = 5;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.95;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;
/** How much the canal's bank rises for every metre where the water meets it, and how far out from there its bed is reached. */
const BANK_RISE = 0.7;
const BANK_FOOT = 1.2;

/** The coast: a gently wobbly ring. */
export function coastRadius(angle: number): number {
  return WORLD.islandRadius + 1.3 * Math.sin(3 * angle + 0.4) + Math.sin(5 * angle + 1.9);
}

/** How far a point is from the edge of the canal's water: less than nothing in it. */
export function canalDistance(x: number, z: number): number {
  return Math.hypot(Math.max(0, x - CANAL.end), z - CANAL.z) - CANAL.halfWidth;
}

/** How far a point is from the nearest street's edge: nothing or less on it. */
export function pathDistance(x: number, z: number): number {
  let best = Infinity;
  for (const { points, half } of PATHS) {
    for (let i = 0; i + 1 < points.length; i++) {
      best = Math.min(best, distanceToSegment2D(x, z, points[i].x, points[i].z, points[i + 1].x, points[i + 1].z) - half);
    }
  }
  return best;
}

/** A smooth curve over a width, from one height to another, that climbs so much a metre where it starts and where it ends. `t` goes from 0 to 1 along it. */
function curve(t: number, width: number, from: number, climbFrom: number, to: number, climbTo: number): number {
  const s = 1 - t;
  return s * s * (1 + 2 * t) * from + t * t * (3 - 2 * t) * to + t * s * width * (s * climbFrom - t * climbTo);
}

/** The height of the canal's bank at a distance from its water: all but straight where the two meet, so that no teeth show along the edge. */
function bankHeight(d: number): number {
  if (d >= CANAL.bank) return BASE_HEIGHT;
  if (d >= 0) return curve(d / CANAL.bank, CANAL.bank, WORLD.seaLevel, BANK_RISE, BASE_HEIGHT, 0);
  if (d <= -BANK_FOOT) return CANAL.bed;
  return curve((d + BANK_FOOT) / BANK_FOOT, BANK_FOOT, CANAL.bed, 0, WORLD.seaLevel, BANK_RISE);
}

/** How much the green rolls at a point: only outside the race road, and not round anything that stands or along a street. */
function rolling(x: number, z: number): number {
  const road = roadNearest(x, z);
  // The road runs with the city on its left.
  if (road.side <= ROLL_FROM) return 0;
  let share = smoothstep(ROLL_FROM, ROLL_FROM + ROLL_EASE, road.distance);
  share = Math.min(share, smoothstep(0.5, ROLL_EASE, pathDistance(x, z)));
  for (const site of LEVEL_SITES) {
    if (share === 0) return 0;
    share = Math.min(share, smoothstep(site.radius + 0.2, site.radius + 4, Math.hypot(x - site.x, z - site.z)));
  }
  return share;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const canal = canalDistance(x, z);
  const bank = bankHeight(canal);
  if (coastT >= 1) return Math.min(bank, Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF));
  let h = bank;
  if (canal > CANAL.bank) {
    const roll = rolling(x, z) * smoothstep(CANAL.bank, CANAL.bank + ROLL_EASE, canal);
    if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;
    const hill = Math.hypot(x - HILL.x, z - HILL.z) / HILL.radius;
    if (hill < 1) h += HILL.height * (1 - smoothstep(0, 1, hill));
  }
  if (coastT > COAST_START) h = Math.min(h, lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT)));
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
