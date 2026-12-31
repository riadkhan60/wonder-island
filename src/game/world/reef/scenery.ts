/**
 * Procedural scenery of Sparkle Reef: where every coral, stalk of kelp,
 * rock, pebble, shell, starfish and tuft of sea grass goes, and the jellyfish
 * that drift high above them. Pure data, generated once from a seed. Every
 * big coral stands in a little garden of small ones, and more small ones grow
 * in between; none of those is higher than Milo's ears, so from nearly everywhere Milo sees the next place to go.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, randRange, type Rng } from "@/game/core/rng";
import { coversMat } from "../matView";
import { openGround } from "../openGround";
import type { ClearZone } from "../types";
import { SWIM, WORLD } from "./config";
import {
  ANCHOR,
  ARCH,
  ARCH_PILLARS,
  BALLOON,
  BRAIN_CORALS,
  buildClearZones,
  CHEST,
  CHIMES,
  CLAMS,
  DEN,
  FINISH_FLAG,
  GANGPLANK,
  GIANT_ANEMONES,
  HELMET,
  HOME,
  MAST,
  MUSIC_BOX,
  NPCS,
  NURSERY,
  SEAHORSES,
  SHIP,
  SIGNPOST,
  STARS,
  STEPS,
  TABLE_CORALS,
  VENTS,
  BRIDGES,
} from "./layout";
import { KELP_FOREST, PATHS, RIDGE, STATIONS } from "./sites";
import { coastRadius, pathDistance, ridgeDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Staghorn coral with many branches, a flat sea fan, a cluster of tube sponges, or a low round dome. */
export type CoralKind = "branch" | "fan" | "tube" | "dome";

export const CORAL_KINDS: readonly CoralKind[] = ["branch", "fan", "tube", "dome"];

/**
 * How thick each kind of coral is at the sand, how far it spreads from its
 * foot, and how high the tallest of its kind stands, at scale 1. The models
 * are built to fit.
 */
export const CORAL_SIZE: Record<CoralKind, { base: number; reach: number; height: number }> = {
  branch: { base: 0.5, reach: 1.1, height: 2.3 },
  fan: { base: 0.3, reach: 1.15, height: 2.5 },
  tube: { base: 0.6, reach: 0.8, height: 2.1 },
  dome: { base: 0.9, reach: 0.95, height: 1 },
};

/** How thick a stalk of kelp is at the sand, how far its blades reach, and how tall it grows, at scale 1. */
export const KELP_SIZE = { base: 0.16, reach: 0.75, height: 7.4 } as const;

/** Number of colours a coral can wear. */
export const CORAL_TINTS = 5;
/** Number of colours a shell or a starfish can wear. */
export const SHELL_TINTS = 4;
/** Number of colours a jellyfish can wear. */
export const JELLY_TINTS = 3;

export interface CoralInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: CoralKind;
  tint: number;
}

export interface KelpInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface ReefRockInstance {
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

/** Something small lying on the sand: a seashell or a starfish. */
export interface ShellInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: "shell" | "starfish";
  tint: number;
}

/** A tuft of sea grass, no higher than Milo's knee. */
export interface SeaGrassInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A jellyfish drifting high in the water. It is far too gentle to sting, and too high to bump into by accident. */
export interface JellyInstance {
  x: number;
  /** How high it floats, in world units: not above the ground, but as a height of its own. */
  y: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

export interface ReefScenery {
  corals: CoralInstance[];
  /** The small corals of the little gardens, round the big ones and by themselves. */
  sisters: CoralInstance[];
  /** The middles of all the gardens, each with the colour its sand takes after. */
  gardens: { x: number; z: number; tint: number }[];
  kelp: KelpInstance[];
  rocks: ReefRockInstance[];
  shells: ShellInstance[];
  grass: SeaGrassInstance[];
  jellies: JellyInstance[];
}

const CORAL_SPACING = 3.6;
const KELP_SPACING = 1.9;
const PATH_MARGIN = 2.5;
/** Corals stand a little further back from the trails than rocks do: they spread, and the camera follows Milo along the trail. */
const CORAL_PATH_MARGIN = 3.2;
/** The edge bulges out further than the average radius in places. */
const LAND_EXTENT = WORLD.islandRadius + 9;
/** Nothing tall stands at the edge, where the sand slopes down into the deep. */
const SHORE = 0.9;

type Spot = { x: number; z: number };

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** The middles of the four play mats. */
const PLAY_MATS = NPCS.flatMap((friend) => (friend.stage ? [friend.stage] : []));

/** The clearings that stay bare: the four play mats and the singing shells. */
const BARE_CLEARINGS = [STATIONS.otis, STATIONS.opal, STATIONS.della, STATIONS.polly, STATIONS.chimes];

/** True on the flat sand where a mini-game is played or the singing shells lie. */
function inBareClearing(x: number, z: number): boolean {
  for (const station of BARE_CLEARINGS) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

/** Everything hand-placed that takes up a round patch of sand. */
const ROUND_THINGS = [...BRAIN_CORALS, ...ARCH_PILLARS, ...GIANT_ANEMONES, ...STEPS, DEN, FINISH_FLAG, ANCHOR, CHEST, HELMET, MAST];

/** True under the sunken ship or its gangplank, with a little room to spare. */
function underShip(x: number, z: number): boolean {
  const along = (x - SHIP.x) * SHIP.dirX + (z - SHIP.z) * SHIP.dirZ;
  const across = (x - SHIP.x) * SHIP.dirZ - (z - SHIP.z) * SHIP.dirX;
  if (along > SHIP.bow - 0.6 && along < SHIP.sternTo + 0.6 && Math.abs(across) < SHIP.halfBeam + 0.6) return true;
  const s = (x - GANGPLANK.x) * GANGPLANK.dirX + (z - GANGPLANK.z) * GANGPLANK.dirZ;
  const w = (x - GANGPLANK.x) * GANGPLANK.dirZ - (z - GANGPLANK.z) * GANGPLANK.dirX;
  return Math.abs(s) < GANGPLANK.length / 2 + 0.6 && Math.abs(w) < GANGPLANK.width / 2 + 0.5;
}

/** True where nothing hand-placed stands, so a shell or a pebble is not swallowed by it. */
function clearOfThings(x: number, z: number): boolean {
  const here = { x, z };
  if (apart(HOME, here) < HOME.radius + 0.5) return false;
  if (apart(NURSERY, here) < NURSERY.radius + 0.5) return false;
  if (apart(MUSIC_BOX, here) < 1.2 || apart(SIGNPOST, here) < 0.8 || apart(BALLOON, here) < 1.6) return false;
  if (underShip(x, z)) return false;
  for (const thing of ROUND_THINGS) if (apart(thing, here) < thing.radius + 0.5) return false;
  for (const v of VENTS) if (apart(v, here) < v.capRadius + 0.7) return false;
  for (const shell of CHIMES) if (apart(shell, here) < shell.radius + 0.6) return false;
  for (const little of SEAHORSES) if (apart(little, here) < 1.4) return false;
  for (const c of CLAMS) if (apart(c, here) < 1.4) return false;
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

/** 0 in the middle of the reef, 1 where the sand ends. */
function towardsEdge(x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
}

/** True in the kelp forest, where kelp grows and nothing else tall does. */
function inKelpForest(x: number, z: number, padding = 0): boolean {
  return apart(KELP_FOREST, { x, z }) < KELP_FOREST.radius + padding;
}

/** The top of the coral ridge stays open from end to end, to walk along and look out from. */
const RIDGE_TOP = 2.4;

/** True where something tall or heavy may stand: on the reef, back from its edge, not too steep, out of every clearing. */
function canStand(zones: readonly ClearZone[], x: number, z: number, steepest: number, pathMargin: number): boolean {
  if (terrainHeight(x, z) < 0.95 || towardsEdge(x, z) > SHORE) return false;
  if (terrainSlopeDegrees(x, z) > steepest || ridgeDistance(x, z) < RIDGE_TOP) return false;
  return !inZones(zones, x, z) && pathDistance(x, z) >= pathMargin;
}

function generateCorals(rng: Rng, seed: number, zones: readonly ClearZone[]): CoralInstance[] {
  const corals: CoralInstance[] = [];
  const stand = (x: number, z: number, steepest: number): boolean => {
    if (!canStand(zones, x, z, steepest, CORAL_PATH_MARGIN)) return false;
    // The kelp forest is the kelp's own.
    if (inKelpForest(x, z, 2)) return false;
    if (corals.some((c) => Math.hypot(c.x - x, c.z - z) < CORAL_SPACING)) return false;
    // Each kind in turn, so every one of them is seen all over the reef.
    const kind = CORAL_KINDS[corals.length % CORAL_KINDS.length];
    const scale = randRange(rng, 0.8, 1.25);
    // No coral lies over a play mat as the camera sees it, and no shadow falls on the pieces.
    const grown = { x, z, reach: CORAL_SIZE[kind].reach * scale, height: CORAL_SIZE[kind].height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    const tint = Math.floor(corals.length / CORAL_KINDS.length) % CORAL_TINTS;
    corals.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind, tint });
    return true;
  };
  // The coral ridge is covered in coral, whatever the rest of the reef does.
  let onRidge = 0;
  for (let attempt = 0; attempt < 6000 && onRidge < 18; attempt++) {
    const a = RIDGE.line[Math.floor(rng() * (RIDGE.line.length - 1))];
    const { x, z } = pointAround(rng, a, 0, 16);
    const d = ridgeDistance(x, z);
    if (d < 3 || d > RIDGE.footWidth - 1) continue;
    if (stand(x, z, 34)) onRidge++;
  }
  for (let attempt = 0; attempt < 30000 && corals.length < 74; attempt++) {
    const { x, z } = randomPoint(rng);
    // Corals grow in loose gardens, with wide stretches of open sand between them.
    const garden = fbm2D(x * 0.045 + 31, z * 0.045 - 17, seed + 5, 2);
    if (rng() > smoothstep(0.36, 0.56, garden) + 0.12) continue;
    stand(x, z, 22);
  }
  return corals;
}

/** How many small corals grow round a big one, where there is room, and in a garden that has only small ones. */
const SISTERS = 3;
const LOW_GARDEN = 5;
/** So many gardens of small corals alone lie in the open sand between the others, and so far from the next one. */
const LOW_GARDENS = 44;
const GARDENS_APART = 6;

/**
 * The little gardens: small corals of all kinds and colours round every big
 * one, and here and there a few of them alone, no higher than Milo's ears.
 * They come last of all, with chances of their own, so that everything else on
 * the reef stays where it always was.
 */
function plantGardens(seed: number, zones: readonly ClearZone[], grown: Omit<ReefScenery, "sisters" | "gardens" | "jellies">): Pick<ReefScenery, "sisters" | "gardens"> {
  const rng = createRng(seed + 71);
  const sisters: CoralInstance[] = [];
  const small = [...grown.shells, ...grown.grass];
  /** Lets small corals grow in a ring round a place; the first is of the kind after `kind`. */
  const plant = (centre: Spot, inner: number, outer: number, most: number, kind: number, tint: number, steepest: number): number => {
    let grownHere = 0;
    for (let attempt = 0; attempt < 60 && grownHere < most; attempt++) {
      const own = CORAL_KINDS[(kind + 1 + grownHere) % CORAL_KINDS.length];
      const scale = randRange(rng, 0.35, 0.6);
      const base = CORAL_SIZE[own].base * scale;
      const { x, z } = pointAround(rng, centre, inner + base, outer + base);
      const apartFrom = (other: Spot, least: number) => Math.hypot(other.x - x, other.z - z) > base + least;
      if (!canStand(zones, x, z, steepest, 2.2) || inZones(zones, x, z, 0.5) || inKelpForest(x, z, 1)) continue;
      if (![...grown.corals, ...sisters].every((c) => apartFrom(c, CORAL_SIZE[c.kind].base * c.scale + 0.15))) continue;
      if (!grown.rocks.every((r) => apartFrom(r, r.scale + (r.solid ? 1.4 : 0.05))) || !grown.kelp.every((k) => apartFrom(k, 1)) || !small.every((s) => apartFrom(s, 0.25))) continue;
      if (PLAY_MATS.some((mat) => coversMat(mat, { x, z, reach: CORAL_SIZE[own].reach * scale, height: CORAL_SIZE[own].height * scale }))) continue;
      sisters.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, kind: own, tint: (tint + 1 + ((grownHere * 2) % (CORAL_TINTS - 1))) % CORAL_TINTS });
      grownHere++;
    }
    return grownHere;
  };
  const gardens = grown.corals.map(({ x, z, tint }) => ({ x, z, tint }));
  for (const mother of grown.corals) {
    const steepest = ridgeDistance(mother.x, mother.z) < RIDGE.footWidth ? 34 : 22;
    const foot = CORAL_SIZE[mother.kind].base * mother.scale;
    plant(mother, foot + 0.2, foot + 0.8, SISTERS, CORAL_KINDS.indexOf(mother.kind), mother.tint, steepest);
  }
  let low = 0;
  for (let attempt = 0; attempt < 4000 && low < LOW_GARDENS; attempt++) {
    const centre = randomPoint(rng);
    if (!canStand(zones, centre.x, centre.z, 16, 3) || inKelpForest(centre.x, centre.z, 3)) continue;
    if (gardens.some((garden) => apart(garden, centre) < GARDENS_APART)) continue;
    const before = sisters.length;
    if (plant(centre, 0, 1.5, LOW_GARDEN, low, low, 22) < 2) {
      // One alone is no garden.
      sisters.length = before;
      continue;
    }
    gardens.push({ ...centre, tint: low % CORAL_TINTS });
    low++;
  }
  return { sisters, gardens };
}

/** How much smaller or bigger than its model a stalk of kelp grows. */
const KELP_SCALE = { least: 0.75, most: 1.2 } as const;
/** No stalk of kelp reaches higher than this: well under the height Milo can swim up to. */
const KELP_TOP = SWIM.ceiling - 2.2;

function generateKelp(rng: Rng, zones: readonly ClearZone[]): KelpInstance[] {
  const kelp: KelpInstance[] = [];
  const grow = (x: number, z: number, spacing: number): boolean => {
    const y = terrainHeight(x, z);
    if (y < 0.95 || towardsEdge(x, z) > SHORE || terrainSlopeDegrees(x, z) > 24) return false;
    // The trail into the forest stays open, wide enough to see along.
    if (inZones(zones, x, z) || pathDistance(x, z) < 2.1) return false;
    if (kelp.some((k) => Math.hypot(k.x - x, k.z - z) < spacing)) return false;
    // Kelp never grows up to the top of the water: where the sand rises, it stays shorter, so Milo can always swim over it.
    const tallest = (KELP_TOP - y) / KELP_SIZE.height;
    if (tallest < KELP_SCALE.least) return false;
    const scale = Math.min(randRange(rng, KELP_SCALE.least, KELP_SCALE.most), tallest);
    const grown = { x, z, reach: KELP_SIZE.reach * scale, height: KELP_SIZE.height * scale };
    if (PLAY_MATS.some((mat) => coversMat(mat, grown))) return false;
    kelp.push({ x, y, z, yaw: rng() * Math.PI * 2, scale });
    return true;
  };
  // The forest itself: kelp all over it, except in the clearing in its middle.
  let inForest = 0;
  for (let attempt = 0; attempt < 12000 && inForest < 70; attempt++) {
    const { x, z } = pointAround(rng, KELP_FOREST, KELP_FOREST.clearing + 0.8, KELP_FOREST.radius);
    if (grow(x, z, KELP_SPACING)) inForest++;
  }
  // A few little stands of kelp elsewhere, three or four stalks together.
  let stands = 0;
  for (let attempt = 0; attempt < 4000 && stands < 6; attempt++) {
    const centre = randomPoint(rng);
    if (inKelpForest(centre.x, centre.z, 14) || pathDistance(centre.x, centre.z) < 5 || inZones(zones, centre.x, centre.z, 3)) continue;
    // The coral ridge is the corals' own.
    if (ridgeDistance(centre.x, centre.z) < RIDGE.footWidth + 3) continue;
    if (PLAY_MATS.some((mat) => apart(mat, centre) < 20)) continue;
    let grownHere = 0;
    for (let tries = 0; tries < 40 && grownHere < 4; tries++) {
      const { x, z } = pointAround(rng, centre, 0, 2.6);
      if (grow(x, z, 1.5)) grownHere++;
    }
    if (grownHere > 0) stands++;
  }
  return kelp;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], tall: readonly Spot[]): ReefRockInstance[] {
  const rocks: ReefRockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 8000 && boulders < 26; attempt++) {
    const { x, z } = randomPoint(rng);
    if (!canStand(zones, x, z, 18, PATH_MARGIN) || inKelpForest(x, z, 1)) continue;
    const scale = randRange(rng, 0.8, 1.3);
    if (tall.some((s) => Math.hypot(s.x - x, s.z - z) < 2.4 + scale)) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) continue;
    if (PLAY_MATS.some((mat) => coversMat(mat, { x, z, reach: scale, height: scale * 1.4 }))) continue;
    rocks.push({ x, y: terrainHeight(x, z), z, yaw: rng() * Math.PI * 2, scale, squash: randRange(rng, 0.6, 0.85), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 5000 && pebbles < 80; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.5) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

function generateShells(rng: Rng, solids: readonly (Spot & { scale: number })[]): ShellInstance[] {
  const shells: ShellInstance[] = [];
  for (let attempt = 0; attempt < 12000 && shells.length < 120; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.5 || terrainSlopeDegrees(x, z) > 24) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    if (solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.scale + 0.5)) continue;
    if (shells.some((s) => Math.hypot(s.x - x, s.z - z) < 1.4)) continue;
    // Two shells to every starfish, in every colour in turn.
    const kind = shells.length % 3 === 2 ? "starfish" : "shell";
    shells.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), kind, tint: shells.length % SHELL_TINTS });
  }
  return shells;
}

function generateGrass(rng: Rng, solids: readonly (Spot & { scale: number })[]): SeaGrassInstance[] {
  const grass: SeaGrassInstance[] = [];
  /** Sea grass likes the edge of the kelp forest and the sand round the nursery best. */
  const meadows: readonly (Spot & { inner: number; outer: number })[] = [
    { x: KELP_FOREST.x, z: KELP_FOREST.z, inner: KELP_FOREST.radius - 2, outer: KELP_FOREST.radius + 7 },
    { x: NURSERY.x, z: NURSERY.z, inner: NURSERY.radius + 0.6, outer: 11 },
  ];
  for (let attempt = 0; attempt < 14000 && grass.length < 140; attempt++) {
    const meadow = meadows[attempt % meadows.length];
    const { x, z } = rng() < 0.5 ? pointAround(rng, meadow, meadow.inner, meadow.outer) : randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.95 || terrainSlopeDegrees(x, z) > 22) continue;
    if (pathDistance(x, z) < 1.3 || inBareClearing(x, z) || !clearOfThings(x, z)) continue;
    if (solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.scale + 0.4)) continue;
    if (grass.some((g) => Math.hypot(g.x - x, g.z - z) < 0.95)) continue;
    grass.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3) });
  }
  return grass;
}

/** The stars Milo swims up to: no jellyfish drifts in front of one. */
const HIGH_STARS = STARS.filter((s) => s.y - terrainHeight(s.x, s.z) > 5);

function generateJellies(rng: Rng): JellyInstance[] {
  const jellies: JellyInstance[] = [];
  const jellyStar = STARS.find((s) => s.id === "reef-star-jellies");
  const drift = (x: number, y: number, z: number): boolean => {
    const ground = terrainHeight(x, z);
    if (ground < 0.95 || y - ground < 6 || y > SWIM.ceiling + 1.5) return false;
    // Far from every play mat: nothing drifts between the camera and a game.
    if (PLAY_MATS.some((mat) => apart(mat, { x, z }) < 16)) return false;
    // Clear of every star up there, of the top of the mast and of the stone arch.
    if (HIGH_STARS.some((s) => Math.hypot(s.x - x, s.y - y, s.z - z) < 2.6)) return false;
    if (apart(MAST, { x, z }) < 3 || apart(ARCH, { x, z }) < ARCH.span) return false;
    // None hangs over the table corals, where Milo hops from one to the next.
    if (TABLE_CORALS.some((table) => apart(table, { x, z }) < table.radius + 2)) return false;
    if (jellies.some((j) => Math.hypot(j.x - x, j.y - y, j.z - z) < 3)) return false;
    jellies.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), tint: jellies.length % JELLY_TINTS });
    return true;
  };
  // A little swarm round the star that floats among them.
  if (jellyStar) {
    let swarm = 0;
    for (let attempt = 0; attempt < 600 && swarm < 5; attempt++) {
      const { x, z } = pointAround(rng, jellyStar, 2.8, 7);
      if (drift(x, jellyStar.y + randRange(rng, -1.6, 2.2), z)) swarm++;
    }
  }
  for (let attempt = 0; attempt < 3000 && jellies.length < 13; attempt++) {
    const { x, z } = randomPoint(rng);
    if (towardsEdge(x, z) > 0.8) continue;
    drift(x, terrainHeight(x, z) + randRange(rng, 7, 11), z);
  }
  return jellies;
}

/** Generates all scenery for the reef. Same seed, same reef. */
export function generateScenery(seed: number = WORLD.seed): ReefScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const corals = generateCorals(rng, seed, zones);
  const kelp = generateKelp(rng, zones);
  const rocks = generateRocks(rng, zones, [...corals, ...kelp]);
  const solids = [...corals, ...kelp, ...rocks.filter((r) => r.solid)];
  const shells = generateShells(rng, solids);
  const grass = generateGrass(rng, solids);
  const jellies = generateJellies(rng);
  const { sisters, gardens } = plantGardens(seed, zones, { corals, kelp, rocks, shells, grass });
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: BRIDGES, jobs: CLAMS, littleOnes: SEAHORSES });
  return { corals, sisters, gardens, kelp, rocks, shells: shells.filter(open(0.1)), grass: grass.filter(open(0.2)), jellies };
}

let sharedScenery: ReefScenery | null = null;

/** The scenery of the one and only Sparkle Reef. */
export function getScenery(): ReefScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}

/** The trail that leads into the kelp forest: kelp stands back from it on both sides. */
export const KELP_TRAIL = PATHS[6];
