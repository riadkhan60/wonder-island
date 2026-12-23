/**
 * The shape of Lantern Fair: a pure height function for a round green island
 * with a lake in the middle. The meadow is level round the lake and rises to
 * broad hills in the north and the east; the marble run is sunk into it all
 * the way round; and outside the run the land rolls on down to the beach.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "../curves";
import { slopeDegrees } from "../heights";
import { WORLD } from "./config";
import { nearestOnWay, runFloor, runHalf, troughHeight, type OnRun } from "./run";
import { DISH, HILLS, LAKE, LAKE_BANK, LEVEL_DISCS, PATHS, PATH_HALF, RUN } from "./sites";

/** The height of the level land round the lake. */
export const BASE_HEIGHT = 1.8;
/** How much the grass rolls, from the bottom of a dip to the top of a rise, and how many rolls to a unit of ground. */
const ROLL_HEIGHT = 1.1;
const ROLL_FREQUENCY = 0.055;
const ROLL_EASE = 6;
/** Hills that meet add up only a little: the nearer to a power of one, the more they do. */
const HILL_POWER = 3;
/** Fraction of the coast radius where the land starts sloping to the sea. */
const COAST_START = 0.845;
/** Height of the underwater shelf at the coast radius. */
const SHELF_HEIGHT = -0.6;
const SEABED_MIN = -4;
const SEABED_FALLOFF = 9;

/** Distance from a point to the middle of the nearest path. */
export function pathDistance(x: number, z: number): number {
  return pathsDistance(PATHS, x, z);
}

/** The coast: a wobbly ring that reaches further out in the four main directions. */
export function coastRadius(angle: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // As wide on the slant as it is straight across: the marble run's corners lie out there.
  return WORLD.islandRadius + 1.5 * Math.sin(3 * angle + 1.9) + 1.3 * Math.sin(5 * angle + 0.4) + 3 + 14 * c * c * s * s;
}

/** How far a point is from the edge of the lake: less than nothing in the water. */
export function lakeDistance(x: number, z: number): number {
  return Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.radius;
}

/** The hills at a point: where two meet the ground goes smoothly from one to the other. */
function hillHeight(x: number, z: number): number {
  let sum = 0;
  for (const hill of HILLS) {
    const rise = hill.height * smoothstep(hill.radius, hill.top, Math.hypot(x - hill.x, z - hill.z));
    sum += rise ** HILL_POWER;
  }
  return sum ** (1 / HILL_POWER);
}

const DISC_HEIGHTS = LEVEL_DISCS.map((disc) => BASE_HEIGHT + hillHeight(disc.x, disc.z));

/** The meadow by itself, with neither lake nor run in it: hills, a gentle roll of the grass, and level ground round everything that stands. */
function meadowHeight(x: number, z: number): number {
  let roll = smoothstep(PATH_HALF + 0.5, PATH_HALF + 0.5 + ROLL_EASE, pathDistance(x, z));
  if (roll > 0) roll = Math.min(roll, smoothstep(LAKE_BANK.level, LAKE_BANK.level + ROLL_EASE, lakeDistance(x, z)));
  let h = BASE_HEIGHT + hillHeight(x, z);
  if (roll > 0) h += (fbm2D(x * ROLL_FREQUENCY, z * ROLL_FREQUENCY, WORLD.seed, 2) - 0.5) * ROLL_HEIGHT * roll;
  for (let i = 0; i < LEVEL_DISCS.length; i++) {
    const disc = LEVEL_DISCS[i];
    const away = Math.hypot(x - disc.x, z - disc.z);
    if (away < disc.outer) h = lerp(DISC_HEIGHTS[i], h, smoothstep(disc.inner, disc.outer, away));
  }
  return h;
}

/** The bank of the lake: all but straight where the water meets it, as any bend there would show as saw-teeth along the edge of the water. */
function lakeHeight(d: number, land: number): number {
  const { level, bed, rise } = LAKE_BANK;
  if (d >= level) return land;
  if (d <= bed) return LAKE.depth;
  const [from, to, climbFrom, climbTo, width, t] = d >= 0 ? [WORLD.seaLevel, land, rise, 0, level, d / level] : [LAKE.depth, WORLD.seaLevel, 0, rise, -bed, (d - bed) / -bed];
  const s = 1 - t;
  return s * s * (1 + 2 * t) * from + t * t * (3 - 2 * t) * to + t * s * width * (s * climbFrom - t * climbTo);
}

/** From 0 to 1 as a bank goes from one height to another: straight for most of its way and rounded at both ends, so that it is no steeper than it must be. */
const ROUNDED = 0.22;
function banked(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < ROUNDED) return (t * t) / (2 * ROUNDED * (1 - ROUNDED));
  if (t > 1 - ROUNDED) return 1 - ((1 - t) * (1 - t)) / (2 * ROUNDED * (1 - ROUNDED));
  return (t - ROUNDED / 2) / (1 - ROUNDED);
}

/** How deep inside a channel a spot is, less than nothing outside it; and how much of the ground there is the run's to shape. */
function reachOf(on: OnRun): { inside: number; share: number } {
  const inside = runHalf(on.way, on.along) - on.distance;
  return { inside, share: banked((inside + RUN.lip + RUN.meet) / RUN.meet) };
}

/** Over how many metres, either side of the middle between them, one channel gives way to the other at the fork. */
const FORK_EASE = 1.6;
/** How little say the meadow has inside a channel where the two ways meet: so little that it cannot be seen. */
const LAND_SAY = 0.004;

/** The big dish: round and smooth from its middle up to its rim, and down again to the meadow outside. */
function withDish(x: number, z: number, land: number): number {
  const away = Math.hypot(x - DISH.x, z - DISH.z);
  if (away >= DISH.radius + DISH.meet) return land;
  const t = away / DISH.radius;
  if (t <= 1) return BASE_HEIGHT - DISH.deep + (DISH.deep + DISH.rim) * t * t * (2 - t * t);
  return lerp(BASE_HEIGHT + DISH.rim, land, smoothstep(0, DISH.meet, away - DISH.radius));
}

/** The meadow with the marble run sunk into it. */
function withRun(x: number, z: number, land: number): number {
  const run = nearestOnWay("run", x, z);
  const short = nearestOnWay("short", x, z);
  const only = run && short ? null : (run ?? short);
  if (only) return lerp(land, runFloor(only.way, only.along) + troughHeight(only.way, only.along, only.side), reachOf(only).share);
  if (!run || !short) return land;
  const a = reachOf(run);
  const b = reachOf(short);
  const runHeight = runFloor("run", run.along) + troughHeight("run", run.along, run.side);
  const shortHeight = runFloor("short", short.along) + troughHeight("short", short.along, short.side);
  // Where they lie side by side a bank goes straight from the lip of one to the lip of the other.
  const pastRun = Math.max(0, -a.inside - RUN.lip);
  const pastShort = Math.max(0, -b.inside - RUN.lip);
  const gap = pastRun + pastShort;
  const bank = lerp(runHeight, shortHeight, banked(0.5 - (a.inside - b.inside) / (2 * Math.max(gap, FORK_EASE))));
  const between = run.side >= 0 && short.side <= 0 ? 1 : smoothstep(FORK_EASE, 0, Math.min(pastRun, pastShort));
  const beside = between * smoothstep(0, 0.3, Math.min(a.share, b.share)) * smoothstep(1.4 * RUN.meet, RUN.meet, gap);
  if (beside >= 1) return bank;
  // Further apart, the meadow comes in between, and each has the more say the nearer it is.
  const sayRun = a.share / (1 - a.share + LAND_SAY);
  const sayShort = b.share / (1 - b.share + LAND_SAY);
  return lerp((sayRun * runHeight + sayShort * shortHeight + land) / (sayRun + sayShort + 1), bank, beside);
}

/** Ground height at a world position. Sea level is 0. */
export function terrainHeight(x: number, z: number): number {
  const coastT = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  if (coastT >= 1) return Math.max(SEABED_MIN, SHELF_HEIGHT - (coastT - 1) * SEABED_FALLOFF);
  const lake = lakeDistance(x, z);
  let h = lake < LAKE_BANK.bed ? LAKE.depth : withRun(x, z, withDish(x, z, meadowHeight(x, z)));
  if (lake < LAKE_BANK.level) h = lakeHeight(lake, h);
  if (coastT > COAST_START) h = lerp(h, SHELF_HEIGHT, smoothstep(COAST_START, 1, coastT));
  return h;
}

/** Steepness of the ground in degrees (0 = flat). */
export function terrainSlopeDegrees(x: number, z: number, epsilon = 0.5): number {
  return slopeDegrees(terrainHeight, x, z, epsilon);
}
