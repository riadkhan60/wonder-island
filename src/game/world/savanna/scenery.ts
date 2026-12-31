/**
 * Procedural scenery of Sunny Savanna: where every acacia, little baobab,
 * palm, thorn bush, tuft of golden grass, flower, reed, water lily and
 * boulder goes. Pure data, generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  BAOBAB,
  buildClearZones,
  CALVES,
  CHIMES,
  DRUMS,
  GROVE,
  HOLE_STONES,
  HOME,
  MUD_POOL,
  NPCS,
  STARS,
  STEPS,
  TALL_GRASS,
  TERMITE_TOWERS,
  BRIDGES,
  DRINKING_POOLS,
} from "./layout";
import { LAKE, RIVER, STATIONS, TABLE_ROCK } from "./sites";
import {
  coastRadius,
  lakeDistance,
  pathDistance,
  RIVER_CENTERLINE,
  riverDistance,
  rockDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";

/** Acacias with a flat crown like an umbrella, little baobabs with a fat trunk, and palms by the water. */
export type TreeKind = "acacia" | "baobab" | "palm";

/**
 * How far each kind of tree spreads its crown, and how high the tallest of
 * its kind stands, at scale 1. The models are built to fit.
 */
export const TREE_SIZE: Record<TreeKind, { reach: number; height: number }> = {
  acacia: { reach: 2.6, height: 5.2 },
  baobab: { reach: 2.1, height: 4.6 },
  palm: { reach: 1.9, height: 6.0 },
};

/** How thick each kind of trunk is at scale 1, for the trees Milo bumps into. */
export const TREE_TRUNK: Record<TreeKind, number> = {
  acacia: 0.26,
  baobab: 0.75,
  palm: 0.28,
};

/** The acacias of the ring behind Gigi are grown at least this much bigger than usual. */
export const GROVE_TREE_SCALE = 1.35;

/** How far a thorn bush reaches from its middle, and how tall it stands, at scale 1. */
export const BUSH_SIZE = { reach: 1.1, height: 1.3 } as const;

/** Number of greens a tree can have. */
export const TREE_TINTS = 3;
/** Number of greens a bush can have. */
export const BUSH_TINTS = 3;
/** Number of colours a flower can have. */
export const FLOWER_TINTS = 4;

export interface SavannaTreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: TreeKind;
  tint: number;
}

/** A round thorn bush, about as tall as Milo. */
export interface BushInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** Something small that only decorates the ground: a reed clump or a tuft of grass. */
export interface SmallPlantInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface SavannaFlowerInstance extends SmallPlantInstance {
  tint: number;
}

export interface SavannaRockInstance {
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

/** A water lily floating on the watering hole. */
export interface WaterLilyInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  /** Some carry a white flower. */
  flower: boolean;
}

export interface SavannaScenery {
  trees: SavannaTreeInstance[];
  /** The ring of acacias behind Gigi. */
  groveTrees: SavannaTreeInstance[];
  bushes: BushInstance[];
  tufts: SmallPlantInstance[];
  flowers: SavannaFlowerInstance[];
  reeds: SmallPlantInstance[];
  rocks: SavannaRockInstance[];
  lilies: WaterLilyInstance[];
}

/** Savanna trees stand well apart, with grass all round them. */
const TREE_SPACING = 4.4;
const PATH_MARGIN = 2.5;
/** Trees stand further back from the trails than rocks do: their crowns are wide, and the camera follows Milo along the trail. */
const TREE_PATH_MARGIN = 3.6;
/** The coast bulges out further than the average radius in places. */
const LAND_EXTENT = WORLD.islandRadius + 6;
/** How far the bank of the river reaches from its middle. */
const RIVER_REACH = RIVER.halfWidth + RIVER.bank;
const LAKE_REACH = LAKE.radius + LAKE.bank;
/** Nothing grows on Table Rock above its ledge, which leaves it bare and easy to see from all over the savanna. */
const TREE_LINE = TABLE_ROCK.ledge.radius + TABLE_ROCK.ledge.width;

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

/** The clearings that stay bare: the four play mats and the little drums. */
const BARE_CLEARINGS = [STATIONS.gigi, STATIONS.hugo, STATIONS.zara, STATIONS.mika, STATIONS.chimes];

/** True on the flat ground where a mini-game is played or the little drums stand. */
function inBareClearing(x: number, z: number): boolean {
  for (const station of BARE_CLEARINGS) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

/** True where nothing hand-placed stands, so a small plant or a pebble is not swallowed by it. */
function clearOfThings(x: number, z: number, groveTrees: readonly Spot[]): boolean {
  const here = { x, z };
  if (apart(HOME, here) < HOME.radius + 0.5) return false;
  if (apart(MUD_POOL, here) < MUD_POOL.radius + 0.5) return false;
  if (apart(BAOBAB, here) < BAOBAB.trunkRadius + 0.6) return false;
  for (const thing of [...TERMITE_TOWERS, ...STEPS]) if (apart(thing, here) < thing.radius + 0.5) return false;
  for (const drum of DRUMS) if (apart(drum, here) < drum.capRadius + 0.7) return false;
  for (const chime of CHIMES) if (apart(chime, here) < chime.radius + 0.6) return false;
  for (const clump of TALL_GRASS) if (apart(clump, here) < 1) return false;
  for (const little of CALVES) if (apart(little, here) < 1.4) return false;
  for (const tree of groveTrees) if (apart(tree, here) < 0.9) return false;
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

/** 0 in the middle of the island, 1 where the land ends. */
function towardsCoast(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

/** How near a point is to fresh water: 1 on the bank, 0 from about ten hops away. */
function nearWater(x: number, z: number): number {
  const fromWater = Math.min(riverDistance(x, z) - RIVER_REACH, lakeDistance(x, z) - LAKE_REACH);
  return smoothstep(10, 1, fromWater);
}

/** True where a tree may stand: dry, not too steep, off the trails, out of every clearing, back from the water. */
function treeCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 24) return false;
  if (rockDistance(x, z) < TREE_LINE) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < TREE_PATH_MARGIN) return false;
  return riverDistance(x, z) >= RIVER_REACH + 0.3 && lakeDistance(x, z) >= LAKE_REACH + 0.3;
}

/** The ring of acacias that a star hides in: planted by hand, so the hint is always true. */
function plantGrove(rng: Rng): SavannaTreeInstance[] {
  const trees: SavannaTreeInstance[] = [];
  for (let i = 0; i < GROVE.trees; i++) {
    // A little unevenness, but never so much that two trees close the gap between them.
    const angle = GROVE.turn + (i / GROVE.trees) * Math.PI * 2 + randRange(rng, -0.06, 0.06);
    const radius = GROVE.radius + randRange(rng, -0.2, 0.2);
    const x = GROVE.x + Math.cos(angle) * radius;
    const z = GROVE.z + Math.sin(angle) * radius;
    trees.push({
      x,
      y: terrainHeight(x, z),
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, GROVE_TREE_SCALE, GROVE_TREE_SCALE + 0.12),
      kind: "acacia",
      tint: randInt(rng, 0, TREE_TINTS - 1),
    });
  }
  return trees;
}

/** How far out towards the sea the palms of the beach begin: 0 in the middle of the island, 1 where the land ends. */
export const PALM_COAST = 0.86;

/** Palms by the water and the sea, acacias everywhere, and here and there a little baobab. */
function kindFor(rng: Rng, x: number, z: number): TreeKind {
  const roll = rng();
  if (nearWater(x, z) > 0.5) return roll < 0.7 ? "palm" : "acacia";
  if (towardsCoast(x, z) > PALM_COAST) return roll < 0.6 ? "palm" : "acacia";
  return roll < 0.8 ? "acacia" : "baobab";
}

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[], groveTrees: readonly SavannaTreeInstance[]): SavannaTreeInstance[] {
  const trees: SavannaTreeInstance[] = [];
  const plant = (x: number, z: number): boolean => {
    if (!treeCanGrow(zones, x, z)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) return false;
    if (groveTrees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING + 0.8)) return false;
    if (apart(BAOBAB, { x, z }) < BAOBAB.reach + TREE_SPACING) return false;
    const kind = kindFor(rng, x, z);
    const yaw = rng() * Math.PI * 2;
    const scale = randRange(rng, 0.85, 1.25);
    // No crown lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: TREE_SIZE[kind].reach * scale, height: TREE_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    trees.push({ x, y: terrainHeight(x, z), z, yaw, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
    return true;
  };
  // Palms line the river and the watering hole, whatever the open plains do.
  let byWater = 0;
  for (let attempt = 0; attempt < 3000 && byWater < 22; attempt++) {
    const i = randInt(rng, 0, RIVER_CENTERLINE.length - 1);
    const p = rng() < 0.3 ? LAKE : RIVER_CENTERLINE[i];
    const reach = p === LAKE ? LAKE_REACH : RIVER_REACH;
    const { x, z } = pointAround(rng, p, reach + 0.5, reach + 4);
    if (plant(x, z)) byWater++;
  }
  for (let attempt = 0; attempt < 16000 && trees.length < 128; attempt++) {
    const { x, z } = randomPoint(rng);
    // Trees stand in loose groups and leave wide stretches of open grassland in between.
    const group = fbm2D(x * 0.05 + 13, z * 0.05 - 29, seed + 5, 2);
    if (rng() > smoothstep(0.42, 0.62, group) + 0.05) continue;
    plant(x, z);
  }
  return trees;
}

function generateBushes(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], groveTrees: readonly Spot[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 6000 && bushes.length < 64; attempt++) {
    // Most bushes grow near a tree; a few stand out on their own.
    const near = trees.length > 0 && rng() < 0.6;
    const { x, z } = near ? pointAround(rng, trees[Math.floor(rng() * trees.length)], 3, 6) : randomPoint(rng);
    if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    if (rockDistance(x, z) < TREE_LINE) continue;
    if (inZones(zones, x, z, 0.3) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (riverDistance(x, z) < RIVER_REACH || lakeDistance(x, z) < LAKE_REACH) continue;
    if (!clearOfThings(x, z, groveTrees)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
    if (bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 3)) continue;
    const scale = randRange(rng, 0.8, 1.25);
    const grown = { x, z, reach: BUSH_SIZE.reach * scale, height: BUSH_SIZE.height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) continue;
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1) });
  }
  return bushes;
}

function generateTufts(rng: Rng, zones: readonly ClearZone[], groveTrees: readonly Spot[]): SmallPlantInstance[] {
  const tufts: SmallPlantInstance[] = [];
  for (let attempt = 0; attempt < 16000 && tufts.length < 340; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    // The golden grass climbs Table Rock where trees cannot.
    if (y < 1.1 || terrainSlopeDegrees(x, z) > 31) continue;
    if (inZones(zones, x, z, -1) || pathDistance(x, z) < 1.6) continue;
    if (inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 1.4)) continue;
    tufts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.4) });
  }
  return tufts;
}

function generateFlowers(rng: Rng, groveTrees: readonly Spot[]): SavannaFlowerInstance[] {
  const flowers: SavannaFlowerInstance[] = [];
  for (let attempt = 0; attempt < 9000 && flowers.length < 90; attempt++) {
    // Flowers like the damp ground near water best.
    const { x, z } = randomPoint(rng);
    if (rng() > 0.35 + nearWater(x, z) * 0.65) continue;
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    if (flowers.some((f) => Math.hypot(f.x - x, f.z - z) < 0.8)) continue;
    flowers.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: randInt(rng, 0, FLOWER_TINTS - 1) });
  }
  return flowers;
}

/** Six more big rocks along the foot of Table Rock, on the side one sees from the bridges. They have a dealer of their own, so nothing else moves. */
function addFootRocks(rng: Rng, rocks: SavannaRockInstance[], zones: readonly ClearZone[], others: readonly Spot[]): void {
  const until = rocks.length + 6;
  for (let attempt = 0; attempt < 600 && rocks.length < until; attempt++) {
    const angle = Math.PI * randRange(rng, 0.05, 0.95);
    const away = TABLE_ROCK.radius + randRange(rng, -3.5, 1);
    const [x, z] = [TABLE_ROCK.x + Math.cos(angle) * away, TABLE_ROCK.z + Math.sin(angle) * away];
    const y = terrainHeight(x, z);
    if (y < 0.95 || inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (riverDistance(x, z) < RIVER_REACH || lakeDistance(x, z) < LAKE_REACH) continue;
    if (others.some((thing) => apart(thing, { x, z }) < 2.4) || rocks.some((rock) => apart(rock, { x, z }) < (rock.solid ? 3 : 1.4))) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.9, 1.5), squash: randRange(rng, 0.7, 0.95), solid: true });
  }
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], groveTrees: readonly Spot[]): SavannaRockInstance[] {
  const rocks: SavannaRockInstance[] = [];
  const settle = (x: number, z: number, steepest: number): boolean => {
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > steepest) return false;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) return false;
    if (riverDistance(x, z) < RIVER_REACH || lakeDistance(x, z) < LAKE_REACH) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) return false;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) return false;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), squash: randRange(rng, 0.6, 0.85), solid: true });
    return true;
  };
  // Table Rock's lower slopes have a few boulders that rolled off it long ago.
  let onRock = 0;
  for (let attempt = 0; attempt < 1200 && onRock < 7; attempt++) {
    const { x, z } = pointAround(rng, TABLE_ROCK, TREE_LINE + 1, TABLE_ROCK.radius - 1);
    if (settle(x, z, 33)) onRock++;
  }
  let boulders = 0;
  for (let attempt = 0; attempt < 5000 && boulders < 16; attempt++) {
    const { x, z } = randomPoint(rng);
    if (rockDistance(x, z) < TABLE_ROCK.radius) continue;
    if (settle(x, z, 20)) boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 4000 && pebbles < 60; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.1) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** True where a clump of reeds may stand: feet wet or nearly wet, clear of the trails and of everything Milo steps on. */
function reedCanStand(x: number, z: number, others: readonly Spot[], groveTrees: readonly Spot[]): boolean {
  const y = terrainHeight(x, z);
  if (y < -0.25 || y > 0.65) return false;
  if (pathDistance(x, z) < 3.2 || towardsCoast(x, z) > 0.93) return false;
  if (HOLE_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1.7)) return false;
  if (!clearOfThings(x, z, groveTrees)) return false;
  return !others.some((o) => apart(o, { x, z }) < 0.9);
}

function generateReeds(rng: Rng, groveTrees: readonly Spot[]): SmallPlantInstance[] {
  const reeds: SmallPlantInstance[] = [];
  const stand = (x: number, z: number) => reeds.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  let byHole = 0;
  for (let attempt = 0; attempt < 1500 && byHole < 18; attempt++) {
    const { x, z } = pointAround(rng, LAKE, LAKE.radius - 1.4, LAKE.radius + 1.8);
    if (!reedCanStand(x, z, reeds, groveTrees)) continue;
    stand(x, z);
    byHole++;
  }
  let byRiver = 0;
  for (let attempt = 0; attempt < 4000 && byRiver < 44; attempt++) {
    // Somewhere along the river, a step or two from its middle on either side.
    const i = randInt(rng, 1, RIVER_CENTERLINE.length - 2);
    const p = RIVER_CENTERLINE[i];
    const next = RIVER_CENTERLINE[i + 1];
    const length = Math.hypot(next.x - p.x, next.z - p.z) || 1;
    const side = rng() < 0.5 ? -1 : 1;
    const away = randRange(rng, 2.3, 3.7) * side;
    const x = p.x + (-(next.z - p.z) / length) * away;
    const z = p.z + ((next.x - p.x) / length) * away;
    // The watering hole has reeds of its own.
    if (lakeDistance(x, z) < LAKE_REACH + 3.2) continue;
    if (!reedCanStand(x, z, reeds, groveTrees)) continue;
    stand(x, z);
    byRiver++;
  }
  return reeds;
}

function generateLilies(rng: Rng): WaterLilyInstance[] {
  const lilies: WaterLilyInstance[] = [];
  const star = STARS.find((s) => s.id === "savanna-star-hole");
  for (let attempt = 0; attempt < 900 && lilies.length < 12; attempt++) {
    const { x, z } = pointAround(rng, LAKE, 0, LAKE.radius * 0.82);
    if (terrainHeight(x, z) > -0.2) continue;
    if (HOLE_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1)) continue;
    if (star && apart(star, { x, z }) < 1.8) continue;
    if (lilies.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1)) continue;
    lilies.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), flower: lilies.length % 3 === 0 });
  }
  return lilies;
}

/** Generates all scenery for the island. Same seed, same savanna. */
export function generateScenery(seed: number = WORLD.seed): SavannaScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const groveTrees = plantGrove(rng);
  const trees = generateTrees(rng, seed, zones, groveTrees);
  const allTrees: Spot[] = [...trees, ...groveTrees, BAOBAB];
  const bushes = generateBushes(rng, zones, allTrees, groveTrees);
  const tufts = generateTufts(rng, zones, groveTrees);
  const flowers = generateFlowers(rng, groveTrees);
  const rocks = generateRocks(rng, zones, [...allTrees, ...bushes], groveTrees);
  addFootRocks(createRng(seed + 83), rocks, zones, [...allTrees, ...bushes]);
  const reeds = generateReeds(rng, groveTrees);
  const lilies = generateLilies(rng);
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: DRINKING_POOLS, littleOnes: CALVES });
  return { trees: trees.filter(standsFree("savanna")), groveTrees, bushes, tufts: tufts.filter(open(0.3)), flowers: flowers.filter(open(0.15)), reeds, rocks, lilies };
}

let sharedScenery: SavannaScenery | null = null;

/** The scenery of the one and only Sunny Savanna. */
export function getScenery(): SavannaScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
