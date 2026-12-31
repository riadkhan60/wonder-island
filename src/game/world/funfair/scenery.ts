/**
 * What grows at Lantern Fair: round lime trees, tall poplars and low blossom
 * trees in loose groups between the stands and out along the shore, bushes,
 * boulders, and the small tufts and meadow flowers between them. Pure data,
 * generated once from a seed. Nothing hard stands in the marble run or near
 * enough to it to be in the ball's way.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import type { ClearZone } from "../types";
import { growWelcome } from "../welcome";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, HOME, JUMPING_CLOTHS, MUSIC_BOX, NPCS, SHOW_DRUMS, SOFT_ANIMALS, STANDING, buildClearZones } from "./layout";
import { nearestOnRun, runHalf } from "./run";
import { GOLF_SITE, LAKE, PATH_HALF, SPAWN, STAGE_SITE } from "./sites";
import { coastRadius, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** The trees: a lime with a round crown, a tall slim poplar, and a low tree in blossom. */
export type TreeKind = "lime" | "poplar" | "blossom";
export const TREE_KINDS: readonly TreeKind[] = ["lime", "poplar", "blossom"];

/** Number of colours a tree, a tuft and a flower can have. */
export const TREE_TINTS = 3;
export const TUFT_TINTS = 3;
export const FLOWER_TINTS = 4;

export interface Growing {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface TreeInstance extends Growing {
  kind: TreeKind;
  tint: number;
}

export interface RockInstance extends Growing {
  /** Vertical squash, so no two look alike. */
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}

export interface TuftInstance extends Growing {
  tint: number;
}

export interface FairScenery {
  trees: TreeInstance[];
  bushes: Growing[];
  rocks: RockInstance[];
  tufts: TuftInstance[];
  flowers: TuftInstance[];
}

/** The size of each tree for a scale of one: how thick its trunk is, how far its crown reaches, and how tall it stands. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  lime: { trunk: 0.34, reach: 2.1, height: 5.6 },
  poplar: { trunk: 0.26, reach: 1.05, height: 7.8 },
  blossom: { trunk: 0.24, reach: 1.7, height: 3.9 },
};
/** How far a bush reaches, and how high it is, for a scale of one. */
export const BUSH_SIZE = { reach: 0.85, height: 1 } as const;
/** How far the crown of the old lantern tree hangs out over the ground. */
export const LANTERN_TREE_REACH = 6;

/** The coast bulges out further than the island's plain radius. */
const LAND_EXTENT = WORLD.islandRadius + 6;
/** The least open ground between any two hard things: two balls side by side go through. */
const ROOM = 2.7;
/** How far past the edge of the run's channel anything hard, and any crown, keeps. */
const RUN_ROOM = 1.7;
const CROWN_ROOM = 0.7;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** How far a spot is from the edge of the run's channel: less than nothing in it. */
function fromRun(x: number, z: number): number {
  const near = nearestOnRun(x, z);
  return near ? near.distance - runHalf(near.way, near.along) : Infinity;
}

function inZones(zones: readonly ClearZone[], x: number, z: number, padding: number): boolean {
  for (const zone of zones) if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  return false;
}

/** 0 in the middle of the island, 1 where the land ends. */
function towardsCoast(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

function randomPoint(rng: Rng): Spot {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

/** True where something hard may stand: outside every clear zone, off the paths and the run, with room all round it. */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (pathDistance(x, z) - reach < PATH_HALF + 0.8) return false;
  if (fromRun(x, z) - reach < RUN_ROOM) return false;
  if (inZones(zones, x, z, reach)) return false;
  for (const other of placed) if (Math.hypot(other.x - x, other.z - z) - other.reach - reach < ROOM) return false;
  return true;
}

/** Where the trees stand: in loose groups, thickest out by the shore and thin among the stands. */
function treeCover(x: number, z: number, seed: number): number {
  const drift = fbm2D(x * 0.045 + 7, z * 0.045 - 3, seed + 5, 2);
  const out = towardsCoast(x, z);
  return Math.min(1, Math.max(0, (drift - 0.36) / 0.2)) * (out > 0.62 ? 1 : 0.55) + 0.06;
}

const TREE_COUNT = 78;

function growTrees(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  for (let attempt = 0; attempt < 40000 && trees.length < TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.93 || rng() > treeCover(x, z, seed)) continue;
    if (terrainHeight(x, z) < 1 || terrainSlopeDegrees(x, z) > 16) continue;
    const kind = TREE_KINDS[randInt(rng, 0, 2)];
    const scale = randRange(rng, 0.85, 1.25);
    const size = TREE_SIZE[kind];
    if (fromRun(x, z) - size.reach * scale < CROWN_ROOM) continue;
    if (!standsClear(zones, placed, x, z, size.trunk * scale)) continue;
    // Two crowns may brush, but never grow into each other.
    if (trees.some((t) => apart(t, { x, z }) < (TREE_SIZE[t.kind].reach * t.scale + size.reach * scale) * 0.92)) continue;
    placed.push({ x, z, reach: size.trunk * scale });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees;
}

const BUSH_COUNT = 36;

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): Growing[] {
  const bushes: Growing[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.94 || terrainHeight(x, z) < 0.9 || terrainSlopeDegrees(x, z) > 18) continue;
    const scale = randRange(rng, 0.75, 1.2);
    if (!standsClear(zones, placed, x, z, BUSH_SIZE.reach * scale)) continue;
    placed.push({ x, z, reach: BUSH_SIZE.reach * scale });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale });
  }
  return bushes;
}

const BOULDER_COUNT = 16;
const PEBBLE_COUNT = 60;

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 12000 && boulders < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.96 || terrainHeight(x, z) < 0.6 || terrainSlopeDegrees(x, z) > 20) continue;
    const scale = randRange(rng, 0.55, 1.1);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.55, 0.85), solid: true });
    boulders++;
  }
  for (let attempt = 0, pebbles = 0; attempt < 8000 && pebbles < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.2 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.14, 0.3), squash: randRange(rng, 0.5, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** The hand-placed things, each with how far it reaches: nothing small pokes up through one. */
const THINGS: readonly Round[] = [
  ...STANDING.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  ...SHOW_DRUMS.map((d) => ({ x: d.x, z: d.z, reach: d.radius })),
  ...JUMPING_CLOTHS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius + 0.6 })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...NPCS.map((n) => ({ x: n.x, z: n.z, reach: 0.9 })),
  // A soft animal lies flat and wide.
  ...SOFT_ANIMALS.map((s) => ({ x: s.x, z: s.z, reach: 1.9 })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  { x: STAGE_SITE.x, z: STAGE_SITE.z, reach: STAGE_SITE.radius - 0.4 },
  { x: GOLF_SITE.x, z: GOLF_SITE.z, reach: GOLF_SITE.radius + 0.8 },
  { x: LAKE.x, z: LAKE.z, reach: LAKE.radius + 1.6 },
  ...BRIDGES.map((b) => ({ x: b.x, z: b.z, reach: b.length / 2 + 0.4 })),
];

/** True where something small may lie: off the paths, out of the run's lining, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  if (pathDistance(x, z) < PATH_HALF + 0.35) return false;
  const near = nearestOnRun(x, z);
  if (near) {
    // Grass grows on the short way, but nothing that stands up in it; the run itself is lined.
    if (near.distance < runHalf(near.way, near.along) + 0.5) return false;
  }
  for (const thing of THINGS) if (Math.hypot(thing.x - x, thing.z - z) < thing.reach + 0.4) return false;
  return true;
}

/** Little plants in loose drifts of a few at a time. */
function growSmall(rng: Rng, seed: number, placed: readonly Round[], count: number, offset: number, gap: number, tints: number): TuftInstance[] {
  const small: TuftInstance[] = [];
  for (let attempt = 0; attempt < 16000 && small.length < count; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 + offset, centre.z * 0.06 - offset, seed + 11, 2) < 0.44) continue;
    const tint = randInt(rng, 0, tints - 1);
    for (let i = randInt(rng, 2, 5); i > 0 && small.length < count; i--) {
      const x = centre.x + randRange(rng, -1.9, 1.9);
      const z = centre.z + randRange(rng, -1.9, 1.9);
      if (terrainHeight(x, z) < 0.9 || terrainSlopeDegrees(x, z) > 26 || !lyingRoom(x, z)) continue;
      if (placed.some((big) => apart(big, { x, z }) < big.reach + 0.3)) continue;
      if (small.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) continue;
      small.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return small;
}

/** Generates all that grows. Same seed, same meadow. */
export function generateScenery(seed: number = WORLD.seed): FairScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growSmall(rng, seed, placed, 260, 5, 0.8, TUFT_TINTS);
  const flowers = growSmall(rng, seed, placed, 170, 17, 0.55, FLOWER_TINTS);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const welcome = growWelcome(SPAWN, seed, FLOWER_TINTS, terrainHeight, (x, z) => lyingRoom(x, z) && placed.every((big) => apart(big, { x, z }) > big.reach + 0.3));
  return { trees, bushes, rocks, tufts: tufts.filter(music.small), flowers: [...welcome, ...flowers].filter(music.small) };
}

let sharedScenery: FairScenery | null = null;

/** The scenery of the one and only Lantern Fair. */
export function getScenery(): FairScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
