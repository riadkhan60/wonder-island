/**
 * Procedural scenery of Jungle Falls: where every big jungle tree, palm,
 * banana plant, leafy bush, fern, flower, reed, water lily and mossy boulder
 * goes. Pure data, generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import { openGround } from "../openGround";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  buildClearZones,
  CHIMES,
  FALLS,
  FLOWERS,
  GIANT_LEAVES,
  HOME,
  KAPOK,
  MOSSY_BOULDERS,
  NPCS,
  PALM_RING,
  POOL_STONES,
  PUPS,
  SKY_POOL_WATER,
  STARS,
  STEPS,
  WARM_POOL,
  BIRDHOUSES,
  BRIDGES,
} from "./layout";
import { PLATEAU, POOL, RIVER, STATIONS } from "./sites";
import {
  coastRadius,
  pathDistance,
  plateauDistance,
  poolDistance,
  poolReach,
  RIVER_CENTERLINE,
  riverDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

/** Tall jungle trees with a wide, layered crown hung with vines; palms by the water; and banana plants with paddle leaves. */
export type TreeKind = "canopy" | "palm" | "banana";

/**
 * How far each kind of tree spreads its crown, and how high the tallest of
 * its kind stands, at scale 1. The models are built to fit.
 */
export const TREE_SIZE: Record<TreeKind, { reach: number; height: number }> = {
  canopy: { reach: 2.8, height: 7.4 },
  palm: { reach: 1.9, height: 6.0 },
  banana: { reach: 1.6, height: 3.2 },
};

/** How thick each kind of trunk is at scale 1, for the trees Milo bumps into. */
export const TREE_TRUNK: Record<TreeKind, number> = {
  canopy: 0.32,
  palm: 0.28,
  banana: 0.22,
};

/** The palms of the ring west of the waterfall are grown at least this much bigger than usual. */
export const RING_PALM_SCALE = 1.3;

/** How far a leafy bush reaches from its middle, and how tall it stands, at scale 1. */
export const BUSH_SIZE = { reach: 1.1, height: 1.2 } as const;

/** Number of greens a tree can have. */
export const TREE_TINTS = 3;
/** Number of greens a bush can have. */
export const BUSH_TINTS = 3;
/** Number of colours a flower can have. */
export const FLOWER_TINTS = 4;

export interface JungleTreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: TreeKind;
  tint: number;
}

/** A round leafy bush, about as tall as Milo. */
export interface BushInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** Something small that only decorates the ground: a fern or a clump of reeds. */
export interface SmallPlantInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface JungleFlowerInstance extends SmallPlantInstance {
  tint: number;
}

export interface JungleRockInstance {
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

/** A water lily floating on the plunge pool. */
export interface WaterLilyInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  /** Some carry a pink flower. */
  flower: boolean;
}

export interface JungleScenery {
  trees: JungleTreeInstance[];
  /** The ring of tall palms west of the waterfall. */
  ringPalms: JungleTreeInstance[];
  bushes: BushInstance[];
  ferns: SmallPlantInstance[];
  flowers: JungleFlowerInstance[];
  reeds: SmallPlantInstance[];
  rocks: JungleRockInstance[];
  lilies: WaterLilyInstance[];
}

/** Jungle trees stand close together: the island is green from shore to shore. */
const TREE_SPACING = 3.6;
const PATH_MARGIN = 2.5;
/** Trees stand further back from the trails than rocks do: their crowns are wide, and the camera follows Milo along the trail. */
const TREE_PATH_MARGIN = 3.6;
/** The coast bulges out further than the average radius in places, most of all round the plateau in the north. */
const LAND_EXTENT = WORLD.islandRadius + 12;
/** How far the bank of the river reaches from its middle. */
const RIVER_REACH = RIVER.halfWidth + RIVER.bank;

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** How far a point is outside the dry bank of the plunge pool (negative inside it). */
function fromPool(x: number, z: number): number {
  return poolDistance(x, z) - poolReach(x, z);
}

/** The middles of the four play mats. */
const PLAY_MATS = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));

/** The clearings that stay bare: the four play mats and the singing logs. */
const BARE_CLEARINGS = [STATIONS.cleo, STATIONS.toby, STATIONS.fern, STATIONS.sasha, STATIONS.chimes];

/** True on the flat ground where a mini-game is played or the singing logs lie. */
function inBareClearing(x: number, z: number): boolean {
  for (const station of BARE_CLEARINGS) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

/** True where nothing hand-placed stands, so a small plant or a pebble is not swallowed by it. */
function clearOfThings(x: number, z: number, ringPalms: readonly Spot[]): boolean {
  const here = { x, z };
  if (apart(HOME, here) < HOME.radius + 0.5) return false;
  if (apart(WARM_POOL, here) < WARM_POOL.radius + 0.5) return false;
  if (apart(KAPOK, here) < KAPOK.trunkRadius + 0.6) return false;
  if (apart(SKY_POOL_WATER, here) < SKY_POOL_WATER.radius + 0.4) return false;
  for (const thing of [...MOSSY_BOULDERS, ...STEPS]) if (apart(thing, here) < thing.radius + 0.5) return false;
  for (const f of FLOWERS) if (apart(f, here) < f.capRadius + 0.7) return false;
  for (const chime of CHIMES) if (apart(chime, here) < chime.radius + 0.6) return false;
  for (const clump of GIANT_LEAVES) if (apart(clump, here) < 1) return false;
  for (const little of PUPS) if (apart(little, here) < 1.4) return false;
  for (const tree of ringPalms) if (apart(tree, here) < 0.9) return false;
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
  return smoothstep(10, 1, Math.min(riverDistance(x, z) - RIVER_REACH, fromPool(x, z)));
}

/** True where a tree may stand: dry, not too steep, off the trails, out of every clearing, back from the water. */
function treeCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 26) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < TREE_PATH_MARGIN) return false;
  return riverDistance(x, z) >= RIVER_REACH + 0.3 && fromPool(x, z) >= 0.3;
}

/** The ring of palms that a star hides in: planted by hand, so the hint is always true. */
function plantRing(rng: Rng): JungleTreeInstance[] {
  const trees: JungleTreeInstance[] = [];
  for (let i = 0; i < PALM_RING.trees; i++) {
    // A little unevenness, but never so much that two palms close the gap between them.
    const angle = PALM_RING.turn + (i / PALM_RING.trees) * Math.PI * 2 + randRange(rng, -0.06, 0.06);
    const radius = PALM_RING.radius + randRange(rng, -0.2, 0.2);
    const x = PALM_RING.x + Math.cos(angle) * radius;
    const z = PALM_RING.z + Math.sin(angle) * radius;
    trees.push({
      x,
      y: terrainHeight(x, z),
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, RING_PALM_SCALE, RING_PALM_SCALE + 0.12),
      kind: "palm",
      tint: randInt(rng, 0, TREE_TINTS - 1),
    });
  }
  return trees;
}

/** How far out towards the sea the palms of the beach begin: 0 in the middle of the island, 1 where the land ends. */
export const PALM_COAST = 0.86;

/** Palms by the water and the sea; big jungle trees everywhere else, with banana plants among them. */
function kindFor(rng: Rng, x: number, z: number): TreeKind {
  const roll = rng();
  if (nearWater(x, z) > 0.5) return roll < 0.7 ? "palm" : "canopy";
  if (towardsCoast(x, z) > PALM_COAST) return roll < 0.6 ? "palm" : "canopy";
  return roll < 0.72 ? "canopy" : "banana";
}

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[], ringPalms: readonly JungleTreeInstance[]): JungleTreeInstance[] {
  const trees: JungleTreeInstance[] = [];
  const plant = (x: number, z: number): boolean => {
    if (!treeCanGrow(zones, x, z)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) return false;
    if (ringPalms.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING + 0.8)) return false;
    if (apart(KAPOK, { x, z }) < KAPOK.reach + TREE_SPACING) return false;
    const kind = kindFor(rng, x, z);
    const yaw = rng() * Math.PI * 2;
    const scale = randRange(rng, 0.85, 1.25);
    // No crown lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: TREE_SIZE[kind].reach * scale, height: TREE_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    trees.push({ x, y: terrainHeight(x, z), z, yaw, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
    return true;
  };
  // Palms line the river and the plunge pool, whatever the jungle does.
  let byWater = 0;
  for (let attempt = 0; attempt < 3000 && byWater < 24; attempt++) {
    const onPool = rng() < 0.3;
    const p = onPool ? POOL : RIVER_CENTERLINE[randInt(rng, 0, RIVER_CENTERLINE.length - 1)];
    const reach = onPool ? POOL.radius + POOL.bank : RIVER_REACH;
    const { x, z } = pointAround(rng, p, reach + 0.5, reach + 4);
    if (plant(x, z)) byWater++;
  }
  for (let attempt = 0; attempt < 20000 && trees.length < 176; attempt++) {
    const { x, z } = randomPoint(rng);
    // The jungle grows thick nearly everywhere, with a few sunny glades.
    const group = fbm2D(x * 0.05 + 13, z * 0.05 - 29, seed + 5, 2);
    if (rng() > smoothstep(0.3, 0.5, group) + 0.2) continue;
    plant(x, z);
  }
  return trees;
}

function generateBushes(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], ringPalms: readonly Spot[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 8000 && bushes.length < 84; attempt++) {
    // Most bushes grow in the shade of a tree; a few stand out on their own.
    const near = trees.length > 0 && rng() < 0.7;
    const { x, z } = near ? pointAround(rng, trees[Math.floor(rng() * trees.length)], 3, 6) : randomPoint(rng);
    if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 24) continue;
    if (inZones(zones, x, z, 0.3) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (riverDistance(x, z) < RIVER_REACH || fromPool(x, z) < 0) continue;
    if (!clearOfThings(x, z, ringPalms)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
    if (bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 3)) continue;
    const scale = randRange(rng, 0.8, 1.25);
    const grown = { x, z, reach: BUSH_SIZE.reach * scale, height: BUSH_SIZE.height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) continue;
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1) });
  }
  return bushes;
}

function generateFerns(rng: Rng, zones: readonly ClearZone[], ringPalms: readonly Spot[]): SmallPlantInstance[] {
  const ferns: SmallPlantInstance[] = [];
  for (let attempt = 0; attempt < 18000 && ferns.length < 330; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    // Ferns climb the plateau's gentle sides where trees cannot keep a footing.
    if (y < 1.1 || terrainSlopeDegrees(x, z) > 31) continue;
    if (inZones(zones, x, z, -1) || pathDistance(x, z) < 1.6) continue;
    if (inBareClearing(x, z) || !clearOfThings(x, z, ringPalms)) continue;
    if (ferns.some((t) => Math.hypot(t.x - x, t.z - z) < 1.4)) continue;
    ferns.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.4) });
  }
  return ferns;
}

function generateFlowers(rng: Rng, ringPalms: readonly Spot[]): JungleFlowerInstance[] {
  const flowers: JungleFlowerInstance[] = [];
  for (let attempt = 0; attempt < 10000 && flowers.length < 100; attempt++) {
    // Flowers like the damp ground near water best.
    const { x, z } = randomPoint(rng);
    if (rng() > 0.35 + nearWater(x, z) * 0.65) continue;
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, ringPalms)) continue;
    if (flowers.some((f) => Math.hypot(f.x - x, f.z - z) < 0.8)) continue;
    flowers.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: randInt(rng, 0, FLOWER_TINTS - 1) });
  }
  return flowers;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], ringPalms: readonly Spot[]): JungleRockInstance[] {
  const rocks: JungleRockInstance[] = [];
  const settle = (x: number, z: number, steepest: number): boolean => {
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > steepest) return false;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) return false;
    if (riverDistance(x, z) < RIVER_REACH || fromPool(x, z) < 0) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) return false;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) return false;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), squash: randRange(rng, 0.6, 0.85), solid: true });
    return true;
  };
  // The plateau's sides have a few boulders that broke off its rim long ago.
  let onPlateau = 0;
  const foot = PLATEAU.topRadius + PLATEAU.run;
  for (let attempt = 0; attempt < 1500 && onPlateau < 7; attempt++) {
    const { x, z } = pointAround(rng, PLATEAU, PLATEAU.topRadius + 2, foot - 1);
    if (settle(x, z, 33)) onPlateau++;
  }
  let boulders = 0;
  for (let attempt = 0; attempt < 5000 && boulders < 16; attempt++) {
    const { x, z } = randomPoint(rng);
    if (plateauDistance(x, z) < foot) continue;
    if (settle(x, z, 20)) boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 4000 && pebbles < 60; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.1) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, ringPalms)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** Where the waterfall crashes into the plunge pool: nothing grows in the splash. */
function inSplash(x: number, z: number): boolean {
  return Math.abs(x - FALLS.x) < FALLS.width / 2 + 1.5 && Math.abs(z - FALLS.landZ) < 3;
}

/** True where a clump of reeds may stand: feet wet or nearly wet, clear of the trails and of everything Milo steps on. */
function reedCanStand(x: number, z: number, others: readonly Spot[], ringPalms: readonly Spot[]): boolean {
  const y = terrainHeight(x, z);
  if (y < -0.25 || y > 0.65) return false;
  if (pathDistance(x, z) < 3.2 || towardsCoast(x, z) > 0.93) return false;
  if (POOL_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1.7)) return false;
  if (inSplash(x, z) || !clearOfThings(x, z, ringPalms)) return false;
  return !others.some((o) => apart(o, { x, z }) < 0.9);
}

function generateReeds(rng: Rng, ringPalms: readonly Spot[]): SmallPlantInstance[] {
  const reeds: SmallPlantInstance[] = [];
  const stand = (x: number, z: number) => reeds.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  let byPool = 0;
  for (let attempt = 0; attempt < 1500 && byPool < 18; attempt++) {
    const { x, z } = pointAround(rng, POOL, POOL.radius - 2, POOL.radius + 2.6);
    if (!reedCanStand(x, z, reeds, ringPalms)) continue;
    stand(x, z);
    byPool++;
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
    // The plunge pool has reeds of its own.
    if (fromPool(x, z) < 3.2) continue;
    if (!reedCanStand(x, z, reeds, ringPalms)) continue;
    stand(x, z);
    byRiver++;
  }
  return reeds;
}

function generateLilies(rng: Rng): WaterLilyInstance[] {
  const lilies: WaterLilyInstance[] = [];
  const star = STARS.find((s) => s.id === "jungle-star-pool");
  for (let attempt = 0; attempt < 900 && lilies.length < 12; attempt++) {
    const { x, z } = pointAround(rng, POOL, 0, POOL.radius * 0.82);
    if (terrainHeight(x, z) > -0.2) continue;
    if (POOL_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1)) continue;
    if (star && apart(star, { x, z }) < 1.8) continue;
    // The water is too rough for a lily where the falls come down.
    if (inSplash(x, z)) continue;
    if (lilies.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1)) continue;
    lilies.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), flower: lilies.length % 3 === 0 });
  }
  return lilies;
}

/** Generates all scenery for the island. Same seed, same jungle. */
export function generateScenery(seed: number = WORLD.seed): JungleScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const ringPalms = plantRing(rng);
  const trees = generateTrees(rng, seed, zones, ringPalms);
  const allTrees: Spot[] = [...trees, ...ringPalms, KAPOK];
  const bushes = generateBushes(rng, zones, allTrees, ringPalms);
  const ferns = generateFerns(rng, zones, ringPalms);
  const flowers = generateFlowers(rng, ringPalms);
  const rocks = generateRocks(rng, zones, [...allTrees, ...bushes], ringPalms);
  const reeds = generateReeds(rng, ringPalms);
  const lilies = generateLilies(rng);
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: BIRDHOUSES, littleOnes: PUPS });
  return { trees, ringPalms, bushes, ferns: ferns.filter(open(0.6)), flowers: flowers.filter(open(0.15)), reeds, rocks, lilies };
}

let sharedScenery: JungleScenery | null = null;

/** The scenery of the one and only Jungle Falls. */
export function getScenery(): JungleScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
