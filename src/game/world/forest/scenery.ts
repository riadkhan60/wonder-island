/**
 * Procedural scenery: where every tree, flower, rock and lily pad goes.
 * Pure data, generated once from a seed. The renderer turns these lists into
 * instanced meshes; the physics uses the solid ones as obstacles.
 */
import { fbm2D, valueNoise2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import { BALLOON, CHIMES, MUSIC_BOX, buildClearZones, BRIDGES, DUCKLINGS, FLOWER_BEDS } from "./layout";
import { HILLS, POND, RIVER, STATIONS } from "./sites";
import { RIVER_CENTERLINE, pathDistance, riverDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

export type TreeKind = "round" | "cloud" | "pine";

/** Number of canopy colours in the rainbow forest palette. */
export const CANOPY_TINTS = 7;
/** Number of flower colours. */
export const FLOWER_TINTS = 6;

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: TreeKind;
  /** Index into the canopy palette. */
  tint: number;
}

export interface FlowerInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface RockInstance {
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

export interface BushInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface MushroomInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface GrassInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface LilyPadInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** Some pads carry a little pink flower. */
  flower: boolean;
}

export interface ReedInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** How far the crown of each kind of tree spreads from its middle, for a scale of one. */
export const TREE_CROWNS: Record<TreeKind, number> = { round: 1.7, cloud: 1.8, pine: 1.2 };

export interface Scenery {
  trees: TreeInstance[];
  flowers: FlowerInstance[];
  rocks: RockInstance[];
  bushes: BushInstance[];
  mushrooms: MushroomInstance[];
  grass: GrassInstance[];
  lilyPads: LilyPadInstance[];
  reeds: ReedInstance[];
}

const TREE_SPACING = 2.9;
const PATH_MARGIN = 2.5;
const LAND_EXTENT = WORLD.islandRadius + 4;

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

function inPlayMat(x: number, z: number): boolean {
  for (const key in STATIONS) {
    const station = STATIONS[key as keyof typeof STATIONS];
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.3) return true;
  }
  return false;
}

function randomPoint(rng: Rng): { x: number; z: number } {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  const target = 190;
  for (let attempt = 0; attempt < 9000 && trees.length < target; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95) continue;
    if (riverDistance(x, z) < RIVER.halfWidth + RIVER.bank + 0.5) continue;
    if (inZones(zones, x, z, 0.1)) continue;
    if (pathDistance(x, z) < PATH_MARGIN) continue;
    if (terrainSlopeDegrees(x, z) > 27) continue;

    // Forest patches and open meadows; the north of the island is woodier.
    const forest = fbm2D(x * 0.055 + 31, z * 0.055 - 17, seed + 77, 2);
    const density = (z < -8 ? 0.34 : 0.14) + Math.max(0, forest - 0.38) * 2.2;
    if (rng() > density) continue;

    let crowded = false;
    for (const other of trees) {
      if (Math.hypot(x - other.x, z - other.z) < TREE_SPACING) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;

    // Pines like the hills and the north; fluffy trees like the meadows.
    const hilly = HILLS.some((hill) => Math.hypot(x - hill.x, z - hill.z) < hill.radius);
    const pineChance = (hilly ? 0.55 : 0.12) + (z < -12 ? 0.2 : 0);
    const roll = rng();
    const kind: TreeKind = roll < pineChance ? "pine" : roll < pineChance + (1 - pineChance) * 0.5 ? "round" : "cloud";

    // Neighbouring trees share colours, which reads as little rainbow groves.
    const grove = valueNoise2D(x * 0.07 + 5, z * 0.07 + 9, seed + 5);
    const tint = Math.floor(grove * CANOPY_TINTS + rng() * 1.6) % CANOPY_TINTS;

    trees.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.85, 1.4), kind, tint });
  }
  return trees;
}

function generateFlowers(rng: Rng): FlowerInstance[] {
  const flowers: FlowerInstance[] = [];
  const clusters = 95;
  for (let attempt = 0, made = 0; attempt < 4000 && made < clusters; attempt++) {
    const centre = randomPoint(rng);
    if (terrainHeight(centre.x, centre.z) < 0.9) continue;
    if (pathDistance(centre.x, centre.z) < 1.6) continue;
    made++;
    const clusterTint = randInt(rng, 0, FLOWER_TINTS - 1);
    const count = randInt(rng, 4, 10);
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = Math.sqrt(rng()) * 2.6;
      const x = centre.x + Math.cos(angle) * radius;
      const z = centre.z + Math.sin(angle) * radius;
      const y = terrainHeight(x, z);
      if (y < 0.6 || inPlayMat(x, z) || pathDistance(x, z) < 1.2) continue;
      flowers.push({
        x,
        y,
        z,
        yaw: rng() * Math.PI * 2,
        scale: randRange(rng, 0.75, 1.3),
        tint: rng() < 0.8 ? clusterTint : randInt(rng, 0, FLOWER_TINTS - 1),
      });
    }
  }
  return flowers;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  // Boulders: solid obstacles that are fun to hop onto.
  for (let attempt = 0; attempt < 3000 && rocks.length < 26; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.35) continue;
    if (riverDistance(x, z) < RIVER.halfWidth + 2.6) continue;
    if (inZones(zones, x, z, 0.6) || pathDistance(x, z) < PATH_MARGIN + 0.4) continue;
    if (terrainSlopeDegrees(x, z) > 22) continue;
    let crowded = false;
    for (const other of rocks) {
      if (Math.hypot(x - other.x, z - other.z) < 5) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;
    rocks.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, 0.8, 1.35),
      squash: randRange(rng, 0.6, 0.85),
      solid: true,
    });
  }
  // Pebbles: pure decoration, mostly near the water.
  for (let attempt = 0, made = 0; attempt < 3000 && made < 60; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.05 || inPlayMat(x, z) || pathDistance(x, z) < 1.2) continue;
    const nearWater = y < 0.9 || riverDistance(x, z) < RIVER.halfWidth + RIVER.bank + 2;
    if (!nearWater && rng() > 0.15) continue;
    made++;
    rocks.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, 0.18, 0.42),
      squash: randRange(rng, 0.55, 0.9),
      solid: false,
    });
  }
  return rocks;
}

function generateBushes(rng: Rng, zones: readonly ClearZone[], trees: readonly TreeInstance[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 3000 && bushes.length < 48; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || inZones(zones, x, z, 0.4) || pathDistance(x, z) < 2) continue;
    if (riverDistance(x, z) < RIVER.halfWidth + RIVER.bank) continue;
    if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 1.6)) continue;
    bushes.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, 0.7, 1.15),
      tint: randInt(rng, 0, 2),
    });
  }
  return bushes;
}

function generateMushrooms(rng: Rng, trees: readonly TreeInstance[]): MushroomInstance[] {
  const mushrooms: MushroomInstance[] = [];
  // Little toadstools huddle at the foot of trees.
  for (let attempt = 0; attempt < 2000 && mushrooms.length < 44 && trees.length > 0; attempt++) {
    const tree = trees[Math.floor(rng() * trees.length)];
    const angle = rng() * Math.PI * 2;
    const radius = randRange(rng, 0.9, 1.7);
    const x = tree.x + Math.cos(angle) * radius;
    const z = tree.z + Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < 0.9 || inPlayMat(x, z) || pathDistance(x, z) < 1.2) continue;
    mushrooms.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.6, 1.2), tint: randInt(rng, 0, 2) });
  }
  return mushrooms;
}

function generateGrass(rng: Rng): GrassInstance[] {
  const grass: GrassInstance[] = [];
  for (let attempt = 0; attempt < 12000 && grass.length < 900; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.85 || inPlayMat(x, z) || pathDistance(x, z) < 1.5) continue;
    if (riverDistance(x, z) < RIVER.halfWidth + RIVER.bank - 1) continue;
    grass.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.7, 1.35) });
  }
  return grass;
}

function generateLilyPads(rng: Rng): LilyPadInstance[] {
  const pads: LilyPadInstance[] = [];
  const tryAdd = (x: number, z: number) => {
    if (terrainHeight(x, z) > -0.25) return;
    if (pads.some((p) => Math.hypot(x - p.x, z - p.z) < 1.3)) return;
    pads.push({
      x,
      y: WORLD.seaLevel,
      z,
      yaw: rng() * Math.PI * 2,
      scale: randRange(rng, 0.7, 1.25),
      flower: rng() < 0.4,
    });
  };
  for (let attempt = 0; attempt < 400 && pads.length < 16; attempt++) {
    const angle = rng() * Math.PI * 2;
    const radius = randRange(rng, POND.isletRadius + 2.2, POND.radius * 0.95);
    tryAdd(POND.x + Math.cos(angle) * radius, POND.z + Math.sin(angle) * radius);
  }
  const inland = RIVER_CENTERLINE.filter((p) => Math.hypot(p.x, p.z) < WORLD.islandRadius * 0.72);
  for (let attempt = 0; attempt < 400 && pads.length < 26; attempt++) {
    const p = inland[Math.floor(rng() * inland.length)];
    tryAdd(p.x + randRange(rng, -1.6, 1.6), p.z + randRange(rng, -1.6, 1.6));
  }
  return pads;
}

function generateReeds(rng: Rng): ReedInstance[] {
  const reeds: ReedInstance[] = [];
  // Cattails grow in the shallows around the pond.
  for (let attempt = 0; attempt < 1500 && reeds.length < 34; attempt++) {
    const angle = rng() * Math.PI * 2;
    const radius = randRange(rng, POND.radius * 0.85, POND.radius + POND.bank);
    const x = POND.x + Math.cos(angle) * radius;
    const z = POND.z + Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < -0.3 || y > 0.25) continue;
    reeds.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  }
  return reeds;
}

/** Generates all scenery for the island. Same seed, same forest. */
export function generateScenery(seed: number = WORLD.seed): Scenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const trees = generateTrees(rng, seed, zones);
  const flowers = generateFlowers(rng);
  const rocks = generateRocks(rng, zones);
  const bushes = generateBushes(rng, zones, trees);
  const mushrooms = generateMushrooms(rng, trees);
  const grass = generateGrass(rng);
  const lilyPads = generateLilyPads(rng);
  const reeds = generateReeds(rng);
  // The balloon landed after the forest had grown: whatever stood in its way is taken out
  // afterwards, so every other tree and flower stays exactly where it always was.
  const clearOf = (radius: number) => (item: { x: number; z: number }) =>
    Math.hypot(item.x - BALLOON.x, item.z - BALLOON.z) >= radius;
  // So did the music box, much later, and the same goes for it and its singing stones.
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("forest");
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: FLOWER_BEDS, littleOnes: DUCKLINGS });
  return {
    trees: trees.filter((t) => clearOf(5.2)(t) && music.big(TREE_CROWNS[t.kind])(t) && free(t)),
    flowers: flowers.filter((f) => clearOf(1.9)(f) && music.small(f) && open(0.15)(f)),
    rocks: rocks.filter((r) => clearOf(3.2)(r) && (r.solid ? music.big(1)(r) : music.small(r))),
    bushes: bushes.filter((b) => clearOf(3.2)(b) && music.big(1.1)(b)),
    mushrooms: mushrooms.filter((m) => clearOf(2.4)(m) && music.small(m) && open(0.2)(m)),
    grass: grass.filter((g) => clearOf(1.7)(g) && music.small(g) && open(0.2)(g)),
    lilyPads,
    reeds,
  };
}

let sharedScenery: Scenery | null = null;

/** The scenery of the one and only Rainbow Forest. */
export function getScenery(): Scenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
