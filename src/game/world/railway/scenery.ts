/**
 * Procedural scenery of Whistle Junction: where every tree, bush, boulder,
 * pebble and tuft of grass goes, and the railway's odds and ends waiting by
 * the line: milk churns, crates and stacks of old sleepers. Pure data,
 * generated once from a seed. The rails, the platform, the yards and the
 * paths stay clear, and no branch hangs over a track.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { polylineDistance } from "../curves";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  BALLOON,
  BELLS,
  CHIMES,
  FAWNS,
  FERN_BED,
  HOME,
  MAILBAGS,
  MUSIC_BOX,
  NPCS,
  PAVED,
  STANDING,
  STEPS,
  buildClearZones,
} from "./layout";
import { HEATHER_HILL, OPEN_VIEWS, STREAM, TUNNEL } from "./sites";
import { coastRadius, outsideRect, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";
import { RAIL_CLEAR, trackDistance } from "./tracks";

/** A broad oak and a tall, narrow poplar. */
export type TreeKind = "oak" | "poplar";
/** What waits beside the line: a milk churn, a crate, a stack of old sleepers. */
export type ClutterKind = "churn" | "crate" | "stack";

/** Number of greens a tree or bush can have, and of colours of grass. */
export const TREE_TINTS = 3;
export const BUSH_TINTS = 3;
export const TUFT_TINTS = 3;
/** The purples of the heather on its hill: the colours after the last of the grasses, which is heather itself. */
export const HEATHER_TINTS = 3;

interface Placed {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface TreeInstance extends Placed {
  kind: TreeKind;
  tint: number;
}

export interface BushInstance extends Placed {
  tint: number;
  /** True for a bush in flower. */
  flowers: boolean;
}

export interface RockInstance extends Placed {
  /** Vertical squash, so no two rocks look alike. */
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}

export interface ClutterInstance extends Placed {
  kind: ClutterKind;
}

export interface TuftInstance extends Placed {
  tint: number;
}

/** How thick each kind of tree is at the ground, how far its crown reaches and how tall it grows, for a scale of one. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  oak: { trunk: 0.36, reach: 2.4, height: 4.8 },
  poplar: { trunk: 0.26, reach: 1.1, height: 6 },
};

/** How far a bush reaches and how tall it is, for a scale of one. */
export const BUSH_SIZE = { reach: 1.1, height: 1.2 } as const;

/** How far each of the railway's odds and ends reaches from its middle, for a scale of one. */
export const CLUTTER_SIZE: Record<ClutterKind, number> = { churn: 0.4, crate: 0.7, stack: 1.1 };

export interface RailwayScenery {
  trees: TreeInstance[];
  bushes: BushInstance[];
  rocks: RockInstance[];
  clutter: ClutterInstance[];
  tufts: TuftInstance[];
}

/** The coast bulges out further than the island's plain radius. */
const LAND_EXTENT = WORLD.islandRadius + 14;
/** The least open ground between any two hard things: room for Milo to pass. */
const ROOM = 2.4;
/** How near the line the railway leaves its odds and ends. */
const NEAR_LINE = 7;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

/** How far a spot is from the nearest paved or gravelled ground: 0 on it. */
function pavedDistance(x: number, z: number): number {
  let best = Infinity;
  for (const r of PAVED) best = Math.min(best, outsideRect(r, x, z));
  return best;
}

function inZones(zones: readonly ClearZone[], x: number, z: number, padding: number): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** True where there is open ground all round something of a given reach. */
function hasRoom(placed: readonly Round[], x: number, z: number, reach: number): boolean {
  for (const other of placed) {
    if (Math.hypot(other.x - x, other.z - z) - other.reach - reach < ROOM) return false;
  }
  return true;
}

/**
 * True where something hard of a given reach may stand, with `spread` of it
 * overhead: outside every clear zone, off the paved ground and the paths, and
 * well back from every track.
 */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number, spread = reach): boolean {
  if (inZones(zones, x, z, reach)) return false;
  if (trackDistance(x, z) - spread < RAIL_CLEAR + 0.5) return false;
  if (pavedDistance(x, z) - reach < 1) return false;
  if (OPEN_VIEWS.some((view) => outsideRect(view, x, z) < spread)) return false;
  if (pathDistance(x, z) - reach < 1.5) return false;
  if (polylineDistance(STREAM.points, x, z) - reach < STREAM.halfWidth + STREAM.bank) return false;
  return hasRoom(placed, x, z, reach);
}

/** The hand-placed things, each with how far it reaches: nothing small is swallowed by one. */
const THINGS: readonly Round[] = [
  ...STANDING.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: FERN_BED.x, z: FERN_BED.z, reach: FERN_BED.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  ...STEPS.map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...MAILBAGS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius })),
  ...[...FAWNS, ...BELLS, ...NPCS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
];

function clearOfThings(x: number, z: number): boolean {
  for (const thing of THINGS) if (Math.hypot(thing.x - x, thing.z - z) < thing.reach + 0.5) return false;
  return true;
}

function randomPoint(rng: Rng): Spot {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

/** 0 in the middle of the island, 1 where the land ends. */
function towardsCoast(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

/** True where the ground is dry, high enough and gentle enough for something to stand. */
function firmGround(x: number, z: number, lowest: number, steepest: number): boolean {
  return terrainHeight(x, z) > lowest && terrainSlopeDegrees(x, z) < steepest;
}

const spin = (rng: Rng) => rng() * Math.PI * 2;

const TREE_COUNT = 95;

/** How likely a tree is to grow at a point: in loose groves, with open grass between them. */
function treeCover(x: number, z: number, seed: number): number {
  const patch = fbm2D(x * 0.045 + 7, z * 0.045 - 3, seed + 5, 2);
  return Math.min(1, Math.max(0, (patch - 0.3) / 0.3)) * 0.8 + 0.2;
}

function growTrees(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  for (let attempt = 0; attempt < 30000 && trees.length < TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.82 || rng() > treeCover(x, z, seed)) continue;
    const kind: TreeKind = rng() < 0.55 ? "oak" : "poplar";
    const scale = randRange(rng, 0.85, 1.3);
    const reach = TREE_SIZE[kind].trunk * scale;
    if (!firmGround(x, z, 1.2, 12) || !standsClear(zones, placed, x, z, reach, TREE_SIZE[kind].reach * scale)) continue;
    placed.push({ x, z, reach });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees;
}

const BUSH_COUNT = 60;

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.86 || !firmGround(x, z, 1.1, 14)) continue;
    const scale = randRange(rng, 0.7, 1.2);
    const reach = BUSH_SIZE.reach * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale, tint: randInt(rng, 0, BUSH_TINTS - 1), flowers: rng() < 0.35 });
  }
  return bushes;
}

/** True where a pebble or a tuft may lie: off the ballast, the paved ground and the paths, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  return trackDistance(x, z) > RAIL_CLEAR && pavedDistance(x, z) > 0.6 && pathDistance(x, z) > 1.3 && clearOfThings(x, z);
}

const BOULDER_COUNT = 22;
const PEBBLE_COUNT = 70;

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  for (let attempt = 0; attempt < 12000 && rocks.length < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.95 || !firmGround(x, z, 0.8, 18)) continue;
    const scale = randRange(rng, 0.6, 1.2);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale, squash: randRange(rng, 0.6, 0.9), solid: true });
  }
  const all = rocks.length + PEBBLE_COUNT;
  for (let attempt = 0; attempt < 8000 && rocks.length < all; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale: randRange(rng, 0.18, 0.38), squash: randRange(rng, 0.55, 0.8), solid: false });
  }
  return rocks;
}

const CLUTTER: readonly [ClutterKind, number][] = [
  ["stack", 12],
  ["crate", 14],
  ["churn", 16],
];

/** The railway's odds and ends, a few steps back from the line. */
function leaveClutter(rng: Rng, zones: readonly ClearZone[], placed: Round[]): ClutterInstance[] {
  const clutter: ClutterInstance[] = [];
  for (const [kind, count] of CLUTTER) {
    let left = count;
    for (let attempt = 0; attempt < 8000 && left > 0; attempt++) {
      const { x, z } = randomPoint(rng);
      const scale = randRange(rng, 0.9, 1.1);
      const reach = CLUTTER_SIZE[kind] * scale;
      if (trackDistance(x, z) > NEAR_LINE || !firmGround(x, z, 1.2, 10) || !standsClear(zones, placed, x, z, reach)) continue;
      placed.push({ x, z, reach });
      clutter.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale, kind });
      left--;
    }
  }
  return clutter;
}

const TUFT_COUNT = 220;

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
      tufts.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return tufts;
}

const HEATHER_COUNT = 130;

/** Heather all over the heather hill, thick enough to run through, with the grass left short round the star on its top. */
function growHeather(rng: Rng): TuftInstance[] {
  const { x: hillX, z: hillZ, radius } = HEATHER_HILL;
  const heather: TuftInstance[] = [];
  for (let attempt = 0; attempt < 4000 && heather.length < HEATHER_COUNT; attempt++) {
    const angle = spin(rng);
    const far = radius * 0.95 * Math.sqrt(rng());
    const x = hillX + Math.cos(angle) * far;
    const z = hillZ + Math.sin(angle) * far;
    if (far < 1.5 || heather.some((t) => Math.hypot(t.x - x, t.z - z) < 1)) continue;
    heather.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale: randRange(rng, 1.1, 1.7), tint: TUFT_TINTS - 1 + randInt(rng, 0, HEATHER_TINTS - 1) });
  }
  return heather;
}

/**
 * A hedge along the foot of the hill over the tunnel, on either side of it.
 * Its slope is too steep to climb: the hedge says so before Milo runs on the
 * spot against it.
 */
function plantHedge(rng: Rng): BushInstance[] {
  const hedge: BushInstance[] = [];
  const each = 7;
  for (const side of [-1, 1]) {
    for (let i = 0; i < each; i++) {
      const along = (i / (each - 1)) * 2 - 1;
      const x = TUNNEL.x + side * (TUNNEL.halfWidth - 0.25 - Math.abs(along) * 0.45);
      const z = TUNNEL.z + along * (TUNNEL.halfLength - 2.4);
      hedge.push({ x, y: terrainHeight(x, z), z, yaw: spin(rng), scale: randRange(rng, 0.85, 1.1), tint: i % BUSH_TINTS, flowers: i % 2 === 1 });
    }
  }
  return hedge;
}

/** How far a tree's leaves keep from what there is to climb or to bounce on, so that nobody misses it behind them. */
const IN_SIGHT = 3.6;
const inSight = (tree: TreeInstance) => [...STEPS, ...MAILBAGS].every((thing) => Math.hypot(tree.x - thing.x, tree.z - thing.z) - TREE_SIZE[tree.kind].reach * tree.scale > IN_SIGHT);

/** Generates all scenery for the railway. Same seed, same railway. */
export function generateScenery(seed: number = WORLD.seed): RailwayScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  // The odds and ends first, so they find room near the line before the trees fill it.
  const clutter = leaveClutter(rng, zones, placed);
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growTufts(rng, seed, placed);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("railway");
  // These two have a dice of their own, so that everything else stands where it always stood.
  const hills = createRng(seed + 61);
  return {
    trees: trees.filter((t) => music.big(TREE_SIZE[t.kind].reach)(t) && inSight(t) && free(t)),
    bushes: [...bushes.filter(music.big(BUSH_SIZE.reach)), ...plantHedge(hills)],
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    clutter: clutter.filter((c) => music.big(CLUTTER_SIZE[c.kind])(c)),
    // Heather first: where a phone draws only some of the tufts, it leaves out the last of them.
    tufts: [...growHeather(hills), ...tufts.filter(music.small)],
  };
}

let sharedScenery: RailwayScenery | null = null;

/** The scenery of the one and only Whistle Junction. */
export function getScenery(): RailwayScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
