/**
 * Procedural scenery of Maple Meadow: where every maple, apple tree, fallen
 * leaf, little pumpkin, boulder, hay bale and tuft of grass goes. Pure data,
 * generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import { leavesRoomForMusic } from "../music";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  CHIMES,
  MUSIC_BOX,
  buildClearZones,
  GIANT_PUMPKINS,
  HAY_STEPS,
  HOGLETS,
  HOME,
  LEAF_PILES,
  NPCS,
  ORCHARD,
  PUMPKIN_CART,
  SCARECROW,
  STARS,
  BRIDGES,
  SEED_PATCHES,
} from "./layout";
import { BROOK, POND, SPAWN, STATIONS } from "./sites";
import { brookDistance, pathDistance, pondDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Wide old maples, tall slim ones and young ones no higher than the windmill's door. */
export type MapleKind = "broad" | "tall" | "young";

/**
 * How far each kind of maple spreads its crown, and how high the tallest of
 * its kind stands, at scale 1. The models are built to fit.
 */
export const MAPLE_SIZE: Record<MapleKind, { reach: number; height: number }> = {
  broad: { reach: 2.0, height: 4.6 },
  tall: { reach: 1.3, height: 6.2 },
  young: { reach: 1.0, height: 3.3 },
};

/** The same for an apple tree. */
export const APPLE_TREE_SIZE = { reach: 1.8, height: 4.0 };

/** Number of autumn colours a maple can have. */
export const MAPLE_TINTS = 5;
/** Number of colours a fallen leaf can have. */
export const LEAF_TINTS = 5;
/** Number of pumpkin colours. */
export const PUMPKIN_TINTS = 3;

export interface MapleInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: MapleKind;
  tint: number;
}

export interface AppleTreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A leaf lying on the ground. */
export interface LeafInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface MeadowRockInstance {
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

export interface TuftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A pumpkin small enough for a bunny to carry. */
export interface SmallPumpkinInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** A big round hay bale lying on its side in the meadow. */
export interface BaleInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A leaf drifting on the pond. */
export interface FloatingLeafInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface MeadowScenery {
  maples: MapleInstance[];
  appleTrees: AppleTreeInstance[];
  leaves: LeafInstance[];
  rocks: MeadowRockInstance[];
  tufts: TuftInstance[];
  pumpkins: SmallPumpkinInstance[];
  bales: BaleInstance[];
  floaters: FloatingLeafInstance[];
}

const TREE_SPACING = 3.2;
const PATH_MARGIN = 2.5;
/** Trees stand further back from the trails than rocks do: their crowns are wide, and the camera follows Milo along the trail. */
const TREE_PATH_MARGIN = 3.5;
const LAND_EXTENT = WORLD.islandRadius + 4;
/** How far the bank of the brook reaches from its middle. */
const BROOK_REACH = BROOK.halfWidth + BROOK.bank;
const POND_REACH = POND.radius + POND.bank;

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** The middles of the two play mats. */
const PLAY_MATS = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));

/** True on the flat ground where a mini-game is played. */
function inPlayMat(x: number, z: number): boolean {
  for (const station of [STATIONS.sadie, STATIONS.rosie]) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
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

/** True where a maple may stand: dry, not too steep, off the trails, out of every clearing, back from the water. */
function mapleCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 24) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < TREE_PATH_MARGIN) return false;
  return brookDistance(x, z) >= BROOK_REACH + 0.3 && pondDistance(x, z) >= POND_REACH + 0.3;
}

/** The ring of apple trees that a star hides under: planted by hand, so the hint is always true. */
function plantOrchard(rng: Rng): AppleTreeInstance[] {
  const trees: AppleTreeInstance[] = [];
  for (let i = 0; i < ORCHARD.trees; i++) {
    // A little unevenness, but never so much that two trees close the gap between them.
    const angle = ORCHARD.turn + (i / ORCHARD.trees) * Math.PI * 2 + randRange(rng, -0.06, 0.06);
    const radius = ORCHARD.radius + randRange(rng, -0.2, 0.2);
    const x = ORCHARD.x + Math.cos(angle) * radius;
    const z = ORCHARD.z + Math.sin(angle) * radius;
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.95, 1.15) });
  }
  return trees;
}

function generateMaples(
  rng: Rng,
  seed: number,
  zones: readonly ClearZone[],
  appleTrees: readonly AppleTreeInstance[],
): MapleInstance[] {
  const maples: MapleInstance[] = [];
  for (let attempt = 0; attempt < 9000 && maples.length < 104; attempt++) {
    const { x, z } = randomPoint(rng);
    if (!mapleCanGrow(zones, x, z)) continue;
    // Maples stand together in little woods and leave wide stretches of open meadow in between.
    const wood = fbm2D(x * 0.065 + 41, z * 0.065 - 17, seed + 5, 2);
    if (rng() > smoothstep(0.4, 0.6, wood) + 0.07) continue;
    if (maples.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) continue;
    if (appleTrees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) continue;
    const roll = rng();
    const kind: MapleKind = roll < 0.45 ? "broad" : roll < 0.75 ? "tall" : "young";
    const yaw = rng() * Math.PI * 2;
    const scale = randRange(rng, 0.85, 1.25);
    // No crown lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: MAPLE_SIZE[kind].reach * scale, height: MAPLE_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) continue;
    maples.push({ x, y: terrainHeight(x, z), z, yaw, scale, kind, tint: randInt(rng, 0, MAPLE_TINTS - 1) });
  }
  return maples;
}

function generateLeaves(rng: Rng, trees: readonly Spot[]): LeafInstance[] {
  const leaves: LeafInstance[] = [];
  for (let attempt = 0; attempt < 4000 && leaves.length < 460; attempt++) {
    // Three leaves in four lie where they fell, under a tree. The wind took the rest.
    const underTree = trees.length > 0 && rng() < 0.78;
    const { x, z } = underTree
      ? pointAround(rng, trees[Math.floor(rng() * trees.length)], 0.7, 3.6)
      : randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.35) continue;
    if (pathDistance(x, z) < 0.9 || inPlayMat(x, z)) continue;
    if (Math.hypot(x - HOME.x, z - HOME.z) < HOME.radius) continue;
    leaves.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.75, 1.3), tint: randInt(rng, 0, LEAF_TINTS - 1) });
  }
  return leaves;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[]): MeadowRockInstance[] {
  const rocks: MeadowRockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 3000 && boulders < 14; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 20) continue;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (brookDistance(x, z) < BROOK.halfWidth + 2.5 || pondDistance(x, z) < POND.radius + 2.5) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.3)) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), squash: randRange(rng, 0.6, 0.85), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 2000 && pebbles < 36; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.1) continue;
    if (pathDistance(x, z) < 1.3 || inPlayMat(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

function generateBales(
  rng: Rng,
  zones: readonly ClearZone[],
  trees: readonly Spot[],
  rocks: readonly MeadowRockInstance[],
): BaleInstance[] {
  const bales: BaleInstance[] = [];
  // Bales lie out in the open, where the grass was mown: never tucked in under a tree. Where the woods
  // leave too little open ground for seven of them, the last ones lie at the edge of a crown.
  for (const fromTrees of [3.4, 2.9]) {
    for (let attempt = 0; attempt < 8000 && bales.length < 7; attempt++) {
      const { x, z } = randomPoint(rng);
      const y = terrainHeight(x, z);
      if (y < 1 || terrainSlopeDegrees(x, z) > 12) continue;
      if (inZones(zones, x, z, 0.6) || pathDistance(x, z) < 3) continue;
      if (brookDistance(x, z) < BROOK_REACH + 1 || pondDistance(x, z) < POND_REACH + 1) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < fromTrees)) continue;
      if (rocks.some((r) => r.solid && Math.hypot(r.x - x, r.z - z) < 3.2)) continue;
      if (bales.some((b) => Math.hypot(b.x - x, b.z - z) < 7)) continue;
      bales.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.92, 1.1) });
    }
  }
  return bales;
}

function generateTufts(rng: Rng, zones: readonly ClearZone[]): TuftInstance[] {
  const tufts: TuftInstance[] = [];
  for (let attempt = 0; attempt < 5000 && tufts.length < 95; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 1.15 || terrainSlopeDegrees(x, z) > 28) continue;
    if (inZones(zones, x, z, -1) || pathDistance(x, z) < 1.6 || inPlayMat(x, z)) continue;
    if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 1.3)) continue;
    tufts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.35) });
  }
  return tufts;
}

/** True where a little pumpkin may lie: dry, off the trails, and not in, under or on top of anything else. */
function pumpkinCanLie(x: number, z: number, others: readonly Spot[], bales: readonly BaleInstance[]): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 14) return false;
  if (pathDistance(x, z) < 1.7 || inPlayMat(x, z)) return false;
  if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 3 || Math.hypot(x - HOME.x, z - HOME.z) < HOME.radius + 0.7) return false;
  const here = { x, z };
  if (STARS.some((s) => apart(s, here) < 1.5)) return false;
  if (GIANT_PUMPKINS.some((p) => apart(p, here) < p.radius + 0.6)) return false;
  if (apart(PUMPKIN_CART, here) < PUMPKIN_CART.length / 2 + 0.6) return false;
  if (HOGLETS.some((h) => apart(h, here) < 1.3)) return false;
  if (LEAF_PILES.some((b) => apart(b, here) < b.capRadius + 0.7)) return false;
  if (HAY_STEPS.some((s) => apart(s, here) < s.radius + 0.6)) return false;
  if (apart(SCARECROW, here) < 1) return false;
  if (bales.some((b) => apart(b, here) < 1.6)) return false;
  return !others.some((o) => apart(o, here) < 1.1);
}

function generatePumpkins(rng: Rng, bales: readonly BaleInstance[]): SmallPumpkinInstance[] {
  const pumpkins: SmallPumpkinInstance[] = [];
  const patchStar = STARS.find((s) => s.id === "meadow-star-pumpkins");
  // Most grow in Rosie's patch; a few sit by Milo's door and at the scarecrow's feet.
  const beds: { centre: Spot; inner: number; outer: number; count: number }[] = [
    { centre: patchStar ?? PUMPKIN_CART, inner: 1.6, outer: 8.4, count: 22 },
    { centre: HOME, inner: HOME.radius + 0.8, outer: HOME.radius + 3.2, count: 6 },
    { centre: SCARECROW, inner: 1.2, outer: 3.4, count: 4 },
  ];
  for (const bed of beds) {
    let grown = 0;
    for (let attempt = 0; attempt < 600 && grown < bed.count; attempt++) {
      const { x, z } = pointAround(rng, bed.centre, bed.inner, bed.outer);
      if (!pumpkinCanLie(x, z, pumpkins, bales)) continue;
      pumpkins.push({
        x,
        y: terrainHeight(x, z),
        z,
        yaw: rng() * Math.PI * 2,
        scale: randRange(rng, 0.7, 1.25),
        tint: randInt(rng, 0, PUMPKIN_TINTS - 1),
      });
      grown++;
    }
  }
  return pumpkins;
}

function generateFloaters(rng: Rng): FloatingLeafInstance[] {
  const floaters: FloatingLeafInstance[] = [];
  for (let attempt = 0; attempt < 400 && floaters.length < 12; attempt++) {
    const { x, z } = pointAround(rng, POND, 0, POND.radius * 0.82);
    if (terrainHeight(x, z) > -0.2) continue;
    if (floaters.some((f) => Math.hypot(f.x - x, f.z - z) < 0.9)) continue;
    floaters.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: randInt(rng, 0, LEAF_TINTS - 1) });
  }
  return floaters;
}

/** Generates all scenery for the island. Same seed, same meadow. */
export function generateScenery(seed: number = WORLD.seed): MeadowScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const appleTrees = plantOrchard(rng);
  const maples = generateMaples(rng, seed, zones, appleTrees);
  const trees: Spot[] = [...maples, ...appleTrees];
  const leaves = generateLeaves(rng, trees);
  const rocks = generateRocks(rng, zones, trees);
  const bales = generateBales(rng, zones, trees, rocks);
  const tufts = generateTufts(rng, zones);
  const pumpkins = generatePumpkins(rng, bales);
  const floaters = generateFloaters(rng);
  // The music box was set out long after the meadow grew: whatever stood in its way is taken out
  // afterwards, so every other tree and leaf stays exactly where it always was.
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("meadow");
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks: [...rocks, ...bales.map((bale) => ({ ...bale, solid: true }))], bridges: BRIDGES, jobs: SEED_PATCHES, littleOnes: HOGLETS });
  return {
    maples: maples.filter((m) => music.big(MAPLE_SIZE[m.kind].reach)(m) && free(m)),
    appleTrees: appleTrees.filter((t) => music.big(APPLE_TREE_SIZE.reach)(t) && free(t)),
    leaves: leaves.filter((l) => music.small(l) && open(0.1)(l)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    tufts: tufts.filter((t) => music.small(t) && open(0.2)(t)),
    pumpkins: pumpkins.filter((p) => music.small(p) && open(0.2)(p)),
    bales: bales.filter(music.big(1.1)),
    floaters,
  };
}

let sharedScenery: MeadowScenery | null = null;

/** The scenery of the one and only Maple Meadow. */
export function getScenery(): MeadowScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
