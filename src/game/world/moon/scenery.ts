/**
 * Procedural scenery of the Stardust Moon: where every spire of moon rock,
 * glowing crystal, boulder, pebble, little crater and star sprout goes, and
 * the little stars that float on the Star Pool. Pure data, generated once
 * from a seed. Nothing grows tall here, so the moon stays open: from nearly
 * everywhere Milo sees the sky, the Earth and the next place to go.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import { openGround } from "../openGround";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  BALLOON,
  buildClearZones,
  BUGGY,
  CHIMES,
  DISH,
  FLAG,
  GARDEN,
  GIANT_CRYSTALS,
  HOME,
  LAUNCH_PADS,
  MICE,
  MOON_ROCKS,
  MUSIC_BOX,
  NPCS,
  PICNIC,
  POOL_STONES,
  SIGNPOST,
  SPOON,
  STANDING_STONES,
  STARS,
  STEPS,
  TELESCOPE,
  TRAMPOLINES,
} from "./layout";
import { BIG_CRATER, CRATER_SKIRT, CRATERS, POOL, STATIONS } from "./sites";
import { coastRadius, craterDistance, pathDistance, poolDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A leaning finger of grey moon rock, or a cluster of glowing crystals. */
export type SpireKind = "rock" | "crystal";

/**
 * How thick each kind of spire is at the ground, how far its leaning top
 * reaches out from its foot, and how high the tallest of its kind stands, at
 * scale 1. The models are built to fit.
 */
export const SPIRE_SIZE: Record<SpireKind, { base: number; reach: number; height: number }> = {
  rock: { base: 0.55, reach: 0.95, height: 3.4 },
  crystal: { base: 0.5, reach: 1.05, height: 2.5 },
};

/** Number of colours a crystal can glow in. */
export const CRYSTAL_TINTS = 4;
/** Number of colours a star sprout can glow in. */
export const SPROUT_TINTS = 4;

export interface SpireInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: SpireKind;
  /** The colour a crystal glows in; rock spires are all moon-grey. */
  tint: number;
}

export interface MoonRockInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** Vertical squash, so no two rocks look alike. */
  squash: number;
  /** Big rocks are obstacles; pebbles are just decoration. */
  solid: boolean;
}

/** A little crater pressed into the dust: a low ring to walk straight over. Its `scale` is how far its rim is from its middle. */
export interface CraterletInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A star sprout: a tiny glowing plant shaped like a star, no higher than Milo's knee. */
export interface SproutInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** A little star floating on the Star Pool. */
export interface PoolStarInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface MoonScenery {
  spires: SpireInstance[];
  rocks: MoonRockInstance[];
  craterlets: CraterletInstance[];
  sprouts: SproutInstance[];
  poolStars: PoolStarInstance[];
}

/** Spires stand far apart: the moon is wide and open. */
const SPIRE_SPACING = 4.2;
const PATH_MARGIN = 2.5;
/** Spires stand a little further back from the trails than rocks do: they lean, and the camera follows Milo along the trail. */
const SPIRE_PATH_MARGIN = 3.2;
/** The coast bulges out further than the average radius in places. */
const LAND_EXTENT = WORLD.islandRadius + 8;
/** Nothing tall stands on the shore, where the dust runs down into the sea of stars. */
const SHORE = 0.9;

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** The middles of the four play mats. */
const PLAY_MATS = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));

/** The clearings that stay bare: the four play mats and the singing crystals. */
const BARE_CLEARINGS = [STATIONS.luna, STATIONS.cosmo, STATIONS.nova, STATIONS.dusty, STATIONS.chimes];

/** True on the flat ground where a mini-game is played or the singing crystals lie. */
function inBareClearing(x: number, z: number): boolean {
  for (const station of BARE_CLEARINGS) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

/** Everything hand-placed that takes up a round patch of ground. */
const ROUND_THINGS = [...MOON_ROCKS, ...STANDING_STONES, ...GIANT_CRYSTALS, ...STEPS, DISH, SPOON, BUGGY, TELESCOPE, FLAG];

/** True where nothing hand-placed stands, so a sprout or a pebble is not swallowed by it. */
function clearOfThings(x: number, z: number): boolean {
  const here = { x, z };
  if (apart(HOME, here) < HOME.radius + 0.5) return false;
  if (apart(PICNIC, here) < PICNIC.radius + 0.5) return false;
  if (apart(MUSIC_BOX, here) < 1.2 || apart(SIGNPOST, here) < 0.8 || apart(BALLOON, here) < 1.6) return false;
  for (const thing of ROUND_THINGS) if (apart(thing, here) < thing.radius + 0.5) return false;
  for (const t of TRAMPOLINES) if (apart(t, here) < t.capRadius + 0.7) return false;
  for (const crystal of CHIMES) if (apart(crystal, here) < crystal.radius + 0.6) return false;
  for (const little of MICE) if (apart(little, here) < 1.4) return false;
  for (const pad of LAUNCH_PADS) if (apart(pad, here) < 1.4) return false;
  return true;
}

function randomPoint(rng: Rng): Spot {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

/** A random point in a ring around a centre, spread evenly over its area. */
function pointAround(rng: Rng, centre: Spot, inner: number, outer: number): Spot {
  const angle = rng() * Math.PI * 2;
  const radius = Math.sqrt(randRange(rng, inner * inner, outer * outer));
  return { x: centre.x + Math.cos(angle) * radius, z: centre.z + Math.sin(angle) * radius };
}

/** 0 in the middle of the moon, 1 where the land ends. */
function towardsCoast(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

/** True where something tall or heavy may stand: dry, back from the shore, not too steep, out of every clearing. */
function canStand(zones: readonly ClearZone[], x: number, z: number, steepest: number, pathMargin: number): boolean {
  if (terrainHeight(x, z) < 0.95 || towardsCoast(x, z) > SHORE) return false;
  if (terrainSlopeDegrees(x, z) > steepest) return false;
  return !inZones(zones, x, z) && pathDistance(x, z) >= pathMargin;
}

/** How near the garden of giant crystals a spire must be to grow as crystals itself, nearly every time. */
const CRYSTAL_COUNTRY = 20;

function generateSpires(rng: Rng, seed: number, zones: readonly ClearZone[]): SpireInstance[] {
  const spires: SpireInstance[] = [];
  const stand = (x: number, z: number, kind: SpireKind): boolean => {
    if (!canStand(zones, x, z, 22, SPIRE_PATH_MARGIN)) return false;
    // Room for the garden's own five giants to be told apart from what grew by itself.
    if (apart(GARDEN, { x, z }) < GARDEN.radius + 2.6) return false;
    if (spires.some((s) => Math.hypot(s.x - x, s.z - z) < SPIRE_SPACING)) return false;
    const scale = randRange(rng, 0.8, 1.25);
    // No spire lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: SPIRE_SIZE[kind].reach * scale, height: SPIRE_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    // Each colour in turn, so every one of them is seen.
    const tint = kind === "crystal" ? spires.filter((s) => s.kind === "crystal").length % CRYSTAL_TINTS : 0;
    spires.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint });
    return true;
  };
  // Crystals grow all round the garden of giant ones, whatever the rest of the moon does.
  let byGarden = 0;
  for (let attempt = 0; attempt < 3000 && byGarden < 9; attempt++) {
    const { x, z } = pointAround(rng, GARDEN, GARDEN.radius + 3, 16);
    if (stand(x, z, "crystal")) byGarden++;
  }
  for (let attempt = 0; attempt < 30000 && spires.length < 68; attempt++) {
    const { x, z } = randomPoint(rng);
    // Spires stand in loose fields, with wide bare plains between them.
    const field = fbm2D(x * 0.045 + 31, z * 0.045 - 17, seed + 5, 2);
    if (rng() > smoothstep(0.36, 0.56, field) + 0.12) continue;
    const nearGarden = apart(GARDEN, { x, z }) < CRYSTAL_COUNTRY;
    const kind: SpireKind = rng() < (nearGarden ? 0.85 : 0.2) ? "crystal" : "rock";
    stand(x, z, kind);
  }
  return spires;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], spires: readonly Spot[]): MoonRockInstance[] {
  const rocks: MoonRockInstance[] = [];
  const settle = (x: number, z: number, steepest: number): boolean => {
    if (!canStand(zones, x, z, steepest, PATH_MARGIN)) return false;
    const scale = randRange(rng, 0.8, 1.3);
    if (spires.some((s) => Math.hypot(s.x - x, s.z - z) < 2.4 + scale)) return false;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) return false;
    if (PLAY_MATS.some((mat) => coversMat(mat, { x, z, reach: scale, height: scale * 1.4 }))) return false;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.85), solid: true });
    return true;
  };
  // The outside of the Big Crater's wall has a few boulders that were thrown out when the crater was made.
  let onWall = 0;
  for (let attempt = 0; attempt < 2000 && onWall < 7; attempt++) {
    const { x, z } = pointAround(rng, BIG_CRATER, BIG_CRATER.crestRadius + 2.5, BIG_CRATER.footRadius - 1.5);
    if (settle(x, z, 30)) onWall++;
  }
  let boulders = 0;
  for (let attempt = 0; attempt < 6000 && boulders < 24; attempt++) {
    const { x, z } = randomPoint(rng);
    if (craterDistance(x, z) < BIG_CRATER.footRadius) continue;
    if (settle(x, z, 18)) boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 5000 && pebbles < 90; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.1) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** So many little craters are dealt out all over the plain first, and so many in all once the bare stretches have theirs. */
const CRATERLETS = { first: 60, all: 90 } as const;
/** A stretch is bare where nothing stands or lies so near, in metres. */
const BARE = 4;

function generateCraterlets(rng: Rng, seed: number, zones: readonly ClearZone[], obstacles: readonly (Spot & { scale: number })[]): CraterletInstance[] {
  const craterlets: CraterletInstance[] = [];
  addCraterlets(craterlets, CRATERLETS.first, 12000, rng, zones, obstacles, 0);
  // With a dealer of their own, so that everything that is dealt out later stays where it was.
  const later = createRng(seed + 61);
  addCraterlets(craterlets, CRATERLETS.all, 6000, later, zones, obstacles, BARE);
  addCraterlets(craterlets, CRATERLETS.all, 6000, later, zones, obstacles, 0);
  // Those of the bare stretches first: where a phone draws only some of them, it leaves out the last.
  return [...craterlets.slice(CRATERLETS.first), ...craterlets.slice(0, CRATERLETS.first)];
}

function addCraterlets(craterlets: CraterletInstance[], count: number, attempts: number, rng: Rng, zones: readonly ClearZone[], obstacles: readonly (Spot & { scale: number })[], bare: number): void {
  for (let attempt = 0; attempt < attempts && craterlets.length < count; attempt++) {
    const { x, z } = randomPoint(rng);
    // Many small ones and a few wide ones, like the real moon.
    const scale = 0.6 + rng() * rng();
    const y = terrainHeight(x, z);
    if (y < 1.05 || towardsCoast(x, z) > 0.84 || terrainSlopeDegrees(x, z) > 6.5) continue;
    // Level from rim to rim, so the ring lies flat in the dust.
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => Math.abs(terrainHeight(x + dx * scale, z + dz * scale) - y) > 0.2)) continue;
    if (inZones(zones, x, z, scale * 0.5) || pathDistance(x, z) < scale + 1.3) continue;
    if (craterDistance(x, z) < BIG_CRATER.footRadius + scale || poolDistance(x, z) < POOL.radius + POOL.bank + scale) continue;
    if (CRATERS.some((c) => apart(c, { x, z }) < c.radius * CRATER_SKIRT + scale)) continue;
    if (!clearOfThings(x, z)) continue;
    if (craterlets.some((c) => apart(c, { x, z }) < c.scale + scale + Math.max(bare, 0.9))) continue;
    if (obstacles.some((o) => apart(o, { x, z }) < o.scale + scale + Math.max(bare, 0.4))) continue;
    craterlets.push({ x, y, z, yaw: rng() * Math.PI * 2, scale });
  }
}

function generateSprouts(rng: Rng): SproutInstance[] {
  const sprouts: SproutInstance[] = [];
  for (let attempt = 0; attempt < 12000 && sprouts.length < 124; attempt++) {
    // Star sprouts like the rims of the little craters best, where the stardust gathers.
    const crater = CRATERS[randInt(rng, 0, CRATERS.length - 1)];
    const { x, z } = rng() < 0.62 ? pointAround(rng, crater, crater.radius * 0.85, crater.radius * 1.9) : randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    if (sprouts.some((s) => Math.hypot(s.x - x, s.z - z) < 0.95)) continue;
    sprouts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: sprouts.length % SPROUT_TINTS });
  }
  return sprouts;
}

function generatePoolStars(rng: Rng): PoolStarInstance[] {
  const poolStars: PoolStarInstance[] = [];
  const star = STARS.find((s) => s.id === "moon-star-pool");
  for (let attempt = 0; attempt < 900 && poolStars.length < 12; attempt++) {
    const { x, z } = pointAround(rng, POOL, 0, POOL.radius * 0.82);
    if (terrainHeight(x, z) > -0.2) continue;
    if (POOL_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1)) continue;
    if (star && apart(star, { x, z }) < 1.8) continue;
    if (poolStars.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1)) continue;
    poolStars.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  }
  return poolStars;
}

/** Generates all scenery for the moon. Same seed, same moon. */
export function generateScenery(seed: number = WORLD.seed): MoonScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const spires = generateSpires(rng, seed, zones);
  const rocks = generateRocks(rng, zones, spires);
  const craterlets = generateCraterlets(rng, seed, zones, [...spires, ...rocks.filter((r) => r.solid)]);
  const sprouts = generateSprouts(rng);
  const poolStars = generatePoolStars(rng);
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, jobs: LAUNCH_PADS, littleOnes: MICE });
  return { spires, rocks, craterlets, sprouts: sprouts.filter(open(0.2)), poolStars };
}

let sharedScenery: MoonScenery | null = null;

/** The scenery of the one and only Stardust Moon. */
export function getScenery(): MoonScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
