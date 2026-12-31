/**
 * Procedural scenery of Builder's Town: where every tree, bush, boulder,
 * pebble and tuft of grass goes, and the builders' things lying about near
 * the work: traffic cones in short rows, stacks of pallets, piles of bricks
 * and stacks of pipes. Pure data, generated once from a seed. The streets,
 * the square, every game's ground and the paths stay clear, with room
 * between everything for Milo, and the digger, to weave through.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { pathsDistance } from "../curves";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  BALLOON,
  BRIDGES,
  CHIMES,
  CRANE,
  CUSHIONS,
  DIGGER_SHED,
  DOORS,
  FOUNTAIN,
  HOME,
  HOUSES,
  KITS,
  KIT_NEST,
  LODGE,
  MUSIC_BOX,
  NPCS,
  RAMP,
  SAND_PILE,
  SCALE,
  STEPS,
  TRUCK,
  buildClearZones,
} from "./layout";
import { PATHS, PAVED, PIPE_YARD, STREET, STREETS, type LevelRect } from "./sites";
import { coastRadius, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A round, leafy tree and a tall, narrow one. */
export type TreeKind = "round" | "tall";

/** Number of greens a tree or bush can have, of colours of grass, and of colours of pipe. */
export const TREE_TINTS = 3;
export const BUSH_TINTS = 3;
export const TUFT_TINTS = 3;
export const PIPE_TINTS = 3;

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: TreeKind;
  tint: number;
}

export interface BushInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
  /** True for a bush in flower. */
  flowers: boolean;
}

export interface RockInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** Vertical squash, so no two rocks look alike. */
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}

/** One of the builders' things: a cone, a pile of bricks. */
export interface ClutterInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A stack of wooden pallets, one to four high. */
export interface PalletInstance extends ClutterInstance {
  layers: number;
}

/** A stack of pipes lying on their sides, in one of the pipe colours. */
export interface PipeStackInstance extends ClutterInstance {
  tint: number;
}

export interface TuftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** How thick each kind of tree is at the ground, how far its crown reaches and how tall it grows, for a scale of one. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  round: { trunk: 0.32, reach: 2.2, height: 4.6 },
  tall: { trunk: 0.26, reach: 1.2, height: 5.6 },
};

/** How far a bush reaches and how tall it is, for a scale of one. */
export const BUSH_SIZE = { reach: 1.1, height: 1.2 } as const;

/** How far each of the builders' things reaches from its middle, for a scale of one. */
export const CLUTTER_SIZE = { cone: 0.3, pallet: 0.9, bricks: 0.8, pipes: 1.1 } as const;

export interface TownScenery {
  trees: TreeInstance[];
  bushes: BushInstance[];
  rocks: RockInstance[];
  cones: ClutterInstance[];
  pallets: PalletInstance[];
  bricks: ClutterInstance[];
  pipes: PipeStackInstance[];
  tufts: TuftInstance[];
}

/** The coast bulges out further than the island's plain radius. */
const LAND_EXTENT = WORLD.islandRadius + 14;
/** A street and the level verge either side of it. */
const CLEAR = STREET.halfWidth + STREET.verge;
/** The least open ground between any two hard things: room for Milo, and the digger, to pass. */
const ROOM = 2.4;
/** How near the work the builders leave their things: a house's walls, or the edge of a paved ground. */
const NEAR_WORK = 9.5;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The square, the ground of every game, the digger's bay and the pipe yard. */
const PAVED_GROUND: readonly LevelRect[] = [...PAVED, PIPE_YARD.ground];

function rectDistance(r: LevelRect, x: number, z: number): number {
  return Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south));
}

/** How far a spot is from the nearest paved ground: 0 on it. */
function pavedDistance(x: number, z: number): number {
  let best = Infinity;
  for (const r of PAVED_GROUND) best = Math.min(best, rectDistance(r, x, z));
  return best;
}

const streetDistance = (x: number, z: number) => pathsDistance(STREETS, x, z);
const footpathDistance = (x: number, z: number) => pathsDistance(PATHS, x, z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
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
 * True where something hard of a given reach may stand: wholly outside every
 * clear zone, off the streets and their verges, the paved ground and the
 * paths, with room all round it.
 */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (inZones(zones, x, z, reach)) return false;
  if (streetDistance(x, z) - reach < CLEAR + 0.5) return false;
  if (pavedDistance(x, z) - reach < 1) return false;
  if (footpathDistance(x, z) - reach < 1.5) return false;
  return hasRoom(placed, x, z, reach);
}

/** The hand-placed things, each with how far it reaches: nothing small is swallowed by one. */
const THINGS: readonly Round[] = [
  ...[...HOUSES, DIGGER_SHED, LODGE, FOUNTAIN, CRANE, SCALE, RAMP, TRUCK, SAND_PILE].map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: KIT_NEST.x, z: KIT_NEST.z, reach: KIT_NEST.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  ...STEPS.map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...CUSHIONS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius })),
  ...[...KITS, ...DOORS, ...NPCS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
  // The bridge decks, end to end: nothing pokes up through them.
  ...BRIDGES.flatMap((b) =>
    Array.from({ length: Math.ceil(b.length) + 1 }, (_, k) => {
      const s = -b.length / 2 + (b.length * k) / Math.ceil(b.length);
      return { x: b.x + b.dirX * s, z: b.z + b.dirZ * s, reach: b.width / 2 + 0.3 };
    }),
  ),
];

/** True where nothing hand-placed stands, so a pebble or a tuft is not swallowed by it. */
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
    if (towardsCoast(x, z) > 0.8 || rng() > treeCover(x, z, seed)) continue;
    if (!firmGround(x, z, 1.3, 12)) continue;
    const kind: TreeKind = rng() < 0.5 ? "round" : "tall";
    const scale = randRange(rng, 0.85, 1.3);
    const reach = TREE_SIZE[kind].trunk * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees;
}

const BUSH_COUNT = 60;

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.85 || !firmGround(x, z, 1.2, 14)) continue;
    const scale = randRange(rng, 0.7, 1.2);
    const reach = BUSH_SIZE.reach * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1), flowers: rng() < 0.35 });
  }
  return bushes;
}

const BOULDER_COUNT = 25;
const PEBBLE_COUNT = 70;

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 12000 && boulders < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.95 || !firmGround(x, z, 0.95, 18)) continue;
    const scale = randRange(rng, 0.6, 1.2);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.9), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 8000 && pebbles < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.18, 0.38), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** True where a pebble or a tuft may lie: off the streets, every paved ground and the paths, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  return streetDistance(x, z) > STREET.halfWidth + 0.8 && pavedDistance(x, z) > 0.6 && footpathDistance(x, z) > 1.3 && clearOfThings(x, z);
}

/** A spot near the work: within reach of a house's walls or of the edge of a paved ground, chosen at random. */
function nearTheWork(rng: Rng): Spot {
  const sites = HOUSES.length + PAVED_GROUND.length;
  const pick = randInt(rng, 0, sites - 1);
  const angle = rng() * Math.PI * 2;
  if (pick < HOUSES.length) {
    const house = HOUSES[pick];
    const out = house.radius + randRange(rng, 1, NEAR_WORK);
    return { x: house.x + Math.cos(angle) * out, z: house.z + Math.sin(angle) * out };
  }
  const rect = PAVED_GROUND[pick - HOUSES.length];
  // A point on the edge of the paved ground, then out from it.
  const x = randRange(rng, rect.west, rect.east);
  const z = randRange(rng, rect.north, rect.south);
  const out = randRange(rng, 1, NEAR_WORK);
  return { x: x + Math.cos(angle) * out, z: z + Math.sin(angle) * out };
}

/** True where the builders might leave something: near the work, and on firm, level ground. */
function byTheWork(x: number, z: number): boolean {
  const nearest = Math.min(...HOUSES.map((h) => apart(h, { x, z }) - h.radius), pavedDistance(x, z));
  return nearest < NEAR_WORK && firmGround(x, z, 1.2, 10);
}

const CONE_COUNT = 30;
/** How far apart the cones in a row stand. */
const CONE_GAP = 3.2;

/** Traffic cones in short rows of two or three, near the work, the way builders leave them. */
function setCones(rng: Rng, zones: readonly ClearZone[], placed: Round[]): ClutterInstance[] {
  const cones: ClutterInstance[] = [];
  for (let attempt = 0; attempt < 6000 && cones.length < CONE_COUNT; attempt++) {
    const start = nearTheWork(rng);
    const heading = rng() * Math.PI * 2;
    for (let i = randInt(rng, 2, 3) - 1; i >= 0 && cones.length < CONE_COUNT; i--) {
      const x = start.x + Math.cos(heading) * CONE_GAP * i;
      const z = start.z + Math.sin(heading) * CONE_GAP * i;
      const scale = randRange(rng, 0.9, 1.1);
      const reach = CLUTTER_SIZE.cone * scale;
      if (!byTheWork(x, z) || !standsClear(zones, placed, x, z, reach)) continue;
      placed.push({ x, z, reach });
      cones.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale });
    }
  }
  return cones;
}

/** Some of the builders' things, `count` of them, each reaching `size` at a scale of one, near the work. */
function leaveAbout<T extends ClutterInstance>(
  rng: Rng,
  zones: readonly ClearZone[],
  placed: Round[],
  count: number,
  size: number,
  make: (spot: ClutterInstance) => T,
): T[] {
  const things: T[] = [];
  for (let attempt = 0; attempt < 6000 && things.length < count; attempt++) {
    const { x, z } = nearTheWork(rng);
    const scale = randRange(rng, 0.85, 1.15);
    const reach = size * scale;
    if (!byTheWork(x, z) || !standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    things.push(make({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale }));
  }
  return things;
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
      if (placed.some((big) => apart(big, { x, z }) < big.reach + 0.3)) continue;
      if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 0.8)) continue;
      tufts.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return tufts;
}

/** Generates all scenery for the town. Same seed, same town. */
export function generateScenery(seed: number = WORLD.seed): TownScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  // The builders' things first, so they find room near the work before the trees fill it.
  const cones = setCones(rng, zones, placed);
  const pallets = leaveAbout(rng, zones, placed, 14, CLUTTER_SIZE.pallet, (spot) => ({ ...spot, layers: randInt(rng, 1, 4) }));
  const bricks = leaveAbout(rng, zones, placed, 14, CLUTTER_SIZE.bricks, (spot) => spot);
  const pipes = leaveAbout(rng, zones, placed, 10, CLUTTER_SIZE.pipes, (spot) => ({ ...spot, tint: randInt(rng, 0, PIPE_TINTS - 1) }));
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growTufts(rng, seed, placed);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("town");
  return {
    trees: trees.filter((t) => music.big(TREE_SIZE[t.kind].reach)(t) && free(t)),
    bushes: bushes.filter(music.big(BUSH_SIZE.reach)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    cones: cones.filter(music.big(CLUTTER_SIZE.cone)),
    pallets: pallets.filter(music.big(CLUTTER_SIZE.pallet)),
    bricks: bricks.filter(music.big(CLUTTER_SIZE.bricks)),
    pipes: pipes.filter(music.big(CLUTTER_SIZE.pipes)),
    tufts: tufts.filter(music.small),
  };
}

let sharedScenery: TownScenery | null = null;

/** The scenery of the one and only Builder's Town. */
export function getScenery(): TownScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
