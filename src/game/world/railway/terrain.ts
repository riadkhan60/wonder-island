/**
 * The shape of Whistle Junction: a pure height function for a green island,
 * dead level under every rail, platform and building and gently rolling
 * between them, with a heather hill in the south-west, a pond in the
 * north-east and a stream that runs from it under the viaduct to the sea.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { HEATHER_HILL, LEVEL_DISCS, LEVEL_RECTS, PATHS, POND, STREAM, type LevelRect } from "./sites";
import { trackDistance } from "./tracks";

/** The height of the island's level ground, and of every sleeper laid on it. */
export const BASE_HEIGHT = 1.6;
/** How much the grass rolls, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 0.7;
const ROLL_FREQUENCY = 0.07;
/** Level ground either side of the middle of a track, and how far beyond it the grass comes back to its full roll. */
const RAIL_LEVEL = 3;
const ROLL_EASE = 6;
const COAST_START = 0.82;
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the nearest footpath. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast that reaches furthest out in the south, where Milo starts, and in the north, past the number line. */
export function coastRadius(angle: number): number {
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const side = Math.abs(Math.cos(angle));
  return (
    WORLD.islandRadius +
    2 * Math.sin(3 * angle + 0.6) +
    1.4 * Math.sin(5 * angle + 2.1) +
    1.2 * Math.sin(2 * angle + 1.1) +
    8 * north * north +
    12 * south * south +
    8 * side * side
  );
}

/** How far outside a rectangle a point is: 0 inside it. */
export function outsideRect(rect: LevelRect, x: number, z: number): number {
  return Math.hypot(Math.max(rect.west - x, 0, x - rect.east), Math.max(rect.north - z, 0, z - rect.south));
}

/** How much the grass rolls at a point: not at all by a track, a platform, a building or a friend, and fully a few steps away. */
export function rolling(x: number, z: number): number {
  let share = smoothstep(RAIL_LEVEL, RAIL_LEVEL + ROLL_EASE, trackDistance(x, z));
  if (share === 0) return 0;
  for (const rect of LEVEL_RECTS) {
    share = Math.min(share, smoothstep(0.5, 0.5 + ROLL_EASE, outsideRect(rect, x, z)));
    if (share === 0) return 0;
  }
  for (const disc of LEVEL_DISCS) {
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
    if (share === 0) return 0;
  }
  return share;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);

  let h = BASE_HEIGHT;
  const roll = rolling(x, z);
  if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.45) * ROLL_HEIGHT * roll;

  const hill = HEATHER_HILL;
  const fromHill = Math.hypot(x - hill.x, z - hill.z);
  if (fromHill < hill.radius) h += hill.height * smoothstep(hill.radius, hill.radius * 0.12, fromHill);

  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The pond and the stream only ever lower the ground.
  const pond = smoothstep(POND.radius + POND.shore, POND.radius - 2.4, Math.hypot(x - POND.x, z - POND.z));
  if (pond > 0) h = Math.min(h, lerp(h, POND.bed, pond));
  const fromStream = polylineDistance(STREAM.points, x, z);
  const bank = smoothstep(STREAM.halfWidth + STREAM.bank, STREAM.halfWidth, fromStream);
  if (bank > 0) h = Math.min(h, lerp(h, WORLD.seaLevel, bank));
  const channel = smoothstep(STREAM.halfWidth, STREAM.halfWidth - 1.2, fromStream);
  if (channel > 0) h = Math.min(h, lerp(h, STREAM.bed, channel));
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
