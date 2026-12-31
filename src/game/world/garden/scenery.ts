/**
 * What grows in Dewdrop Garden: flowers on stems as tall as towers, clumps
 * of giant grass blades, reeds standing in the edge of the pond, boulders
 * that are only pebbles to a gardener, and the small tufts and clover
 * between them. Pure data, generated once from a seed. Every stem leaves its
 * neighbours enough room for Milo to walk between them and for Shimmer to
 * fly between them.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { pathsDistance, polylineDistance } from "../curves";
import { leavesRoomForMusic } from "../music";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import {
  BALLOON,
  BRIDGES,
  CHIMES,
  DEWDROPS,
  FLUFF_NEST,
  GAME_THINGS,
  HOME,
  LANDING_LEAVES,
  LANDMARKS,
  LANDING_POTS,
  MUSIC_BOX,
  NPCS,
  SEEDLINGS,
  STAIR_POTS,
  buildClearZones,
} from "./layout";
import { ISLET, PAD_LINE, PATHS, PATH_HALF_WIDTH, PATCH, POND, STREAM } from "./sites";
import { coastRadius, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** The flowers: a daisy with a flat ring of petals, a cup like a tulip, and a drooping bell. */
export type FlowerKind = "daisy" | "cup" | "bell";
export const FLOWER_KINDS: readonly FlowerKind[] = ["daisy", "cup", "bell"];

/** Number of colours a flower, a clump of grass and a tuft can have. */
export const FLOWER_TINTS = 4;
export const GRASS_TINTS = 3;
export const TUFT_TINTS = 3;

export interface Growing {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface FlowerInstance extends Growing {
  kind: FlowerKind;
  /** How high the middle of the flower's head is above the ground. */
  height: number;
  tint: number;
}

export interface GrassInstance extends Growing {
  /** How high the tallest blade reaches. */
  height: number;
  tint: number;
}

export interface ReedInstance extends Growing {
  height: number;
}

export interface RockInstance extends Growing {
  /** Vertical squash, so no two look alike. */
  squash: number;
  /** Boulders are obstacles; pebbles are just decoration. */
  solid: boolean;
}

export interface TuftInstance extends Growing {
  tint: number;
}

export interface GardenScenery {
  flowers: FlowerInstance[];
  grass: GrassInstance[];
  reeds: ReedInstance[];
  rocks: RockInstance[];
  tufts: TuftInstance[];
  clover: TuftInstance[];
}

/**
 * The size of each flower for a scale of one: how thick its stem is, how far
 * its head reaches, and how far that head goes below and above its middle.
 */
export const FLOWER_SIZE: Record<FlowerKind, { stem: number; reach: number; below: number; above: number }> = {
  daisy: { stem: 0.26, reach: 2.4, below: 0.4, above: 0.6 },
  cup: { stem: 0.28, reach: 1.5, below: 1, above: 1.6 },
  bell: { stem: 0.24, reach: 1.4, below: 1.4, above: 0.7 },
};
/** A clump of grass: how far its foot reaches, and how far its blades arch out at the top, for a scale of one. */
export const GRASS_SIZE = { foot: 0.55, reach: 1.7 } as const;
/** A reed: how thick its stem is, and its brown head, `head` long at the top. */
export const REED_SIZE = { stem: 0.13, head: 1.3, headRadius: 0.24 } as const;

/** The coast bulges out further than the island's plain radius. */
const LAND_EXTENT = WORLD.islandRadius + 14;
/** The least open ground between any two stems: room for Shimmer's body, her wings brushing nothing. */
const ROOM = 4;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const pathDistance = (x: number, z: number) => pathsDistance(PATHS, x, z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding: number): boolean {
  for (const zone of zones) if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  return false;
}

/** 0 in the middle of the island, 1 where the land ends. */
function towardsCoast(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

function randomPoint(rng: Rng): Spot {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

/** True where something hard may stand: outside every clear zone, off the paths, with room all round it. */
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number, room: number): boolean {
  if (pathDistance(x, z) - reach < PATH_HALF_WIDTH + 0.8) return false;
  if (inZones(zones, x, z, reach)) return false;
  for (const other of placed) if (Math.hypot(other.x - x, other.z - z) - other.reach - reach < room) return false;
  return true;
}

/** Where the taller flowers grow: thickest in the east, round Barnaby's table, and in loose drifts elsewhere. */
function flowerCover(x: number, z: number, seed: number): number {
  const drift = fbm2D(x * 0.05 + 3, z * 0.05 - 8, seed + 5, 2);
  const byBarnaby = Math.max(0, 1 - Math.hypot(x - 34, z - 2) / 26);
  return Math.min(1, Math.max(0, (drift - 0.35) / 0.25) * 0.8 + byBarnaby + 0.12);
}

const FLOWER_COUNT = 64;
/** Every third flower is a young one, its head no higher than a child looks: colour beside Milo, and not only over him. */
const YOUNG = { every: 3, size: 0.42, height: { from: 1.7, to: 3 } } as const;

function growFlowers(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): FlowerInstance[] {
  const flowers: FlowerInstance[] = [];
  for (let attempt = 0; attempt < 30000 && flowers.length < FLOWER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.8 || rng() > flowerCover(x, z, seed)) continue;
    if (terrainHeight(x, z) < 1.2 || terrainSlopeDegrees(x, z) > 14) continue;
    const kind = FLOWER_KINDS[randInt(rng, 0, 2)];
    const scale = randRange(rng, 0.85, 1.25);
    const size = FLOWER_SIZE[kind];
    // The whole head is kept out of the clear zones, so nothing is hidden from above either.
    if (inZones(zones, x, z, size.reach * scale * 0.6)) continue;
    if (!standsClear(zones, placed, x, z, size.stem * scale, ROOM)) continue;
    // Two heads never grow into each other.
    if (flowers.some((f) => apart(f, { x, z }) < (FLOWER_SIZE[f.kind].reach * f.scale + size.reach * scale) * 0.9)) continue;
    placed.push({ x, z, reach: size.stem * scale });
    // A young one keeps the room of a grown one round it, so nothing else moves for its sake.
    const young = flowers.length % YOUNG.every === 0;
    const yaw = rng() * Math.PI * 2;
    const tall = rng();
    const height = young ? YOUNG.height.from + (YOUNG.height.to - YOUNG.height.from) * tall : 6.8 + (10.5 - 6.8) * tall;
    flowers.push({ x, y: terrainHeight(x, z), z, yaw, scale: young ? scale * YOUNG.size : scale, kind, height, tint: randInt(rng, 0, FLOWER_TINTS - 1) });
  }
  return flowers;
}

const GRASS_COUNT = 105;

function growGrass(rng: Rng, zones: readonly ClearZone[], placed: Round[]): GrassInstance[] {
  const grass: GrassInstance[] = [];
  for (let attempt = 0; attempt < 30000 && grass.length < GRASS_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.86 || terrainHeight(x, z) < 1 || terrainSlopeDegrees(x, z) > 18) continue;
    const scale = randRange(rng, 0.8, 1.25);
    if (!standsClear(zones, placed, x, z, GRASS_SIZE.foot * scale, ROOM - 0.6)) continue;
    placed.push({ x, z, reach: GRASS_SIZE.foot * scale });
    grass.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, height: randRange(rng, 3.6, 6.4), tint: randInt(rng, 0, GRASS_TINTS - 1) });
  }
  return grass;
}

const REED_COUNT = 54;

/** Reeds in twos and threes round the edge of the pond, away from the pads, the stream and the south shore's landing. */
function growReeds(rng: Rng, zones: readonly ClearZone[], placed: Round[]): ReedInstance[] {
  const reeds: ReedInstance[] = [];
  // The clear zone of the pond itself does not count here: reeds are what grows in it.
  const others = zones.filter((zone) => !(zone.x === POND.x && zone.z === POND.z));
  for (let attempt = 0; attempt < 12000 && reeds.length < REED_COUNT; attempt++) {
    const angle = rng() * Math.PI * 2;
    const out = randRange(rng, POND.radius - 1.6, POND.radius + 1.4);
    for (let i = randInt(rng, 2, 3); i > 0 && reeds.length < REED_COUNT; i--) {
      const x = POND.x + Math.cos(angle) * out + randRange(rng, -1.2, 1.2);
      const z = POND.z + Math.sin(angle) * out + randRange(rng, -1.2, 1.2);
      if (terrainHeight(x, z) > 0.4) continue;
      if (polylineDistance(PAD_LINE.points, x, z) < 6 || polylineDistance(STREAM.points, x, z) < 6 || apart(ISLET, { x, z }) < ISLET.outer) continue;
      if (inZones(others, x, z, 0.4) || pathDistance(x, z) < 4) continue;
      if (placed.some((p) => apart(p, { x, z }) < 0.7)) continue;
      placed.push({ x, z, reach: REED_SIZE.stem });
      reeds.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.9, 1.2), height: randRange(rng, 4.6, 7) });
    }
  }
  return reeds;
}

const BOULDER_COUNT = 24;
const PEBBLE_COUNT = 80;

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 12000 && boulders < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.92 || terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 18) continue;
    const scale = randRange(rng, 0.6, 1.3);
    if (!standsClear(zones, placed, x, z, scale, 2.6)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.55, 0.85), solid: true });
    boulders++;
  }
  for (let attempt = 0, pebbles = 0; attempt < 8000 && pebbles < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (terrainHeight(x, z) < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.18, 0.4), squash: randRange(rng, 0.5, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** The hand-placed things, each with how far it reaches: nothing small pokes up through one. */
const THINGS: readonly Round[] = [
  ...LANDMARKS.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  ...LANDING_LEAVES.map((l) => ({ x: l.x, z: l.z, reach: l.radius })),
  ...[...STAIR_POTS, ...LANDING_POTS].map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...Object.values(GAME_THINGS).map((g) => ({ x: g.x, z: g.z, reach: g.radius + 3 })),
  ...DEWDROPS.map((d) => ({ x: d.x, z: d.z, reach: d.capRadius + 0.8 })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...[...NPCS, ...SEEDLINGS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: FLUFF_NEST.x, z: FLUFF_NEST.z, reach: FLUFF_NEST.radius + 0.4 },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  ...BRIDGES.flatMap((b) =>
    Array.from({ length: Math.ceil(b.length) + 1 }, (_, k) => {
      const s = -b.length / 2 + (b.length * k) / Math.ceil(b.length);
      return { x: b.x + b.dirX * s, z: b.z + b.dirZ * s, reach: b.width / 2 + 0.3 };
    }),
  ),
];

/** True where something small may lie: off the paths and the vegetable patch, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  const { west, east, north, south } = PATCH.ground;
  if (x > west - 0.6 && x < east + 0.6 && z > north - 0.6 && z < south + 0.6) return false;
  if (pathDistance(x, z) < PATH_HALF_WIDTH + 0.4) return false;
  for (const thing of THINGS) if (Math.hypot(thing.x - x, thing.z - z) < thing.reach + 0.5) return false;
  return true;
}

/** Little plants in loose drifts of a few at a time. */
function growSmall(rng: Rng, seed: number, placed: readonly Round[], count: number, offset: number, gap: number): TuftInstance[] {
  const small: TuftInstance[] = [];
  for (let attempt = 0; attempt < 14000 && small.length < count; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 + offset, centre.z * 0.06 - offset, seed + 11, 2) < 0.42) continue;
    const tint = randInt(rng, 0, TUFT_TINTS - 1);
    for (let i = randInt(rng, 2, 4); i > 0 && small.length < count; i--) {
      const x = centre.x + randRange(rng, -1.9, 1.9);
      const z = centre.z + randRange(rng, -1.9, 1.9);
      if (terrainHeight(x, z) < 1 || terrainSlopeDegrees(x, z) > 25 || !lyingRoom(x, z)) continue;
      if (placed.some((big) => apart(big, { x, z }) < big.reach + 0.3)) continue;
      if (small.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) continue;
      small.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return small;
}

/** Generates all that grows. Same seed, same garden. */
export function generateScenery(seed: number = WORLD.seed): GardenScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  const reeds = growReeds(rng, zones, placed);
  const flowers = growFlowers(rng, seed, zones, placed);
  const grass = growGrass(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growSmall(rng, seed, placed, 230, 5, 0.8);
  const clover = growSmall(rng, seed, placed, 110, 17, 0.7);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  return { flowers, grass, reeds, rocks, tufts: tufts.filter(music.small), clover: clover.filter(music.small) };
}

let sharedScenery: GardenScenery | null = null;

/** The scenery of the one and only Dewdrop Garden. */
export function getScenery(): GardenScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
