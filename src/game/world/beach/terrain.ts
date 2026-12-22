/** The shape of Seashell Bay: a pure height function with a shallow lagoon, a hill and a dune. */
import { distanceToSegment2D, lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { HILLS, LAGOON, PATHS, SANDBAR, STATIONS } from "./sites";

const BASE_HEIGHT = 1.4;
const ROLLING_AMPLITUDE = 1.0;
const ROLLING_FREQUENCY = 0.06;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.76;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;
/** North, as an angle: the sea bites into the island there. */
const BAY_ANGLE = -Math.PI / 2;
const BAY_DEPTH = 6;
const BAY_SPREAD = 0.5;

/** Distance from a point to the nearest trail. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** A wobbly coast with a wide bite out of the north side, where the lagoon meets the sea. */
export function coastRadius(angle: number): number {
  let fromBay = Math.abs(angle - BAY_ANGLE) % (Math.PI * 2);
  if (fromBay > Math.PI) fromBay = Math.PI * 2 - fromBay;
  const bay = BAY_DEPTH * Math.exp(-((fromBay / BAY_SPREAD) ** 2));
  return (
    WORLD.islandRadius -
    2.2 * Math.cos(2 * angle) +
    1.6 * Math.sin(5 * angle + 0.4) +
    1.0 * Math.sin(3 * angle + 0.3) -
    bay
  );
}

/**
 * How far a point is from the edge of the lagoon: negative in the lagoon and
 * in its mouth, positive on land.
 */
export function lagoonEdgeDistance(x: number, z: number): number {
  const dx = x - LAGOON.x;
  const dz = z - LAGOON.z;
  const distance = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const oval =
    distance < 1e-6
      ? LAGOON.radiusZ
      : (LAGOON.radiusX * LAGOON.radiusZ) / Math.hypot((LAGOON.radiusZ * dx) / distance, (LAGOON.radiusX * dz) / distance);
  // The shore wanders in and out, so the lagoon is a friendly blob rather than a perfect oval.
  const radius = oval + 0.9 * Math.sin(3 * angle + 0.9) + 0.5 * Math.sin(5 * angle + 2.4);
  // The mouth: a channel from the middle of the lagoon straight out to the open sea.
  const mouth = distanceToSegment2D(x, z, LAGOON.x, LAGOON.z, LAGOON.x, -WORLD.size) - LAGOON.mouthHalfWidth;
  return Math.min(distance - radius, mouth);
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  const coastT = distance / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) {
    return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  }

  // Low, soft dunes.
  let h =
    BASE_HEIGHT +
    (fbm2D(x * ROLLING_FREQUENCY, z * ROLLING_FREQUENCY, WORLD.seed, 3) - 0.5) * ROLLING_AMPLITUDE;

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d < hill.radius) h += hill.height * smoothstep(hill.radius, hill.topRadius, d);
  }

  // Flat clearings for the beach hut and the animal friends.
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    const d = Math.hypot(x - station.x, z - station.z);
    if (d < station.outer) h = lerp(h, station.height, smoothstep(station.outer, station.inner, d));
  }

  // Shore: slope down to the underwater shelf.
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));

  // The lagoon: a wide beach that slopes into shallow water. Carving only ever lowers the ground.
  const edge = lagoonEdgeDistance(x, z);
  if (edge < LAGOON.bank) h = Math.min(h, lerp(h, LAGOON.bedHeight, smoothstep(LAGOON.bank, 0, edge)));

  // A little dry sandbar in the middle of the water.
  const toSandbar = Math.hypot(x - SANDBAR.x, z - SANDBAR.z);
  const sandbar = smoothstep(SANDBAR.radius + 1.8, SANDBAR.radius * 0.4, toSandbar);
  if (sandbar > 0) h = Math.max(h, lerp(h, SANDBAR.height, sandbar));

  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
