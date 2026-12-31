/**
 * What grows at Skylark Airfield: pines in a wood on the rise in the east,
 * round oaks and slim birches in groves of a few trees with open meadow
 * between them, bushes, boulders along the shore, and the small tufts and
 * meadow flowers. Pure data, generated once from a seed. Seen from a plane a
 * grove is something to steer by, and a sprinkle of single trees is not.
 */
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { standsFree } from "../standsFree";
import { nearestOnTrack, poseAt } from "../track";
import type { ClearZone } from "../types";
import { growWelcome } from "../welcome";
import { WORLD } from "./config";
import { COURSES } from "./courses";
import { BALLOON, BIG_FAN, BRIDGES, CHIMES, CUSHIONS, GLIDER_NESTS, HAT_BOXES, HOME, MUSIC_BOX, NPCS, STANDING, STARS, buildClearZones } from "./layout";
import { APRON, CARGO_SITE, HANGAR, HANGARS, HEART_BED, NEST_TREE_SITE, PATCHWORK, PATCHWORKS, PATH_HALF, RUNWAY, SPIRAL, SPAWN, STAR_BED, TERMINAL_SITE } from "./sites";
import { coastRadius, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** The trees: a tall dark pine, a round oak and a slim light birch. */
export type TreeKind = "pine" | "oak" | "birch";
export const TREE_KINDS: readonly TreeKind[] = ["pine", "oak", "birch"];

/** Number of colours a tree, a tuft and a flower can have. */
export const TREE_TINTS = 3;
export const TUFT_TINTS = 3;
export const FLOWER_TINTS = 4;

export interface Growing {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface TreeInstance extends Growing {
  kind: TreeKind;
  tint: number;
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

export interface AirfieldScenery {
  trees: TreeInstance[];
  bushes: Growing[];
  rocks: RockInstance[];
  tufts: TuftInstance[];
  flowers: TuftInstance[];
}

/** The size of each tree for a scale of one: how thick its trunk is, how far its crown reaches, and how tall it stands. */
export const TREE_SIZE: Record<TreeKind, { trunk: number; reach: number; height: number }> = {
  pine: { trunk: 0.3, reach: 1.6, height: 7.4 },
  oak: { trunk: 0.36, reach: 2.1, height: 5.2 },
  birch: { trunk: 0.2, reach: 1.25, height: 6 },
};
/** How far a bush reaches, and how high it is, for a scale of one. */
export const BUSH_SIZE = { reach: 0.85, height: 1 } as const;
/** How far the branches of the tallest pine hang out over the ground. */
export const NEST_TREE_REACH = 3.2;

/** A place where trees stand together: which kinds, and how many at the most. */
export interface GroveSpec {
  x: number;
  z: number;
  radius: number;
  kinds: readonly TreeKind[];
  count: number;
}

/** The pine wood in the east, and the groves about the meadow, each where nobody lands, looks up or flies low. */
export const GROVES: readonly GroveSpec[] = [
  { x: NEST_TREE_SITE.x, z: NEST_TREE_SITE.z, radius: 17, kinds: ["pine"], count: 26 },
  // Behind Milo's cabin, and across the path from it.
  { x: -14, z: 81, radius: 9, kinds: ["oak", "birch"], count: 7 },
  { x: 15, z: 82, radius: 8, kinds: ["oak", "birch"], count: 6 },
  // Between the cargo plane and the sea.
  { x: 56, z: 74, radius: 9, kinds: ["oak", "birch"], count: 6 },
  // On the windmill's hill, behind and beside it.
  { x: -76, z: 44, radius: 10, kinds: ["oak"], count: 6 },
  { x: -52, z: 60, radius: 8, kinds: ["oak", "birch"], count: 6 },
  // Out in the west by the hedge that goes round, and beyond the fields.
  { x: -86, z: 22, radius: 9, kinds: ["birch", "oak"], count: 5 },
  { x: -88, z: -32, radius: 9, kinds: ["birch", "oak"], count: 6 },
  // Between the heart of flowers and the lagoon, and beyond the tents.
  { x: 60, z: -38, radius: 6, kinds: ["birch"], count: 4 },
  { x: 88, z: -36, radius: 10, kinds: ["birch", "oak"], count: 6 },
];

/** The coast bulges out further than the island's plain radius. */
const LAND_EXTENT = WORLD.islandRadius + 20;
/** The least open ground between any two hard things. */
const ROOM = 1.9;
/** A crown this close to the line of a course, seen from above, has to be this far under it. */
const COURSE_SIDE = 7.5;
const COURSE_UNDER = 2.8;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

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
function standsClear(zones: readonly ClearZone[], placed: readonly Round[], x: number, z: number, reach: number): boolean {
  if (pathDistance(x, z) - reach < PATH_HALF + 0.8) return false;
  if (inZones(zones, x, z, reach)) return false;
  for (const other of placed) if (Math.hypot(other.x - x, other.z - z) - other.reach - reach < ROOM) return false;
  return true;
}

/** True where a crown of this reach, as high as this on the map, is in the way of nobody who flies a course. */
function clearOfCourses(x: number, z: number, reach: number, top: number): boolean {
  for (const course of COURSES) {
    const near = nearestOnTrack(course, x, z);
    if (near && near.distance - reach < COURSE_SIDE && poseAt(course, near.along).y - top < COURSE_UNDER) return false;
  }
  return true;
}

function growTrees(rng: Rng, zones: readonly ClearZone[], placed: Round[]): TreeInstance[] {
  const trees: TreeInstance[] = [];
  for (const grove of GROVES) {
    for (let attempt = 0, grown = 0; attempt < 1500 && grown < grove.count; attempt++) {
      const out = Math.sqrt(rng()) * grove.radius;
      const angle = rng() * Math.PI * 2;
      const x = grove.x + Math.cos(angle) * out;
      const z = grove.z + Math.sin(angle) * out;
      const kind = grove.kinds[randInt(rng, 0, grove.kinds.length - 1)];
      const scale = randRange(rng, 0.85, 1.25);
      const size = TREE_SIZE[kind];
      const y = terrainHeight(x, z);
      if (y < 1 || towardsCoast(x, z) > 0.93 || terrainSlopeDegrees(x, z) > 18) continue;
      if (!standsClear(zones, placed, x, z, size.trunk * scale)) continue;
      if (!clearOfCourses(x, z, size.reach * scale, y + size.height * scale)) continue;
      // Two crowns may brush, but never grow into each other.
      if (trees.some((t) => apart(t, { x, z }) < (TREE_SIZE[t.kind].reach * t.scale + size.reach * scale) * 0.9)) continue;
      // No star hangs in a crown.
      if (STARS.some((s) => apart(s, { x, z }) < size.reach * scale + 1.2)) continue;
      placed.push({ x, z, reach: size.trunk * scale });
      trees.push({ x, y, z, yaw: rng() * Math.PI * 2, scale, kind, tint: randInt(rng, 0, TREE_TINTS - 1) });
      grown++;
    }
  }
  return trees;
}

const BUSH_COUNT = 34;

/** Bushes stand at the edges of the groves, and a few out along the shore. */
function growBushes(rng: Rng, zones: readonly ClearZone[], placed: Round[]): Growing[] {
  const bushes: Growing[] = [];
  for (let attempt = 0; attempt < 20000 && bushes.length < BUSH_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.94 || terrainHeight(x, z) < 0.9 || terrainSlopeDegrees(x, z) > 18) continue;
    const beside = GROVES.some((g) => Math.abs(Math.hypot(g.x - x, g.z - z) - g.radius) < 4);
    if (!beside && (towardsCoast(x, z) < 0.78 || rng() > 0.25)) continue;
    const scale = randRange(rng, 0.75, 1.2);
    if (!standsClear(zones, placed, x, z, BUSH_SIZE.reach * scale)) continue;
    placed.push({ x, z, reach: BUSH_SIZE.reach * scale });
    bushes.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale });
  }
  return bushes;
}

const BOULDER_COUNT = 16;
const PEBBLE_COUNT = 60;

/** Boulders lie out by the shore, where nobody lands. */
function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): RockInstance[] {
  const rocks: RockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 16000 && boulders < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    const out = towardsCoast(x, z);
    if (out < 0.8 || out > 0.96 || terrainHeight(x, z) < 0.6 || terrainSlopeDegrees(x, z) > 20) continue;
    const scale = randRange(rng, 0.55, 1.1);
    if (!standsClear(zones, placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.55, 0.85), solid: true });
    boulders++;
  }
  for (let attempt = 0, pebbles = 0; attempt < 8000 && pebbles < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) < 0.75 || terrainHeight(x, z) < 0.2 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.14, 0.3), squash: randRange(rng, 0.5, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** The hand-placed things, each with how far it reaches: nothing small pokes up through one. */
const THINGS: readonly Round[] = [
  ...STANDING.map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  ...HAT_BOXES.map((b) => ({ x: b.x, z: b.z, reach: b.radius })),
  ...CUSHIONS.map((c) => ({ x: c.x, z: c.z, reach: c.capRadius + 0.4 })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...GLIDER_NESTS.map((n) => ({ x: n.x, z: n.z, reach: 0.6 })),
  ...NPCS.map((n) => ({ x: n.x, z: n.z, reach: 0.9 })),
  ...BRIDGES.map((b) => ({ x: b.x, z: b.z, reach: b.length / 2 + 0.4 })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  { x: BIG_FAN.x, z: BIG_FAN.z, reach: BIG_FAN.radius + 0.3 },
  { x: TERMINAL_SITE.x, z: TERMINAL_SITE.z, reach: TERMINAL_SITE.radius + 0.4 },
  { x: CARGO_SITE.x, z: CARGO_SITE.z, reach: CARGO_SITE.radius },
  { x: HEART_BED.x, z: HEART_BED.z, reach: HEART_BED.radius },
  { x: STAR_BED.x, z: STAR_BED.z, reach: STAR_BED.radius },
  { x: SPIRAL.x, z: SPIRAL.z, reach: SPIRAL.radius },
];

/** The level rectangles that are kept bare: the runway, the apron, the hangars' floors and the fields. */
const BARE: readonly { x: number; z: number; halfLength: number; halfWidth: number }[] = [
  RUNWAY,
  APRON,
  ...HANGARS.map((h) => ({ x: h.x, z: h.z, halfLength: HANGAR.halfLength + 1, halfWidth: HANGAR.radius })),
  ...PATCHWORKS.map((p) => ({ x: p.x, z: p.z, halfLength: PATCHWORK.half, halfWidth: PATCHWORK.half })),
];

/** True where something small may lie: off the paths and the bare ground, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  if (pathDistance(x, z) < PATH_HALF + 0.35) return false;
  for (const bare of BARE) if (Math.abs(x - bare.x) < bare.halfLength + 1 && Math.abs(z - bare.z) < bare.halfWidth + 1) return false;
  for (const thing of THINGS) if (Math.hypot(thing.x - x, thing.z - z) < thing.reach + 0.4) return false;
  return true;
}

/** Little plants in loose drifts of a few at a time. */
function growSmall(rng: Rng, seed: number, placed: readonly Round[], count: number, offset: number, gap: number, tints: number): TuftInstance[] {
  const small: TuftInstance[] = [];
  for (let attempt = 0; attempt < 16000 && small.length < count; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 + offset, centre.z * 0.06 - offset, seed + 11, 2) < 0.44) continue;
    const tint = randInt(rng, 0, tints - 1);
    for (let i = randInt(rng, 2, 5); i > 0 && small.length < count; i--) {
      const x = centre.x + randRange(rng, -1.9, 1.9);
      const z = centre.z + randRange(rng, -1.9, 1.9);
      if (terrainHeight(x, z) < 0.9 || terrainSlopeDegrees(x, z) > 26 || !lyingRoom(x, z)) continue;
      if (placed.some((big) => apart(big, { x, z }) < big.reach + 0.3)) continue;
      if (small.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) continue;
      small.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return small;
}

/** Generates all that grows. Same seed, same meadow. */
export function generateScenery(seed: number = WORLD.seed): AirfieldScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const placed: Round[] = [];
  const trees = growTrees(rng, zones, placed);
  const bushes = growBushes(rng, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growSmall(rng, seed, placed, 260, 5, 0.8, TUFT_TINTS);
  const flowers = growSmall(rng, seed, placed, 170, 17, 0.55, FLOWER_TINTS);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const welcome = growWelcome(SPAWN, seed, FLOWER_TINTS, terrainHeight, (x, z) => lyingRoom(x, z) && placed.every((big) => apart(big, { x, z }) > big.reach + 0.3));
  return { trees: trees.filter(standsFree("airfield")), bushes, rocks, tufts: tufts.filter(music.small), flowers: [...welcome, ...flowers].filter(music.small) };
}

let sharedScenery: AirfieldScenery | null = null;

/** The scenery of the one and only Skylark Airfield. */
export function getScenery(): AirfieldScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
