/**
 * Procedural scenery of Puffin Harbour: where every tree, bush, boulder,
 * pebble and tuft of grass goes, and the harbour's odds and ends along the
 * shore: lobster-red barrels, stacks of crates and coils of rope. Pure data,
 * grown once from a seed. The roads, the quay, the water and everything a
 * child comes for stay clear, with room for Milo between any two hard things.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, BUILDINGS, CHIMES, HOME, LIFE_RINGS, MUSIC_BOX, NETS, NPCS, PUFFLINGS, PUFFLING_NEST, STEPS, buildClearZones } from "./layout";
import { BANK, ROAD_HALF } from "./sites";
import { coastRadius, pathDistance, shoreDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A wind-bent pine, and a small round tree. */
export type TreeKind = "pine" | "round";
/** A barrel, a stack of crates and a coil of rope. */
export type CargoKind = "barrel" | "crate" | "rope";

/** Number of greens a tree or bush can have, and of colours of grass. */
export const TREE_TINTS = 3;
export const BUSH_TINTS = 3;
export const TUFT_TINTS = 3;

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
  /** True for a bush of pink thrift in flower. */
  flowers: boolean;
}
export interface RockInstance extends ScatterInstance {
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}
export interface CargoInstance extends ScatterInstance {
  kind: CargoKind;
}
export interface TuftInstance extends ScatterInstance {
  tint: number;
}

/** How thick each kind of tree is at the ground, how far its crown reaches and how tall it grows, for a scale of one. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  pine: { trunk: 0.28, reach: 1.6, height: 5.4 },
  round: { trunk: 0.3, reach: 1.9, height: 4 },
};
export const BUSH_SIZE = { reach: 1, height: 0.9 } as const;
/** How far each of the odds and ends reaches from its middle, for a scale of one. */
export const CARGO_SIZE: Record<CargoKind, number> = { barrel: 0.5, crate: 0.8, rope: 0.6 };

export interface HarbourScenery {
  trees: TreeInstance[];
  bushes: BushInstance[];
  rocks: RockInstance[];
  cargo: CargoInstance[];
  tufts: TuftInstance[];
}

const LAND_EXTENT = WORLD.islandRadius + 8;
/** The least open ground between any two hard things. */
const ROOM = 2.2;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

function inZones(zones: readonly ClearZone[], x: number, z: number, padding: number): boolean {
  for (const zone of zones) if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  return false;
}

/** True where something hard of a given reach may stand: outside every clear zone, back from the water, with room all round. */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (shoreDistance(x, z) - reach < BANK.level + 0.3 || inZones(zones, x, z, reach)) return false;
  return placed.every((other) => Math.hypot(other.x - x, other.z - z) - other.reach - reach >= ROOM);
}

/** The hand-placed things: nothing small is swallowed by one, or pokes up through a deck. */
const THINGS: readonly Round[] = [
  ...BUILDINGS.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: PUFFLING_NEST.x, z: PUFFLING_NEST.z, reach: PUFFLING_NEST.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  ...STEPS.map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...LIFE_RINGS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius })),
  ...[...PUFFLINGS, ...NPCS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
  ...NETS.map((n) => ({ x: n.x, z: n.z, reach: 1.4 })),
  ...BRIDGES.flatMap((b) =>
    Array.from({ length: Math.ceil(b.length) + 1 }, (_, k) => {
      const s = -b.length / 2 + (b.length * k) / Math.ceil(b.length);
      return { x: b.x + b.dirX * s, z: b.z + b.dirZ * s, reach: b.width / 2 + 0.3 };
    }),
  ),
];

/** True where a pebble or a tuft may lie: off the roads and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  return pathDistance(x, z) > ROAD_HALF + 0.5 && THINGS.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + 0.5);
}

const randomPoint = (rng: Rng): Spot => ({ x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) });
const towardsCoast = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
const firmGround = (x: number, z: number, lowest: number, steepest: number) => terrainHeight(x, z) > lowest && terrainSlopeDegrees(x, z) < steepest;

const TREE_COUNT = 78;
/** The least distance from a friend to a tree: the camera comes up behind Milo as he walks to them, and any nearer a tree fills the picture. */
const FRIEND_ROOM = 5.4;
const BUSH_COUNT = 58;
const BOULDER_COUNT = 24;
const PEBBLE_COUNT = 70;
const CARGO_COUNT = 34;
const TUFT_COUNT = 200;

function growTrees(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  for (let attempt = 0; attempt < 30000 && trees.length < TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    // In loose groves, with open grass between them.
    const cover = Math.min(1, Math.max(0, (fbm2D(x * 0.05 + 7, z * 0.05 - 3, seed + 5, 2) - 0.3) / 0.3)) * 0.8 + 0.2;
    if (towardsCoast(x, z) > 0.86 || rng() > cover || !firmGround(x, z, 1.3, 20)) continue;
    const kind: TreeKind = rng() < 0.6 ? "pine" : "round";
    const scale = randRange(rng, 0.8, 1.2);
    const reach = TREE_SIZE[kind].trunk * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees.filter((tree) => NPCS.every((friend) => Math.hypot(tree.x - friend.x, tree.z - friend.z) > FRIEND_ROOM));
}

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.9 || !firmGround(x, z, 1.1, 20)) continue;
    const scale = randRange(rng, 0.7, 1.2);
    const reach = BUSH_SIZE.reach * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1), flowers: rng() < 0.45 });
  }
  return bushes;
}

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  for (let attempt = 0; attempt < 12000 && rocks.length < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.95 || !firmGround(x, z, 0.9, 20)) continue;
    const scale = randRange(rng, 0.6, 1.2);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.9), solid: true });
  }
  const boulders = rocks.length;
  for (let attempt = 0; attempt < 8000 && rocks.length < boulders + PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.18, 0.38), squash: randRange(rng, 0.55, 0.8), solid: false });
  }
  return rocks;
}

const CARGO_KINDS: readonly CargoKind[] = ["barrel", "crate", "rope"];

/** Barrels, crates and rope left about near the shore, the way a working harbour leaves them. */
function leaveCargo(rng: Rng, zones: readonly ClearZone[], placed: Round[]): CargoInstance[] {
  const cargo: CargoInstance[] = [];
  for (let attempt = 0; attempt < 20000 && cargo.length < CARGO_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (shoreDistance(x, z) > 11 || towardsCoast(x, z) > 0.86 || !firmGround(x, z, 1.2, 10)) continue;
    const kind = CARGO_KINDS[randInt(rng, 0, 2)];
    const scale = randRange(rng, 0.9, 1.15);
    const reach = CARGO_SIZE[kind] * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    cargo.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind });
  }
  return cargo;
}

/** Tufts of long grass, in loose drifts. */
function growTufts(rng: Rng, seed: number, placed: readonly Round[]): TuftInstance[] {
  const tufts: TuftInstance[] = [];
  for (let attempt = 0; attempt < 14000 && tufts.length < TUFT_COUNT; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 - 5, centre.z * 0.06 + 14, seed + 11, 2) < 0.42) continue;
    const tint = randInt(rng, 0, TUFT_TINTS - 1);
    for (let i = randInt(rng, 2, 4); i > 0; i--) {
      const x = centre.x + randRange(rng, -1.8, 1.8);
      const z = centre.z + randRange(rng, -1.8, 1.8);
      if (!firmGround(x, z, 1, 25) || !lyingRoom(x, z)) continue;
      if (placed.some((big) => Math.hypot(big.x - x, big.z - z) < big.reach + 0.3)) continue;
      if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 0.8)) continue;
      tufts.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return tufts;
}

/** Generates all scenery for the harbour. Same seed, same harbour. */
export function generateScenery(seed: number = WORLD.seed): HarbourScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  // The odds and ends first, so they find room by the shore before the bushes fill it.
  const cargo = leaveCargo(rng, zones, placed);
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growTufts(rng, seed, placed);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("harbour");
  return {
    trees: trees.filter((t) => free(t) && music.big(TREE_SIZE[t.kind].reach)(t) && NETS.every((n) => Math.hypot(n.x - t.x, n.z - t.z) > TREE_SIZE[t.kind].reach * t.scale + 0.6)),
    bushes: bushes.filter(music.big(BUSH_SIZE.reach)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    cargo: cargo.filter((c) => music.big(CARGO_SIZE[c.kind])(c)),
    tufts: tufts.filter(music.small),
  };
}

let sharedScenery: HarbourScenery | null = null;

/** The scenery of the one and only Puffin Harbour. */
export function getScenery(): HarbourScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
