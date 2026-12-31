/**
 * Procedural scenery of Snowflake Hills: where every snowy tree, ice crystal,
 * rock, snow drift and ice floe goes. Pure data, generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import { CHIMES, MUSIC_BOX, buildClearZones } from "./layout";
import { STATIONS } from "./sites";
import { coastRadius, lakeEdgeDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Short snowy pines, tall ones, and round trees white with frost. */
export type SnowTreeKind = "pine" | "tall" | "frost";

/** Number of colours a frosted tree can have. */
export const FROST_TINTS = 5;
/** Number of ice crystal colours. */
export const CRYSTAL_TINTS = 5;

export interface SnowTreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: SnowTreeKind;
  tint: number;
}

export interface CrystalInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface SnowRockInstance {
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

export interface MoundInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  squash: number;
}

/** A slab of ice drifting on the sea. */
export interface FloeInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

/** How far the crown of each kind of tree spreads from its middle, for a scale of one. */
export const TREE_CROWNS: Record<SnowTreeKind, number> = { pine: 1.15, tall: 0.95, frost: 1.65 };

export interface SnowScenery {
  trees: SnowTreeInstance[];
  crystals: CrystalInstance[];
  rocks: SnowRockInstance[];
  mounds: MoundInstance[];
  floes: FloeInstance[];
}

const TREE_SPACING = 3.0;
const PATH_MARGIN = 2.5;
const LAND_EXTENT = WORLD.islandRadius + 4;

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** True on the flat ground where a mini-game is played. */
function inPlayMat(x: number, z: number): boolean {
  for (const station of [STATIONS.finn, STATIONS.wally]) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

function randomPoint(rng: Rng): { x: number; z: number } {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[]): SnowTreeInstance[] {
  const trees: SnowTreeInstance[] = [];
  for (let attempt = 0; attempt < 9000 && trees.length < 150; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 24) continue;
    if (inZones(zones, x, z) || pathDistance(x, z) < PATH_MARGIN) continue;
    // Trees stand together in groves and leave wide snowfields in between.
    const grove = fbm2D(x * 0.06 + 40, z * 0.06 - 15, seed + 5, 2);
    if (rng() > smoothstep(0.36, 0.58, grove) + 0.07) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) continue;
    const roll = rng();
    const kind: SnowTreeKind = roll < 0.48 ? "pine" : roll < 0.74 ? "tall" : "frost";
    trees.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, 0.85, 1.3),
      kind,
      tint: randInt(rng, 0, FROST_TINTS - 1),
    });
  }
  return trees;
}

function generateCrystals(rng: Rng): CrystalInstance[] {
  const crystals: CrystalInstance[] = [];
  // Crystals grow in little clusters of one colour, like flowers in a meadow.
  for (let attempt = 0; attempt < 900 && crystals.length < 250; attempt++) {
    const centre = randomPoint(rng);
    const tint = randInt(rng, 0, CRYSTAL_TINTS - 1);
    const count = randInt(rng, 2, 5);
    for (let i = 0; i < count; i++) {
      const x = centre.x + randRange(rng, -1.5, 1.5);
      const z = centre.z + randRange(rng, -1.5, 1.5);
      const y = terrainHeight(x, z);
      if (y < 0.5 || lakeEdgeDistance(x, z) < 0.6) continue;
      if (pathDistance(x, z) < 1.3 || inPlayMat(x, z)) continue;
      crystals.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.7, 1.35), tint });
    }
  }
  return crystals;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly SnowTreeInstance[]): SnowRockInstance[] {
  const rocks: SnowRockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 3000 && boulders < 20; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.7 || terrainSlopeDegrees(x, z) > 20) continue;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.3)) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.85, 1.35), squash: randRange(rng, 0.6, 0.85), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 2000 && pebbles < 46; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.2 || lakeEdgeDistance(x, z) < 0.6) continue;
    if (pathDistance(x, z) < 1.3 || inPlayMat(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.42), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

function generateMounds(rng: Rng, zones: readonly ClearZone[], trees: readonly SnowTreeInstance[]): MoundInstance[] {
  const mounds: MoundInstance[] = [];
  for (let attempt = 0; attempt < 3000 && mounds.length < 44; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.8 || terrainSlopeDegrees(x, z) > 18) continue;
    if (inZones(zones, x, z) || pathDistance(x, z) < 2.3) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.8)) continue;
    if (mounds.some((m) => Math.hypot(m.x - x, m.z - z) < 3.2)) continue;
    mounds.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.5), squash: randRange(rng, 0.45, 0.7) });
  }
  return mounds;
}

function generateFloes(rng: Rng): FloeInstance[] {
  const floes: FloeInstance[] = [];
  for (let attempt = 0; attempt < 1200 && floes.length < 30; attempt++) {
    const angle = rng() * Math.PI * 2;
    const radius = coastRadius(angle) * randRange(rng, 1.06, 1.45);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (terrainHeight(x, z) > -0.9) continue;
    const scale = randRange(rng, 1.1, 2.7);
    if (floes.some((f) => Math.hypot(f.x - x, f.z - z) < (f.scale + scale) * 1.25)) continue;
    floes.push({ x, z, yaw: rng() * Math.PI * 2, scale });
  }
  return floes;
}

/** Generates all scenery for the island. Same seed, same snowfields. */
export function generateScenery(seed: number = WORLD.seed): SnowScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const trees = generateTrees(rng, seed, zones);
  const crystals = generateCrystals(rng);
  const rocks = generateRocks(rng, zones, trees);
  const mounds = generateMounds(rng, zones, trees);
  const floes = generateFloes(rng);
  // The music box was set out long after the snow fell: whatever stood in its way is taken out
  // afterwards, so every other tree and drift stays exactly where it always was.
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("snow");
  return {
    trees: trees.filter((t) => music.big(TREE_CROWNS[t.kind])(t) && free(t)),
    crystals: crystals.filter(music.small),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    mounds: mounds.filter(music.big(1)),
    floes,
  };
}

let sharedScenery: SnowScenery | null = null;

/** The scenery of the one and only Snowflake Hills. */
export function getScenery(): SnowScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
