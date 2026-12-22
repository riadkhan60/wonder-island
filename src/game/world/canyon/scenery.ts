/**
 * Procedural scenery of Turbo Canyon: where every cactus, boulder, pebble
 * and tuft of dry grass goes, the palms round the oasis and the crags along
 * the top of the canyon's walls. Pure data, generated once from a seed. It
 * is a desert: there is far less of everything than in a forest, and wide
 * open sand between, for a kart to weave through.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import type { ClearZone } from "../types";
import { roadDistance } from "./circuit";
import { WORLD } from "./config";
import {
  BALLOON,
  BAY_POSTS,
  BAY_SIGNS,
  CHIMES,
  FLAGS,
  GANTRY_POSTS,
  GARAGE_HOUSE,
  GEMS,
  GIANT_CACTUS,
  HAY_WALL,
  HOME,
  HOUSES,
  KITS,
  KIT_DEN,
  MAILBOXES,
  MESAS,
  MUSIC_BOX,
  NPCS,
  POST,
  ROCK_ARCH,
  STARS,
  STEPS,
  TYRE_BOUNCERS,
  TYRE_WALLS,
  buildClearZones,
} from "./layout";
import { CANYON_BANKS, CIRCUIT, OASIS, PAVED } from "./sites";
import { coastRadius, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A tall cactus with arms, a round one no higher than Milo, and a clump of flat green pads. */
export type CactusKind = "saguaro" | "barrel" | "prickly";

/** Number of greens a cactus can have, and of colours of dry grass. */
export const CACTUS_TINTS = 3;
export const TUFT_TINTS = 3;

export interface CactusInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: CactusKind;
  tint: number;
  /** How many arms a tall cactus has: none, one, two or three. */
  arms: number;
  /** True for a cactus with a flower on top. */
  flower: boolean;
}

export interface DesertRockInstance {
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

export interface TuftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface PalmInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A tall rock standing on the crest of one of the canyon's banks. */
export interface CragInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  squash: number;
  bank: (typeof CANYON_BANKS)[number]["id"];
}

/** How thick each kind of cactus is at the ground, how far its arms or pads reach and how tall it grows, for a scale of one. */
export const CACTUS_SIZE: Record<CactusKind, { trunk: number; reach: number; height: number }> = {
  saguaro: { trunk: 0.38, reach: 1.15, height: 4.2 },
  barrel: { trunk: 0.55, reach: 0.6, height: 0.9 },
  prickly: { trunk: 0.8, reach: 1, height: 1.4 },
};

/** A palm of the oasis: how thick its trunk is, how far its leaves reach and how tall it is, for a scale of one. */
export const PALM_SIZE = { trunk: 0.3, reach: 2.3, height: 5.2 } as const;

/** A crag: how far it reaches from its middle and how tall it stands, for a scale of one. */
export const CRAG_SIZE = { reach: 1, height: 2.2 } as const;

export interface CanyonScenery {
  cacti: CactusInstance[];
  rocks: DesertRockInstance[];
  tufts: TuftInstance[];
  palms: PalmInstance[];
  crags: CragInstance[];
}

/** The coast bulges out further than the island's plain radius, most of all in the south. */
const LAND_EXTENT = WORLD.islandRadius + 14;
/** The road and the strip either side of it that is kept clear. */
const CLEAR = CIRCUIT.halfWidth + CIRCUIT.verge;
/** The least open sand between any two cacti, boulders or palms: room for a kart to pass. */
const ROOM = 2.6;

type Spot = { x: number; z: number };
type Round = Spot & { reach: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** How far a spot is from the nearest paved site: 0 inside one. */
function pavedDistance(x: number, z: number): number {
  let best = Infinity;
  for (const r of PAVED) best = Math.min(best, Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south)));
  return best;
}

/** True where there is open sand all round something of a given reach. */
function hasRoom(placed: readonly Round[], x: number, z: number, reach: number): boolean {
  for (const other of placed) {
    if (Math.hypot(other.x - x, other.z - z) - other.reach - reach < ROOM) return false;
  }
  return true;
}

/** The hand-placed things, each with how far it reaches: nothing small is swallowed by one. */
const THINGS: readonly Round[] = [
  ...[POST, GARAGE_HOUSE, GIANT_CACTUS, ...HOUSES, ...MAILBOXES, ...GANTRY_POSTS, ...ROCK_ARCH.feet, ...MESAS, ...HAY_WALL, ...BAY_SIGNS, ...BAY_POSTS, ...TYRE_WALLS].map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
  { x: HOME.x, z: HOME.z, reach: HOME.radius },
  { x: KIT_DEN.x, z: KIT_DEN.z, reach: KIT_DEN.radius },
  { x: BALLOON.x, z: BALLOON.z, reach: BALLOON.radius },
  { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: 1.2 },
  ...STEPS.map((s) => ({ x: s.x, z: s.z, reach: s.radius })),
  ...CHIMES.map((c) => ({ x: c.x, z: c.z, reach: c.radius })),
  ...TYRE_BOUNCERS.map((t) => ({ x: t.x, z: t.z, reach: t.capRadius })),
  ...[...KITS, ...FLAGS, ...NPCS].map((p) => ({ x: p.x, z: p.z, reach: 0.9 })),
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

/** Where round the pool each palm stands, in degrees, leaving gaps for the gem, the kit and the flag. */
const PALM_ANGLES = [10, 95, 155, 200, 250, 300, 340];
/** How far from the middle of the pool the palms stand: on its dry shore. */
const PALM_RING = OASIS.radius + 2.5;

/** Seven palms in a ring round the pool of the oasis. */
function plantPalms(rng: Rng): PalmInstance[] {
  return PALM_ANGLES.map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const x = OASIS.x + Math.cos(angle) * PALM_RING;
    const z = OASIS.z + Math.sin(angle) * PALM_RING;
    return { x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.95, 1.15) };
  });
}

/** About how far apart the crags stand along a bank, and how far in from each end of it the first one is. */
const CRAG_GAP = 3;
const CRAG_INSET = 1.5;

/**
 * Crags along the crest of each of the canyon's banks: side by side, they
 * turn the banks into walls. A gap is left in each line where a star or a
 * gem waits on top, and the arch has room for its feet.
 */
function raiseCrags(rng: Rng): CragInstance[] {
  const finds = [...STARS, ...GEMS];
  const crags: CragInstance[] = [];
  for (const bank of CANYON_BANKS) {
    const [a, b] = bank.ridge;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.floor((length - CRAG_INSET * 2) / CRAG_GAP) + 1;
    for (let i = 0; i < count; i++) {
      const t = (CRAG_INSET + ((length - CRAG_INSET * 2) * i) / (count - 1)) / length;
      const x = a.x + (b.x - a.x) * t + randRange(rng, -0.4, 0.4);
      const z = a.z + (b.z - a.z) * t + randRange(rng, -0.25, 0.25);
      const scale = randRange(rng, 1.5, 2.4);
      const squash = randRange(rng, 0.85, 1.2);
      const yaw = rng() * Math.PI * 2;
      const reach = CRAG_SIZE.reach * scale;
      if (finds.some((find) => apart(find, { x, z }) - reach < 1.8)) continue;
      if (ROCK_ARCH.feet.some((foot) => apart(foot, { x, z }) - reach - foot.radius < 0.6)) continue;
      crags.push({ x, y: terrainHeight(x, z), z, yaw, scale, squash, bank: bank.id });
    }
  }
  return crags;
}

/**
 * How likely a cactus is to grow at a point: in loose patches, with bare sand
 * between them, and thinner round the village, where a child first looks out
 * over the circuit.
 */
function cactusCover(x: number, z: number, seed: number): number {
  const patch = fbm2D(x * 0.045 + 31, z * 0.045 - 12, seed + 3, 2);
  const village = smoothstep(46, 58, z) * smoothstep(40, 22, Math.abs(x));
  return smoothstep(0.3, 0.6, patch) * 0.85 + 0.12 - village * 0.6;
}

const CACTUS_COUNT = 150;

function kindOf(rng: Rng): CactusKind {
  const roll = rng();
  return roll < 0.42 ? "saguaro" : roll < 0.72 ? "barrel" : "prickly";
}

function growCacti(rng: Rng, seed: number, zones: readonly ClearZone[], placed: Round[]): CactusInstance[] {
  const cacti: CactusInstance[] = [];
  for (let attempt = 0; attempt < 30000 && cacti.length < CACTUS_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.8 || rng() > cactusCover(x, z, seed)) continue;
    const y = terrainHeight(x, z);
    if (y < 1.25 || terrainSlopeDegrees(x, z) > 12) continue;
    if (inZones(zones, x, z) || pathDistance(x, z) < 3) continue;
    const kind = kindOf(rng);
    const scale = kind === "saguaro" ? randRange(rng, 0.8, 1.3) : randRange(rng, 0.8, 1.25);
    const reach = CACTUS_SIZE[kind].trunk * scale;
    if (!hasRoom(placed, x, z, reach)) continue;
    placed.push({ x, z, reach });
    cacti.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale,
      kind,
      tint: randInt(rng, 0, CACTUS_TINTS - 1),
      arms: kind === "saguaro" ? randInt(rng, 0, 3) : 0,
      flower: rng() < 0.3,
    });
  }
  return cacti;
}

const BOULDER_COUNT = 44;
const PEBBLE_COUNT = 120;

function settleRocks(rng: Rng, zones: readonly ClearZone[], placed: Round[]): DesertRockInstance[] {
  const rocks: DesertRockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 12000 && boulders < BOULDER_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsCoast(x, z) > 0.95) continue;
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 18) continue;
    const scale = randRange(rng, 0.7, 1.35);
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < scale + 1.6) continue;
    if (!hasRoom(placed, x, z, scale)) continue;
    placed.push({ x, z, reach: scale });
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.9), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 8000 && pebbles < PEBBLE_COUNT; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.3 || !lyingRoom(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.42), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

/** True where a pebble or a tuft may lie: off the road and its verges, off every game's ground and trail, and not under anything. */
function lyingRoom(x: number, z: number): boolean {
  if (roadDistance(x, z, CLEAR + 2) < CLEAR + 0.3) return false;
  return pavedDistance(x, z) > 0.6 && pathDistance(x, z) > 1.3 && clearOfThings(x, z);
}

const TUFT_COUNT = 240;

/** Tufts of dry grass, in loose drifts where the wind has left them. */
function growTufts(rng: Rng, seed: number, placed: readonly Round[]): TuftInstance[] {
  const tufts: TuftInstance[] = [];
  for (let attempt = 0; attempt < 14000 && tufts.length < TUFT_COUNT; attempt++) {
    const centre = randomPoint(rng);
    if (fbm2D(centre.x * 0.06 - 5, centre.z * 0.06 + 14, seed + 11, 2) < 0.42) continue;
    const tint = randInt(rng, 0, TUFT_TINTS - 1);
    for (let i = randInt(rng, 2, 4); i > 0; i--) {
      const x = centre.x + randRange(rng, -1.8, 1.8);
      const z = centre.z + randRange(rng, -1.8, 1.8);
      const y = terrainHeight(x, z);
      if (y < 1 || terrainSlopeDegrees(x, z) > 25 || !lyingRoom(x, z)) continue;
      if (placed.some((big) => apart(big, { x, z }) < big.reach + 0.3)) continue;
      if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 0.8)) continue;
      tufts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint });
    }
  }
  return tufts;
}

/** Generates all scenery for the canyon. Same seed, same desert. */
export function generateScenery(seed: number = WORLD.seed): CanyonScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const palms = plantPalms(rng);
  const crags = raiseCrags(rng);
  const placed: Round[] = [
    ...palms.map((p) => ({ x: p.x, z: p.z, reach: PALM_SIZE.trunk * p.scale })),
    ...crags.map((c) => ({ x: c.x, z: c.z, reach: CRAG_SIZE.reach * c.scale })),
  ];
  const cacti = growCacti(rng, seed, zones, placed);
  const rocks = settleRocks(rng, zones, placed);
  const tufts = growTufts(rng, seed, placed);
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  return {
    cacti: cacti.filter((c) => music.big(CACTUS_SIZE[c.kind].reach)(c)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    tufts: tufts.filter(music.small),
    palms,
    crags,
  };
}

let sharedScenery: CanyonScenery | null = null;

/** The scenery of the one and only Turbo Canyon. */
export function getScenery(): CanyonScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
