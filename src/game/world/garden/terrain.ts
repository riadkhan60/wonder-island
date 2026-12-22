/**
 * The shape of Dewdrop Garden: a pure height function for a green island,
 * gently rolling between the stems and dead level wherever something stands
 * or a friend waits, with a mossy hill in the west, a pond as big as a lake
 * and the stream that runs from it to the sea. Across the pond, under the
 * lily pads, lies a bar shallow enough to stand on, and a mossy islet.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance, polylineDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { HILL, ISLET, LEVEL_DISCS, PAD_LINE, PATCH, PATHS, POND, STREAM } from "./sites";

/** The height of the garden's ground. */
export const BASE_HEIGHT = 1.6;
/** How much the ground rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 0.5;
const ROLL_FREQUENCY = 0.07;
/** How far from level ground the rolling is back in full. */
const ROLL_EASE = 5;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.82;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the nearest path. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast that reaches further out in the north, past the pond, and in the south, where Milo starts. */
export function coastRadius(angle: number): number {
  // North is -z, where the sine of the angle is negative.
  const north = Math.max(0, -Math.sin(angle));
  const south = Math.max(0, Math.sin(angle));
  const across = Math.abs(Math.cos(angle));
  return (
    WORLD.islandRadius +
    2 * Math.sin(3 * angle + 0.4) +
    1.6 * Math.sin(5 * angle + 2.1) +
    1.2 * Math.sin(2 * angle + 0.9) +
    10 * north * north +
    8 * south * south +
    7 * across * across
  );
}

/** How much the ground rolls at a point: not at all on the patch or round anything that stands, fully a few steps away. */
function rolling(x: number, z: number): number {
  const { west, east, north, south } = PATCH.ground;
  const outside = Math.hypot(Math.max(west - x, 0, x - east), Math.max(north - z, 0, z - south));
  let share = smoothstep(0.5, 0.5 + ROLL_EASE, outside);
  for (const disc of LEVEL_DISCS) {
    if (share === 0) return 0;
    share = Math.min(share, smoothstep(disc.inner, disc.outer, Math.hypot(x - disc.x, z - disc.z)));
  }
  return share;
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);

  let h = BASE_HEIGHT;

  const roll = rolling(x, z);
  if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;

  const fromHill = Math.hypot(x - HILL.x, z - HILL.z);
  if (fromHill < HILL.radius) h += HILL.height * smoothstep(HILL.radius, HILL.radius * 0.15, fromHill);

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The stream from the pond to the sea: a grassy bank sloping gently down to
  // the water's edge, then a channel too deep to wade. Carving only lowers the ground.
  const fromStream = polylineDistance(STREAM.points, x, z);
  const bank = smoothstep(STREAM.halfWidth + STREAM.bank, STREAM.halfWidth, fromStream);
  if (bank > 0) h = Math.min(h, lerp(h, WORLD.seaLevel, bank));
  const channel = smoothstep(STREAM.halfWidth, STREAM.halfWidth - 1, fromStream);
  if (channel > 0) h = Math.min(h, lerp(h, STREAM.bed, channel));

  // The pond, then what stands up out of its bed: the islet, and the bar under the lily pads.
  const pond = smoothstep(POND.radius + POND.shore, POND.radius - 3, Math.hypot(x - POND.x, z - POND.z));
  if (pond > 0) {
    h = Math.min(h, lerp(h, POND.bed, pond));
    const bar = smoothstep(PAD_LINE.halfWidth + 1.4, PAD_LINE.halfWidth - 0.8, polylineDistance(PAD_LINE.points, x, z));
    if (bar > 0 && h < PAD_LINE.bed) h = lerp(h, PAD_LINE.bed, bar);
    const islet = smoothstep(ISLET.outer, ISLET.inner, Math.hypot(x - ISLET.x, z - ISLET.z));
    if (islet > 0) h = Math.max(h, lerp(POND.bed, ISLET.top, islet));
  }
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
