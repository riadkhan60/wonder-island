/**
 * Procedural scenery of Dino Valley: where every palm, cycad, pine, little
 * fern, flower, reed, lily pad, boulder and tuft of grass goes. Pure data,
 * generated once from a seed.
 */
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  ARCH,
  BOULDERS,
  buildClearZones,
  CHIMES,
  FOUNTAINS,
  GIANT_EGGS,
  GIANT_FERNS,
  GROVE,
  HOME,
  LAKE_STONES,
  NEST,
  NPCS,
  STARS,
  STEPS,
  TRIKES,
  BRIDGES,
  FOSSIL_DIGS,
} from "./layout";
import { LAKE, MOUNTAIN, PATHS, RIVER, STATIONS } from "./sites";
import {
  coastRadius,
  lakeDistance,
  mountainDistance,
  pathDistance,
  RIVER_CENTERLINE,
  riverDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";

/** Palms with a tuft of fronds on a tall trunk, squat cycads, and pines that grow in tiers. */
export type TreeKind = "palm" | "cycad" | "pine";

/**
 * How far each kind of tree spreads its crown, and how high the tallest of
 * its kind stands, at scale 1. The models are built to fit.
 */
export const TREE_SIZE: Record<TreeKind, { reach: number; height: number }> = {
  palm: { reach: 1.9, height: 6.0 },
  cycad: { reach: 1.5, height: 2.8 },
  pine: { reach: 1.4, height: 6.4 },
};

/** The tall trees of the ring behind Benny are pines grown at least this much bigger than usual. */
export const GROVE_TREE_SCALE = 1.45;

/** Number of greens a tree can have. */
export const TREE_TINTS = 3;
/** Number of colours a flower can have. */
export const FLOWER_TINTS = 4;

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: TreeKind;
  tint: number;
}

/** A little fern, no higher than a bunny's knee. */
export interface SmallFernInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A clump of reeds at the water's edge. */
export interface ReedInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface ValleyFlowerInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface ValleyRockInstance {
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

export interface ValleyTuftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A lily pad floating on the lake. */
export interface LilyPadInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  /** Some carry a pink flower. */
  flower: boolean;
}

export interface ValleyScenery {
  trees: TreeInstance[];
  /** The ring of tall pines behind Benny. */
  groveTrees: TreeInstance[];
  ferns: SmallFernInstance[];
  reeds: ReedInstance[];
  flowers: ValleyFlowerInstance[];
  rocks: ValleyRockInstance[];
  tufts: ValleyTuftInstance[];
  lilyPads: LilyPadInstance[];
}

const TREE_SPACING = 3.2;
const PATH_MARGIN = 2.5;
/** Trees stand further back from the trails than rocks do: their crowns are wide, and the camera follows Milo along the trail. */
const TREE_PATH_MARGIN = 3.5;
/** The coast bulges out further than the average radius in places. */
const LAND_EXTENT = WORLD.islandRadius + 6;
/** How far the bank of the river reaches from its middle. */
const RIVER_REACH = RIVER.halfWidth + RIVER.bank;
const LAKE_REACH = LAKE.radius + LAKE.bank;
/** Trees stop this far from the middle of the mountain, which leaves its upper half bare. */
const TREE_LINE = MOUNTAIN.radius * 0.62;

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

/** The clearings that stay bare: the four play mats and the singing stones. */
const BARE_CLEARINGS = [STATIONS.stella, STATIONS.rory, STATIONS.benny, STATIONS.annie, STATIONS.chimes];

/** True on the flat ground where a mini-game is played or the singing stones lie. */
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
  if (apart(NEST, here) < NEST.radius + 0.5) return false;
  if (apart(ARCH, here) < ARCH.span / 2 + ARCH.legRadius + 0.5) return false;
  for (const thing of [...GIANT_EGGS, ...BOULDERS, ...STEPS]) if (apart(thing, here) < thing.radius + 0.5) return false;
  for (const fountain of FOUNTAINS) if (apart(fountain, here) < fountain.capRadius + 0.7) return false;
  for (const chime of CHIMES) if (apart(chime, here) < chime.radius + 0.6) return false;
  for (const fern of GIANT_FERNS) if (apart(fern, here) < 1) return false;
  for (const little of TRIKES) if (apart(little, here) < 1.4) return false;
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

/** True where a tree may stand: dry, not too steep, off the trails, out of every clearing, back from the water. */
function treeCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 24) return false;
  if (mountainDistance(x, z) < TREE_LINE) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < TREE_PATH_MARGIN) return false;
  return riverDistance(x, z) >= RIVER_REACH + 0.3 && lakeDistance(x, z) >= LAKE_REACH + 0.3;
}

/** The ring of tall pines that a gem hides in: planted by hand, so the hint is always true. */
function plantGrove(rng: Rng): TreeInstance[] {
  const trees: TreeInstance[] = [];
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
      scale: randRange(rng, GROVE_TREE_SCALE, GROVE_TREE_SCALE + 0.15),
      kind: "pine",
      tint: randInt(rng, 0, TREE_TINTS - 1),
    });
  }
  return trees;
}

/** Palms by the sea, pines round the mountain, a mix of all three in between. */
function kindFor(rng: Rng, x: number, z: number): TreeKind {
  const roll = rng();
  if (towardsCoast(x, z) > 0.72) return roll < 0.7 ? "palm" : "cycad";
  if (mountainDistance(x, z) < MOUNTAIN.radius + 10) return roll < 0.65 ? "pine" : "cycad";
  return roll < 0.3 ? "palm" : roll < 0.65 ? "cycad" : "pine";
}

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[], groveTrees: readonly TreeInstance[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  const plant = (x: number, z: number): boolean => {
    if (!treeCanGrow(zones, x, z)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) return false;
    if (groveTrees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING + 0.8)) return false;
    const kind = kindFor(rng, x, z);
    const yaw = rng() * Math.PI * 2;
    const scale = randRange(rng, 0.85, 1.25);
    // No crown lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: TREE_SIZE[kind].reach * scale, height: TREE_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    trees.push({ x, y: terrainHeight(x, z), z, yaw, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
    return true;
  };
  // A green skirt round the foot of the mountain, whatever the woods elsewhere do.
  let skirt = 0;
  for (let attempt = 0; attempt < 900 && skirt < 16; attempt++) {
    const { x, z } = pointAround(rng, MOUNTAIN, MOUNTAIN.radius - 3, MOUNTAIN.radius + 5.5);
    if (plant(x, z)) skirt++;
  }
  for (let attempt = 0; attempt < 16000 && trees.length < 186; attempt++) {
    const { x, z } = randomPoint(rng);
    // Trees stand together in little woods and leave wide stretches of open meadow in between.
    const wood = fbm2D(x * 0.055 + 41, z * 0.055 - 17, seed + 5, 2);
    if (rng() > smoothstep(0.4, 0.6, wood) + 0.09) continue;
    plant(x, z);
  }
  return trees;
}

function generateFerns(rng: Rng, trees: readonly Spot[], groveTrees: readonly Spot[]): SmallFernInstance[] {
  const ferns: SmallFernInstance[] = [];
  for (let attempt = 0; attempt < 6000 && ferns.length < 190; attempt++) {
    // Three ferns in four grow in the shade of a tree.
    const shaded = trees.length > 0 && rng() < 0.78;
    const { x, z } = shaded ? pointAround(rng, trees[Math.floor(rng() * trees.length)], 0.9, 3.8) : randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 26) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    if (STARS.some((s) => apart(s, { x, z }) < 1.2)) continue;
    if (ferns.some((f) => Math.hypot(f.x - x, f.z - z) < 0.9)) continue;
    ferns.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.35) });
  }
  return ferns;
}

function generateFlowers(rng: Rng, seed: number, groveTrees: readonly Spot[]): ValleyFlowerInstance[] {
  const flowers: ValleyFlowerInstance[] = [];
  for (let attempt = 0; attempt < 9000 && flowers.length < 145; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    // Flowers like the open meadows that the woods leave free.
    const wood = fbm2D(x * 0.055 + 41, z * 0.055 - 17, seed + 5, 2);
    if (rng() > 1.08 - smoothstep(0.38, 0.58, wood)) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    if (flowers.some((f) => Math.hypot(f.x - x, f.z - z) < 0.8)) continue;
    flowers.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: randInt(rng, 0, FLOWER_TINTS - 1) });
  }
  return flowers;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], groveTrees: readonly Spot[]): ValleyRockInstance[] {
  const rocks: ValleyRockInstance[] = [];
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
  // The bare slopes of the mountain would look empty without a few boulders.
  let onMountain = 0;
  for (let attempt = 0; attempt < 1200 && onMountain < 7; attempt++) {
    const { x, z } = pointAround(rng, MOUNTAIN, MOUNTAIN.topRadius + 4, MOUNTAIN.radius - 2);
    if (settle(x, z, 33)) onMountain++;
  }
  let boulders = 0;
  for (let attempt = 0; attempt < 5000 && boulders < 16; attempt++) {
    const { x, z } = randomPoint(rng);
    if (mountainDistance(x, z) < MOUNTAIN.radius) continue;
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

function generateTufts(rng: Rng, zones: readonly ClearZone[], groveTrees: readonly Spot[]): ValleyTuftInstance[] {
  const tufts: ValleyTuftInstance[] = [];
  for (let attempt = 0; attempt < 9000 && tufts.length < 165; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    // Grass climbs the mountain where trees cannot.
    if (y < 1.15 || terrainSlopeDegrees(x, z) > 31) continue;
    if (inZones(zones, x, z, -1) || pathDistance(x, z) < 1.6) continue;
    if (inBareClearing(x, z) || !clearOfThings(x, z, groveTrees)) continue;
    if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 1.3)) continue;
    tufts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.35) });
  }
  return tufts;
}

/** So many clumps stand beside the trails, at least so far apart, so far from the middle of the trail. */
const CLUMPS = { count: 8, apart: 9, from: 3.1, to: 4.2 } as const;

/**
 * Little gardens beside the trails that cross the wide lawns, where nothing
 * else grows near: three big ferns, three flowers of one colour, a tuft and a
 * stone, close together. They have a dealer of their own, so nothing else moves.
 */
function plantClumps(rng: Rng, { trees, groveTrees, ferns, flowers, tufts, rocks }: { trees: readonly Spot[]; groveTrees: readonly Spot[] } & Pick<ValleyScenery, "ferns" | "flowers" | "tufts" | "rocks">): Pick<ValleyScenery, "ferns" | "flowers" | "tufts" | "rocks"> {
  const clumps: ReturnType<typeof plantClumps> = { ferns: [], flowers: [], tufts: [], rocks: [] };
  const middles: Spot[] = [];
  const grown = [...trees, ...rocks.filter((rock) => rock.solid)];
  const small = [...ferns, ...flowers, ...tufts, ...rocks];
  for (let attempt = 0; attempt < 1500 && middles.length < CLUMPS.count; attempt++) {
    const path = PATHS[randInt(rng, 0, PATHS.length - 1)];
    const k = randInt(rng, 0, path.length - 2);
    const middle = pointAround(rng, { x: lerp(path[k].x, path[k + 1].x, rng()), z: lerp(path[k].z, path[k + 1].z, rng()) }, CLUMPS.from, CLUMPS.to);
    if (pathDistance(middle.x, middle.z) < CLUMPS.from || inBareClearing(middle.x, middle.z)) continue;
    if (NPCS.some(({ stage }) => stage && apart(stage, middle) < 7.4)) continue;
    if (middles.some((other) => apart(other, middle) < CLUMPS.apart) || grown.some((thing) => apart(thing, middle) < 3.4)) continue;
    // Each stands at its own place in the clump; all of them have to find room.
    const turn = rng() * Math.PI * 2;
    const spots = Array.from({ length: 8 }, (_, i) => {
      const away = i < 3 ? 0.62 : i < 6 ? 1.25 : 1.05;
      const angle = turn + (i / 3) * Math.PI * 2 + (i < 3 ? 0 : i < 6 ? 0.9 : 1.7);
      return { x: middle.x + Math.cos(angle) * away, z: middle.z + Math.sin(angle) * away, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.9, 1.3) };
    });
    const fits = ({ x, z }: Spot) =>
      terrainHeight(x, z) > 1.2 && terrainSlopeDegrees(x, z) < 20 && clearOfThings(x, z, groveTrees) && !small.some((thing) => apart(thing, { x, z }) < 0.75) && !STARS.some((star) => apart(star, { x, z }) < 1.6);
    if (!spots.every(fits)) continue;
    middles.push(middle);
    const stand = spots.map((spot) => ({ ...spot, y: terrainHeight(spot.x, spot.z) }));
    const tint = middles.length % FLOWER_TINTS;
    clumps.ferns.push(...stand.slice(0, 3).map((fern) => ({ ...fern, scale: fern.scale + 0.15 })));
    clumps.flowers.push(...stand.slice(3, 6).map((flower) => ({ ...flower, tint })));
    clumps.tufts.push(stand[6]);
    clumps.rocks.push({ ...stand[7], scale: 0.38, squash: 0.7, solid: false });
  }
  return clumps;
}

/** True where a clump of reeds may stand: feet wet or nearly wet, clear of the trails and of everything Milo steps on. */
function reedCanStand(x: number, z: number, others: readonly Spot[], groveTrees: readonly Spot[]): boolean {
  const y = terrainHeight(x, z);
  if (y < -0.25 || y > 0.65) return false;
  if (pathDistance(x, z) < 3.2 || towardsCoast(x, z) > 0.93) return false;
  if (LAKE_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1.7)) return false;
  if (!clearOfThings(x, z, groveTrees)) return false;
  return !others.some((o) => apart(o, { x, z }) < 0.9);
}

function generateReeds(rng: Rng, groveTrees: readonly Spot[]): ReedInstance[] {
  const reeds: ReedInstance[] = [];
  const stand = (x: number, z: number) => reeds.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  let byLake = 0;
  for (let attempt = 0; attempt < 1500 && byLake < 18; attempt++) {
    const { x, z } = pointAround(rng, LAKE, LAKE.radius - 1.4, LAKE.radius + 1.8);
    if (!reedCanStand(x, z, reeds, groveTrees)) continue;
    stand(x, z);
    byLake++;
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
    // The lake has reeds of its own.
    if (lakeDistance(x, z) < LAKE_REACH + 3.2) continue;
    if (!reedCanStand(x, z, reeds, groveTrees)) continue;
    stand(x, z);
    byRiver++;
  }
  return reeds;
}

function generateLilyPads(rng: Rng): LilyPadInstance[] {
  const pads: LilyPadInstance[] = [];
  const star = STARS.find((s) => s.id === "valley-star-lake");
  for (let attempt = 0; attempt < 900 && pads.length < 16; attempt++) {
    const { x, z } = pointAround(rng, LAKE, 0, LAKE.radius * 0.82);
    if (terrainHeight(x, z) > -0.2) continue;
    if (LAKE_STONES.some((stone) => apart(stone, { x, z }) < stone.radius + 1)) continue;
    if (star && apart(star, { x, z }) < 1.8) continue;
    if (pads.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1)) continue;
    pads.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), flower: pads.length % 3 === 0 });
  }
  return pads;
}

/** Generates all scenery for the island. Same seed, same valley. */
export function generateScenery(seed: number = WORLD.seed): ValleyScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const groveTrees = plantGrove(rng);
  const trees = generateTrees(rng, seed, zones, groveTrees);
  const allTrees: Spot[] = [...trees, ...groveTrees];
  const ferns = generateFerns(rng, trees, groveTrees);
  const flowers = generateFlowers(rng, seed, groveTrees);
  const scattered = generateRocks(rng, zones, allTrees, groveTrees);
  const tufts = generateTufts(rng, zones, groveTrees);
  const clumps = plantClumps(createRng(seed + 83), { trees: allTrees, groveTrees, ferns, flowers, tufts, rocks: scattered });
  const reeds = generateReeds(rng, groveTrees);
  const lilyPads = generateLilyPads(rng);
  // The little gardens first: where a phone draws only some of the small things, it leaves out the last of them.
  const rocks = [...clumps.rocks, ...scattered];
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: FOSSIL_DIGS, littleOnes: TRIKES });
  return { trees: trees.filter(standsFree("valley")), groveTrees, ferns: [...clumps.ferns, ...ferns].filter(open(0.6)), reeds, flowers: [...clumps.flowers, ...flowers].filter(open(0.15)), rocks, tufts: [...clumps.tufts, ...tufts].filter(open(0.2)), lilyPads };
}

let sharedScenery: ValleyScenery | null = null;

/** The scenery of the one and only Dino Valley. */
export function getScenery(): ValleyScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
