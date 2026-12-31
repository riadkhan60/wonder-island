/**
 * Procedural scenery of Cogwheel City: where every tree, bush, pebble and
 * tuft of grass goes, and the inventors' odds and ends: spare cogs leaning
 * together, copper springs and barrels of bolts. Pure data, grown once from a
 * seed. The race road, the streets, the canal and everything a child comes
 * for stay clear, with room for Milo and his racer between any two hard things.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { roadNearest } from "./circuit";
import { WORLD } from "./config";
import { BALLOON, BRIDGES, CHIMES, COILS, HOME, JOEYS, MUSIC_BOX, NPCS, SAUCER, ROBOTS, STANDING, STEPS, buildClearZones } from "./layout";
import { pavedDistance } from "./paving";
import { BAY, CANAL, CIRCUIT, GAME_ROOMS } from "./sites";
import { canalDistance, coastRadius, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A tree clipped round like a ball on a stem, and a tall narrow poplar. */
export type TreeKind = "round" | "poplar";
/** A few spare cogs leaning together, a big copper spring standing up, and a barrel of bolts. */
export type PartsKind = "cogs" | "spring" | "barrel";

/** Number of greens a tree, a bush or a tuft can have. */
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
  /** True for a bush with flowers on it. */
  flowers: boolean;
}
export interface PartsInstance extends ScatterInstance {
  kind: PartsKind;
  tint: number;
}
export interface PebbleInstance extends ScatterInstance {
  squash: number;
}
export interface TuftInstance extends ScatterInstance {
  tint: number;
}

/** How thick each kind of tree is at the ground, how far its crown reaches and how tall it grows, for a scale of one. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  round: { trunk: 0.28, reach: 1.7, height: 4.4 },
  poplar: { trunk: 0.3, reach: 1.1, height: 6.6 },
};
export const BUSH_SIZE = { reach: 0.85, height: 0.95 } as const;
/** How far each of the odds and ends reaches from its middle, for a scale of one. */
export const PARTS_SIZE: Record<PartsKind, number> = { cogs: 0.95, spring: 0.55, barrel: 0.5 };

export interface CityScenery {
  trees: TreeInstance[];
  bushes: BushInstance[];
  parts: PartsInstance[];
  pebbles: PebbleInstance[];
  tufts: TuftInstance[];
}

const LAND_EXTENT = WORLD.islandRadius + 4;
/** The least open ground between any two hard things: room for Milo, and for the racer to squeeze by. */
const ROOM = 2.6;
/** The least ground between anything hard and the edge of the race road, and between anything hard and a street or a yard. */
const VERGE = 2;
const KERB = 1.6;
/** The least distance from a friend to a tree: the camera comes up behind Milo as he walks to them, and any nearer a tree fills the picture. */
const FRIEND_ROOM = 5.6;

const TREE_COUNT = 92;
const BUSH_COUNT = 66;
const PARTS_COUNT = 36;
const PEBBLE_COUNT = 60;
const TUFT_COUNT = 190;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

/** True where something hard of a given reach may stand: outside every clear zone, back from the road, the streets and the water, with room all round. */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (roadNearest(x, z).distance - reach < CIRCUIT.halfWidth + VERGE || pavedDistance(x, z) - reach < KERB) return false;
  if (canalDistance(x, z) - reach < CANAL.bank + 0.4) return false;
  for (const zone of zones) if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + reach) return false;
  return placed.every((other) => Math.hypot(other.x - x, other.z - z) - other.reach - reach >= ROOM);
}

/** True where a tree's crown, `reach` from its stem, hangs over nothing but grass: not over the race road, anything paved, a game's room or the racer's bay. The clear zones keep it out of the houses. */
function hangsClear(x: number, z: number, reach: number): boolean {
  if (roadNearest(x, z).distance - reach < CIRCUIT.halfWidth + 0.5 || pavedDistance(x, z) - reach < 0.3) return false;
  if (Math.hypot(x - BAY.x, z - BAY.z) - reach < 2.4) return false;
  return GAME_ROOMS.every((room) => Math.hypot(Math.max(0, Math.abs(x - room.x) - room.halfX), Math.max(0, Math.abs(z - room.z) - room.halfZ)) - reach > 0.2);
}

/** The hand-placed things: nothing small is swallowed by one, or pokes up through a deck. */
const THINGS: readonly Round[] = [
  ...STANDING.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: SAUCER.x, z: SAUCER.z, reach: SAUCER.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  { x: BAY.x, z: BAY.z, reach: 2.4 },
  ...STEPS.map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...COILS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius })),
  ...[...JOEYS, ...NPCS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
  ...ROBOTS.map((n) => ({ x: n.x, z: n.z, reach: 1.2 })),
  ...BRIDGES.map((b) => ({ x: b.x, z: b.z, reach: 0 })),
];

/** True where a pebble or a tuft may lie: off the road and the streets, out of the games' rooms, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  if (pavedDistance(x, z) < 0.4 || roadNearest(x, z).distance < CIRCUIT.halfWidth + 0.5) return false;
  if (GAME_ROOMS.some((room) => Math.abs(x - room.x) < room.halfX && Math.abs(z - room.z) < room.halfZ)) return false;
  return THINGS.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + 0.5);
}

const randomPoint = (rng: Rng): Spot => ({ x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) });
const towardsCoast = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
const firmGround = (x: number, z: number, lowest: number, steepest: number) => terrainHeight(x, z) > lowest && terrainSlopeDegrees(x, z) < steepest;

function growTrees(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  for (let attempt = 0; attempt < 40000 && trees.length < TREE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    // Out on the shore in loose groves; among the houses wherever there is room.
    const shore = roadNearest(x, z).side > 0;
    const cover = shore ? Math.min(1, Math.max(0, (fbm2D(x * 0.05 + 3, z * 0.05 - 8, seed + 5, 2) - 0.32) / 0.3)) * 0.35 + 0.05 : 1;
    if (towardsCoast(x, z) > 0.93 || rng() > cover || !firmGround(x, z, 1.3, 20)) continue;
    const kind: TreeKind = rng() < 0.6 ? "round" : "poplar";
    const scale = randRange(rng, 0.8, 1.15);
    const reach = TREE_SIZE[kind].trunk * scale;
    if (!standsClear(zones, placed, x, z, reach) || !hangsClear(x, z, TREE_SIZE[kind].reach * scale)) continue;
    if (NPCS.some((friend) => Math.hypot(x - friend.x, z - friend.z) < FRIEND_ROOM)) continue;
    placed.push({ x, z, reach });
    trees.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
  }
  return trees;
}

function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): BushInstance[] {
  const bushes: BushInstance[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.94 || !firmGround(x, z, 1.25, 20)) continue;
    const scale = randRange(rng, 0.7, 1.2);
    const reach = BUSH_SIZE.reach * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, tint: randInt(rng, 0, BUSH_TINTS - 1), flowers: rng() < 0.4 });
  }
  return bushes;
}

const PARTS_KINDS: readonly PartsKind[] = ["cogs", "spring", "barrel"];

/** Spare cogs, springs and barrels of bolts, left about the way inventors leave them: most of them in the city, a few out on the shore. */
function leaveParts(rng: Rng, zones: readonly ClearZone[], placed: Round[]): PartsInstance[] {
  const parts: PartsInstance[] = [];
  for (let attempt = 0; attempt < 30000 && parts.length < PARTS_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    const shore = roadNearest(x, z).side > 0;
    if (towardsCoast(x, z) > 0.9 || (shore && rng() > 0.12) || !firmGround(x, z, 1.3, 8)) continue;
    const kind = PARTS_KINDS[randInt(rng, 0, 2)];
    const scale = randRange(rng, 0.9, 1.2);
    const reach = PARTS_SIZE[kind] * scale;
    if (!standsClear(zones, placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    parts.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, 2) });
  }
  return parts;
}

function layPebbles(rng: Rng, placed: readonly Round[]): PebbleInstance[] {
  const pebbles: PebbleInstance[] = [];
  for (let attempt = 0; attempt < 8000 && pebbles.length < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    // Down by the sea, where the grass gives way.
    if (terrainHeight(x, z) < 0.3 || towardsCoast(x, z) < 0.86 || !lyingRoom(x, z)) continue;
    if (placed.some((big) => Math.hypot(big.x - x, big.z - z) < big.reach + 0.3)) continue;
    pebbles.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.18, 0.4), squash: randRange(rng, 0.55, 0.8) });
  }
  return pebbles;
}

/** Tufts of grass with a flower or two, in loose drifts. */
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

/** Generates all scenery for the city. Same seed, same city. */
export function generateScenery(seed: number = WORLD.seed): CityScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  // The odds and ends first, so they find room among the houses before the trees fill it.
  const parts = leaveParts(rng, zones, placed);
  const trees = growTrees(rng, seed, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const pebbles = layPebbles(rng, placed);
  const tufts = growTufts(rng, seed, placed);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("city");
  // No crown hangs over a clockwork robot or a singing cog.
  const overRobot = (t: TreeInstance) => ROBOTS.some((r) => Math.hypot(r.x - t.x, r.z - t.z) <= TREE_SIZE[t.kind].reach * t.scale + 0.6);
  return {
    trees: trees.filter((t) => music.big(TREE_SIZE[t.kind].reach)(t) && !overRobot(t) && free(t)),
    bushes: bushes.filter(music.big(BUSH_SIZE.reach)),
    parts: parts.filter((c) => music.big(PARTS_SIZE[c.kind])(c)),
    pebbles: pebbles.filter(music.small),
    tufts: tufts.filter(music.small),
  };
}

let sharedScenery: CityScenery | null = null;

/** The scenery of the one and only Cogwheel City. */
export function getScenery(): CityScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
