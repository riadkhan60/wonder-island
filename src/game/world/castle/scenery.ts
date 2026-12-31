/**
 * Procedural scenery of Storybook Castle: where every tree, rose bush,
 * boulder, pebble, flower and tuft of grass goes. Pure data, grown once from
 * a seed. The castle's own island, the course, the paths, the brooks and
 * everything a child comes for stay clear, with room for Milo and for a pony
 * between any two hard things. The apple trees of the orchard were planted by
 * hand, and are listed with the others.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import { AVENUE, AVENUE_REACH, BALLOON, BUBBLE_STOPS, DEN, DRAGONETS, DRAGONET_NEST, HAYSTACKS, HOME, HURDLES, LANDMARKS, MEADOW_THINGS, ORDER_POLES, NPCS, ORCHARD, SHUTTERS, SIGNPOST, buildClearZones } from "./layout";
import { COURSE_HALF, HILL, MAZE_SITE, PATH_HALF } from "./sites";
import { brookDistance, coastRadius, courseDistance, insideMoat, moatDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";
import { standsFree } from "../standsFree";

/** A broad round oak, a tall slim poplar, and an apple tree. */
export type TreeKind = "oak" | "poplar" | "apple";

/** Number of greens a tree or bush can have, of colours of grass, and of colours of flowers. */
export const TREE_TINTS = 3;
export const BUSH_TINTS = 3;
export const TUFT_TINTS = 3;
export const FLOWER_TINTS = 4;

export interface ScatterInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}
export interface TreeInstance extends ScatterInstance {
  kind: TreeKind;
  tint: number;
}
export interface BushInstance extends ScatterInstance {
  tint: number;
  /** True for a bush of roses in flower. */
  roses: boolean;
}
export interface RockInstance extends ScatterInstance {
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}
export interface TuftInstance extends ScatterInstance {
  tint: number;
}

/** How thick each kind of tree is at the ground, how far its crown reaches and how tall it grows, for a scale of one. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  oak: { trunk: 0.38, reach: 2.3, height: 5.4 },
  poplar: { trunk: 0.28, reach: 1.1, height: 7.2 },
  apple: { trunk: 0.26, reach: 1.7, height: 3.6 },
};
export const BUSH_SIZE = { reach: 1, height: 0.95 } as const;

export interface CastleScenery {
  trees: TreeInstance[];
  bushes: BushInstance[];
  rocks: RockInstance[];
  tufts: TuftInstance[];
  flowers: TuftInstance[];
}

const LAND_EXTENT = WORLD.islandRadius + 8;
/** The least open ground between any two hard things: a pony goes through it. */
const ROOM = 2.6;
/** How far a trunk or a boulder keeps from the edge of the course, of a brook and of the moat's bank. */
const COURSE_ROOM = 2.6;
const BROOK_ROOM = 2.8;
const BANK_ROOM = 3.6;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

function inZones(zones: readonly ClearZone[], x: number, z: number, padding: number): boolean {
  for (const zone of zones) if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  return false;
}

/** True where something hard of a given reach may stand: in the park, outside every clear zone, back from the course and the water, with room all round. */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (insideMoat(x, z) || moatDistance(x, z) - reach < BANK_ROOM || inZones(zones, x, z, reach)) return false;
  if (courseDistance(x, z) - reach < COURSE_HALF + COURSE_ROOM || brookDistance(x, z) - reach < BROOK_ROOM) return false;
  return placed.every((other) => Math.hypot(other.x - x, other.z - z) - other.reach - reach >= ROOM);
}

/** The hand-placed things of the park: nothing small is swallowed by one. */
const THINGS: readonly Round[] = [
  ...LANDMARKS.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  ...Object.values(MEADOW_THINGS).map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  ...ORDER_POLES.map((pole) => ({ x: pole.x, z: pole.z, reach: 0.2 })),
  ...AVENUE.map((t) => ({ x: t.x, z: t.z, reach: AVENUE_REACH })),
  ...[...SHUTTERS, ...DRAGONETS, ...NPCS, ...BUBBLE_STOPS, SIGNPOST].map((t) => ({ x: t.x, z: t.z, reach: 0.9 })),
  ...HAYSTACKS.map((t) => ({ x: t.x, z: t.z, reach: t.capRadius })),
  ...HURDLES.map((h) => ({ x: h.x, z: h.z, reach: h.half + 0.4 })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: DRAGONET_NEST.x, z: DRAGONET_NEST.z, reach: DRAGONET_NEST.radius },
  { x: MAZE_SITE.x, z: MAZE_SITE.z, reach: MAZE_SITE.half * 1.42 },
];

/** True where a pebble, a flower or a tuft may lie: in the park, off the paths and the mown course, out of the water and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  if (insideMoat(x, z) || moatDistance(x, z) < 1.4 || pathDistance(x, z) < PATH_HALF + 0.5) return false;
  if (courseDistance(x, z) < COURSE_HALF + 0.5 || brookDistance(x, z) < 1.6) return false;
  return THINGS.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + 0.5);
}

const randomPoint = (rng: Rng): Spot => ({ x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) });
const towardsCoast = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
const firmGround = (x: number, z: number, lowest: number, steepest: number) => terrainHeight(x, z) > lowest && terrainSlopeDegrees(x, z) < steepest;

const TREE_COUNT = 86;
/** The least distance from a friend to a tree: the camera comes up behind Milo as he walks to them, and any nearer a tree fills the picture. */
const FRIEND_ROOM = 5.6;
/** Where no tree grows because it would stand before something to be seen: Esme's den, whose front is a sleeping face, as it looks from the way in. */
const VIEWS = [{ x: DEN.x + 9, z: DEN.z, reach: 6 }];
const BUSH_COUNT = 56;
const BOULDER_COUNT = 18;
const PEBBLE_COUNT = 60;
const TUFT_COUNT = 190;
const FLOWER_COUNT = 150;

function growTrees(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = ORCHARD.map((spot, i) => ({ ...spot, y: terrainHeight(spot.x, spot.z), yaw: i * 2.4, scale: 0.95 + ((i * 7) % 5) * 0.05, kind: "apple", tint: i % TREE_TINTS }));
  const planted = trees.length;
  for (const tree of trees) placed.push({ x: tree.x, z: tree.z, reach: TREE_SIZE.apple.trunk * tree.scale });
  for (let attempt = 0; attempt < 30000 && trees.length < planted + TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    // In loose groves, with open grass between them, as in an old park.
    const cover = Math.min(1, Math.max(0, (fbm2D(x * 0.05 + 7, z * 0.05 - 3, seed + 5, 2) - 0.3) / 0.3)) * 0.8 + 0.2;
    if (towardsCoast(x, z) > 0.88 || rng() > cover || !firmGround(x, z, 1, 20)) continue;
    const kind: TreeKind = rng() < 0.66 ? "oak" : "poplar";
    const scale = randRange(rng, 0.85, 1.25);
    const reach = TREE_SIZE[kind].trunk * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    if (NPCS.some((friend) => Math.hypot(x - friend.x, z - friend.z) < FRIEND_ROOM)) continue;
    if (VIEWS.some((view) => Math.hypot(x - view.x, z - view.z) < view.reach)) continue;
    placed.push({ x, z, reach });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees;
}

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.9 || !firmGround(x, z, 1, 20)) continue;
    const scale = randRange(rng, 0.7, 1.2);
    const reach = BUSH_SIZE.reach * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1), roses: rng() < 0.5 });
  }
  return bushes;
}

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  for (let attempt = 0; attempt < 12000 && rocks.length < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    // Nearer the sea than the castle.
    if (towardsCoast(x, z) > 0.94 || towardsCoast(x, z) < 0.66 || !firmGround(x, z, 0.7, 24)) continue;
    const scale = randRange(rng, 0.6, 1.2);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.9), solid: true });
  }
  const boulders = rocks.length;
  for (let attempt = 0; attempt < 8000 && rocks.length < boulders + PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.16, 0.34), squash: randRange(rng, 0.55, 0.8), solid: false });
  }
  return rocks;
}

/** Tufts of long grass, or flowers, in loose drifts of one colour each. */
function growDrifts(rng: Rng, seed: number, placed: readonly Round[], count: number, tints: number, apart: number): TuftInstance[] {
  const tufts: TuftInstance[] = [];
  for (let attempt = 0; attempt < 14000 && tufts.length < count; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 - 5, centre.z * 0.06 + 14, seed, 2) < 0.42) continue;
    const tint = randInt(rng, 0, tints - 1);
    for (let i = randInt(rng, 2, 5); i > 0; i--) {
      const x = centre.x + randRange(rng, -1.9, 1.9);
      const z = centre.z + randRange(rng, -1.9, 1.9);
      if (!firmGround(x, z, 0.9, 25) || !lyingRoom(x, z)) continue;
      if (placed.some((big) => Math.hypot(big.x - x, big.z - z) < big.reach + 0.3)) continue;
      if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < apart)) continue;
      tufts.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return tufts;
}

/** Generates all scenery for the castle. Same seed, same castle. */
export function generateScenery(seed: number = WORLD.seed): CastleScenery {
  const rng = createRng(seed);
  const zones = buildClearZones().filter((zone) => Math.hypot(zone.x - HILL.x, zone.z - HILL.z) > 0.01);
  // Nothing but the orchard grows on Orchard Hill.
  zones.push({ x: HILL.x, z: HILL.z, radius: HILL.radius - 0.4 });
  const placed: Round[] = [];
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growDrifts(rng, seed + 11, placed, TUFT_COUNT, TUFT_TINTS, 0.8);
  const flowers = growDrifts(rng, seed + 23, placed, FLOWER_COUNT, FLOWER_TINTS, 0.6);
  return { trees: trees.filter(standsFree("castle")), bushes, rocks, tufts, flowers };
}

let sharedScenery: CastleScenery | null = null;

/** The scenery of the one and only Storybook Castle. */
export function getScenery(): CastleScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
