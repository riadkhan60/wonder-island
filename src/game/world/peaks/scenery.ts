/**
 * Procedural scenery of Breezy Peaks: where every fir, spruce, birch,
 * boulder, pebble, wildflower, snow drift and clump of bamboo goes. Pure
 * data, generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";
import { poseAt } from "../track";
import type { ClearZone, Point3 } from "../types";
import { SNOW_LINE, WORLD } from "./config";
import {
  BRIDGES,
  CHIMES,
  CUBS,
  GROVE,
  HOME,
  KITES,
  MUSIC_BOX,
  STEPS,
  TRAMPOLINES,
  buildClearZones,
} from "./layout";
import { SKY_CLEARANCE, SKY_CORRIDOR, SKY_TRACK } from "./courses";
import { runCover } from "./run";
import { LAKE, PATHS, STATIONS } from "./sites";
import { coastRadius, lakeDistance, mountainRise, pathDistance, snowCover, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A short round fir, a tall thin spruce, and a birch with a white trunk and a little round crown. */
export type PeakTreeKind = "fir" | "spruce" | "birch";

/** Number of greens a tree's needles or leaves can have. */
export const TREE_TINTS = 4;
/** Number of colours of wildflower. */
export const FLOWER_TINTS = 5;

export interface PeakTreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: PeakTreeKind;
  tint: number;
  /** True for a tree high enough up the mountain to have snow on its branches. */
  snowy: boolean;
}

export interface PeakRockInstance {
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

export interface FlowerInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** A soft heap of snow lying on the upper mountain. Milo walks over it. */
export interface DriftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  squash: number;
}

/** A clump of bamboo canes in Ruby's grove. */
export interface BambooInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** How many canes grow in the clump. */
  canes: number;
}

/** How far each kind of tree's crown reaches from its middle, and how tall it is, for a scale of one. */
export const TREE_SIZE: Record<PeakTreeKind, { reach: number; height: number }> = {
  fir: { reach: 1.25, height: 3.8 },
  spruce: { reach: 1, height: 5.4 },
  birch: { reach: 1.4, height: 4.6 },
};

/** How thick each kind of tree's trunk is, from its middle, for a scale of one. */
export const TREE_TRUNK: Record<PeakTreeKind, number> = { fir: 0.28, spruce: 0.26, birch: 0.2 };

/** A clump of bamboo: how far its canes stand from its middle, how far its leaves reach and how tall it grows, for a scale of one. */
export const BAMBOO_SIZE = { base: 0.5, reach: 1.1, height: 4.4 } as const;

export interface PeakScenery {
  trees: PeakTreeInstance[];
  rocks: PeakRockInstance[];
  flowers: FlowerInstance[];
  drifts: DriftInstance[];
  bamboo: BambooInstance[];
}

const TREE_SPACING = 3.4;
/** Trees stand well back from the trails: their crowns are wide, and the camera follows Milo along the trail. */
const TREE_PATH_MARGIN = 3.4;
const PATH_MARGIN = 2.5;
/** No tree grows higher up the mountain than this: above it there is only rock and snow. */
export const TREE_LINE = SNOW_LINE + 1.5;
/** The coast bulges out further than the average radius in places, most of all round the village in the south. */
const LAND_EXTENT = WORLD.islandRadius + 14;

/** The pine wood in the north-west, between the sled run and the sea, where a star and a gem hide among the trees. */
export const PINE_WOOD = { x: -50, z: -30, radius: 20 } as const;

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** The clearings that stay bare: where Milo starts each game and where the cable car stops. */
const BARE_CLEARINGS = [STATIONS.yuki, STATIONS.gus, STATIONS.lola, STATIONS.chimes, STATIONS.cable, STATIONS.grotto];

/** True on the flat ground where a game starts, the bells stand or the cable car stops. */
function inBareClearing(x: number, z: number): boolean {
  for (const station of BARE_CLEARINGS) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

/** True where nothing hand-placed stands, so a small flower or a pebble is not swallowed by it. */
function clearOfThings(x: number, z: number): boolean {
  const here = { x, z };
  if (apart(HOME, here) < HOME.radius + 0.5) return false;
  for (const step of STEPS) if (apart(step, here) < step.radius + 0.5) return false;
  for (const chime of CHIMES) if (apart(chime, here) < chime.radius + 0.6) return false;
  for (const bouncer of TRAMPOLINES) if (apart(bouncer, here) < bouncer.capRadius + 0.6) return false;
  for (const little of CUBS) if (apart(little, here) < 1.4) return false;
  for (const kite of KITES) if (apart(kite, here) < 1.4) return false;
  for (const bridge of BRIDGES) if (apart(bridge, here) < bridge.length / 2 + 1) return false;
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

/** True on the shore of the lake or in its water. */
function byTheLake(x: number, z: number, padding: number): boolean {
  return lakeDistance(x, z) < LAKE.radius + padding;
}

/**
 * True where something as tall as `top` and as wide as `reach` stays clear of
 * the eagle's flight: below the lowest Skye can be steered, with room to spare,
 * wherever she can fly over it.
 */
export function belowTheFlight(x: number, z: number, reach: number, top: number): boolean {
  // Not just where the loop passes nearest: where it dips, a lower stretch a
  // little further along can pass just as close.
  const near = reach + SKY_CORRIDOR.side + SKY_CLEARANCE.side;
  for (const p of flightSamples()) {
    if (Math.hypot(p.x - x, p.z - z) < near && top >= p.y - SKY_CORRIDOR.down - SKY_CLEARANCE.below) return false;
  }
  return true;
}

let samples: readonly Point3[] | null = null;

/** Points along the eagle's loop, half a step apart. */
function flightSamples(): readonly Point3[] {
  if (!samples) samples = Array.from({ length: Math.ceil(SKY_TRACK.length * 2) }, (_, i) => poseAt(SKY_TRACK, i / 2));
  return samples;
}

/** True where a tree may stand: dry, below the tree line, not too steep, off the trails and the sled run, out of every clearing. */
function treeCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  const y = terrainHeight(x, z);
  if (y < 0.95 || y > TREE_LINE || terrainSlopeDegrees(x, z) > 38) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < TREE_PATH_MARGIN) return false;
  return runCover(x, z) === 0 && !byTheLake(x, z, 3);
}

/**
 * How likely a tree is to grow at a point: in patches round the mountain's
 * foot and up its sides, thinner round the village and on the open meadows,
 * where children run about.
 */
function woodiness(x: number, z: number, seed: number): number {
  const patch = fbm2D(x * 0.05 + 17, z * 0.05 - 41, seed + 5, 2);
  const village = smoothstep(28, 42, z) * smoothstep(34, 18, Math.abs(x));
  return smoothstep(0.32, 0.55, patch) * 0.8 - village * 0.55 + 0.05;
}

/** Birches like the low green meadows; firs and spruces climb the mountain. */
function kindFor(rng: Rng, y: number, inWood: boolean): PeakTreeKind {
  if (!inWood && y < 4.5 && rng() < 0.38) return "birch";
  return rng() < 0.55 ? "fir" : "spruce";
}

/** The most trees on the mountain, and how many of them grow close together in the pine wood. */
const TREE_COUNT = 175;
const WOOD_TREES = 40;

function generateTrees(rng: Rng, seed: number, zones: readonly ClearZone[]): PeakTreeInstance[] {
  const trees: PeakTreeInstance[] = [];
  const plant = (x: number, z: number, inWood: boolean): boolean => {
    if (!treeCanGrow(zones, x, z)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < TREE_SPACING)) return false;
    const y = terrainHeight(x, z);
    const kind = kindFor(rng, y, inWood);
    const scale = randRange(rng, 0.85, 1.3);
    if (!belowTheFlight(x, z, TREE_SIZE[kind].reach * scale, y + TREE_SIZE[kind].height * scale)) return false;
    trees.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale,
      kind,
      tint: randInt(rng, 0, TREE_TINTS - 1),
      snowy: kind !== "birch" && (y > SNOW_LINE - 2.5 || snowCover(x, z, y) > 0.25),
    });
    return true;
  };
  // The pine wood grows thick, whatever the rest of the mountain does.
  let inWood = 0;
  for (let attempt = 0; attempt < 4000 && inWood < WOOD_TREES; attempt++) {
    const { x, z } = pointAround(rng, PINE_WOOD, 0, PINE_WOOD.radius);
    if (plant(x, z, true)) inWood++;
  }
  for (let attempt = 0; attempt < 24000 && trees.length < TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (rng() > woodiness(x, z, seed)) continue;
    plant(x, z, false);
  }
  return trees;
}

/** Which way the opening of Ruby's grove looks: towards the end of the trail that comes from the chalet. */
const GROVE_DOOR = (() => {
  const end = PATHS[4][PATHS[4].length - 1];
  return Math.atan2(end.z - GROVE.z, end.x - GROVE.x);
})();

/** How far either side of its opening the bamboo leaves a way in, in radians. */
const GROVE_DOOR_WIDTH = 0.55;

/** The smallest angle between two directions. */
function turnBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

/** Bamboo grows in a ring round the middle of Ruby's grove, with a way in from the trail and a clearing in the middle. */
function generateBamboo(rng: Rng, zones: readonly ClearZone[]): BambooInstance[] {
  // The grove keeps out everything else, but not its own bamboo.
  const others = zones.filter((zone) => zone.x !== GROVE.x || zone.z !== GROVE.z);
  const clumps: BambooInstance[] = [];
  for (let attempt = 0; attempt < 3000 && clumps.length < 20; attempt++) {
    const angle = rng() * Math.PI * 2;
    if (turnBetween(angle, GROVE_DOOR) < GROVE_DOOR_WIDTH) continue;
    const radius = randRange(rng, 3.6, GROVE.radius + 1);
    const x = GROVE.x + Math.cos(angle) * radius;
    const z = GROVE.z + Math.sin(angle) * radius;
    const scale = randRange(rng, 0.85, 1.2);
    if (inZones(others, x, z, BAMBOO_SIZE.base * scale - 0.6) || pathDistance(x, z) < 2) continue;
    if (clumps.some((c) => Math.hypot(c.x - x, c.z - z) < 1.9)) continue;
    clumps.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, canes: randInt(rng, 4, 7) });
  }
  return clumps;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], trees: readonly Spot[], bamboo: readonly Spot[]): PeakRockInstance[] {
  const rocks: PeakRockInstance[] = [];
  const settle = (x: number, z: number, steepest: number): boolean => {
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > steepest) return false;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN || runCover(x, z) > 0) return false;
    if (byTheLake(x, z, 2.5)) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) return false;
    if (bamboo.some((b) => Math.hypot(b.x - x, b.z - z) < 2.4)) return false;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) return false;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.35), squash: randRange(rng, 0.6, 0.85), solid: true });
    return true;
  };
  // Boulders lie all over the mountain's sides, most of them above the trees.
  let onMountain = 0;
  for (let attempt = 0; attempt < 6000 && onMountain < 26; attempt++) {
    const { x, z } = randomPoint(rng);
    if (mountainRise(x, z) < 0.25) continue;
    if (settle(x, z, 32)) onMountain++;
  }
  let below = 0;
  for (let attempt = 0; attempt < 4000 && below < 12; attempt++) {
    const { x, z } = randomPoint(rng);
    if (mountainRise(x, z) >= 0.25 || towardsCoast(x, z) > 0.95) continue;
    if (settle(x, z, 20)) below++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 4000 && pebbles < 70; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.2 || byTheLake(x, z, 0.5)) continue;
    if (pathDistance(x, z) < 1.3 || runCover(x, z) > 0 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.42), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** Wildflowers grow on the green meadows round the village and the lake, never up in the snow. */
function generateFlowers(rng: Rng, seed: number): FlowerInstance[] {
  const flowers: FlowerInstance[] = [];
  for (let attempt = 0; attempt < 12000 && flowers.length < 130; attempt++) {
    // Flowers grow in drifts of one colour, like the meadows they are named after.
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.07 - 9, centre.z * 0.07 + 23, seed + 9, 2) < 0.45) continue;
    const tint = randInt(rng, 0, FLOWER_TINTS - 1);
    for (let i = randInt(rng, 2, 5); i > 0; i--) {
      const x = centre.x + randRange(rng, -1.6, 1.6);
      const z = centre.z + randRange(rng, -1.6, 1.6);
      const y = terrainHeight(x, z);
      if (y < 0.95 || y > 9 || terrainSlopeDegrees(x, z) > 22 || snowCover(x, z, y) > 0.1) continue;
      if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || byTheLake(x, z, 1) || !clearOfThings(x, z)) continue;
      if (flowers.some((f) => Math.hypot(f.x - x, f.z - z) < 0.7)) continue;
      flowers.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return flowers;
}

/** Soft heaps of snow lie about on the upper mountain, off the sled run and the trails. */
function generateDrifts(rng: Rng, zones: readonly ClearZone[], rocks: readonly PeakRockInstance[]): DriftInstance[] {
  const drifts: DriftInstance[] = [];
  for (let attempt = 0; attempt < 5000 && drifts.length < 34; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (snowCover(x, z, y) < 0.9 || runCover(x, z) > 0 || terrainSlopeDegrees(x, z) > 26) continue;
    if (inZones(zones, x, z) || pathDistance(x, z) < 2.3) continue;
    if (rocks.some((r) => r.solid && Math.hypot(r.x - x, r.z - z) < 2.2)) continue;
    if (drifts.some((d) => Math.hypot(d.x - x, d.z - z) < 3.4)) continue;
    drifts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.5), squash: randRange(rng, 0.4, 0.65) });
  }
  return drifts;
}

/** Generates all scenery for the mountain. Same seed, same woods. */
export function generateScenery(seed: number = WORLD.seed): PeakScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const trees = generateTrees(rng, seed, zones);
  const bamboo = generateBamboo(rng, zones);
  const rocks = generateRocks(rng, zones, trees, bamboo);
  const flowers = generateFlowers(rng, seed);
  const drifts = generateDrifts(rng, zones, rocks);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("peaks");
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: KITES, littleOnes: CUBS });
  return {
    trees: trees.filter((t) => music.big(TREE_SIZE[t.kind].reach)(t) && free(t)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    flowers: flowers.filter((f) => music.small(f) && open(0.15)(f)),
    drifts: drifts.filter(music.big(1)),
    bamboo,
  };
}

let sharedScenery: PeakScenery | null = null;

/** The scenery of the one and only Breezy Peaks. */
export function getScenery(): PeakScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
