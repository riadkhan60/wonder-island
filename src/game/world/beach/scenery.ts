/**
 * Procedural scenery of Seashell Bay: where every palm, shell, rock, tuft of
 * dune grass and sailing boat goes. Pure data, generated once from a seed.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { createRng, pick, randInt, randRange, type Rng } from "@/game/core/rng";
import { leavesRoomForMusic } from "../music";
import { openGround } from "../openGround";
import { standsFree } from "../standsFree";
import type { ClearZone } from "../types";
import { WORLD } from "./config";
import { CHIMES, MUSIC_BOX, buildClearZones, PALM_GROVE, HATCHLINGS, PIERS, SAND_PILES } from "./layout";
import { SHELL_KINDS, type ShellKind } from "./shells";
import { STATIONS } from "./sites";
import { coastRadius, lagoonEdgeDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Tall coconut palms, palms that lean in the wind, and low fan palms. */
export type PalmKind = "tall" | "bent" | "fan";

/** The four shells of Coral's pattern game also lie about on the sand. */
export { SHELL_KINDS, type ShellKind };

/** Number of greens a palm can have. */
export const PALM_TINTS = 4;
/** Number of sail colours. */
export const SAIL_TINTS = 5;

export interface PalmInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: PalmKind;
  tint: number;
}

export interface ShellInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: ShellKind;
}

export interface BeachRockInstance {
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

export interface TuftInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** A little sailing boat out at sea. */
export interface BoatInstance {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

/** A palm leans along its own +x, and its crown hangs out that far, as the shade under it does. */
export const PALM_CROWNS: Record<PalmKind, { lean: number; reach: number }> = {
  tall: { lean: 0.6, reach: 1.7 },
  bent: { lean: 2, reach: 1.6 },
  fan: { lean: 0, reach: 1.2 },
};

/** Where the middle of a palm's crown hangs, over the ground. */
export function palmCrown(palm: Pick<PalmInstance, "x" | "z" | "yaw" | "scale" | "kind">): { x: number; z: number } {
  const lean = PALM_CROWNS[palm.kind].lean * palm.scale;
  return { x: palm.x + Math.cos(palm.yaw) * lean, z: palm.z - Math.sin(palm.yaw) * lean };
}

export interface BeachScenery {
  palms: PalmInstance[];
  shells: ShellInstance[];
  rocks: BeachRockInstance[];
  tufts: TuftInstance[];
  boats: BoatInstance[];
}

const PALM_SPACING = 3.2;
const PATH_MARGIN = 2.5;
/** Palms stand further back from the trails than rocks do: their crowns are wide, and the camera follows Milo along the trail. */
const PALM_PATH_MARGIN = 3.5;
const LAND_EXTENT = WORLD.islandRadius + 4;

function inZones(zones: readonly ClearZone[], x: number, z: number, padding = 0): boolean {
  for (const zone of zones) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + padding) return true;
  }
  return false;
}

/** True on the flat ground where a mini-game is played. */
function inPlayMat(x: number, z: number): boolean {
  for (const station of [STATIONS.coral, STATIONS.mango]) {
    if (Math.hypot(x - station.x, z - station.z) < station.inner + 0.4) return true;
  }
  return false;
}

function randomPoint(rng: Rng): { x: number; z: number } {
  return { x: randRange(rng, -LAND_EXTENT, LAND_EXTENT), z: randRange(rng, -LAND_EXTENT, LAND_EXTENT) };
}

/** True where a palm may stand: dry, not too steep, off the trails, out of every clearing. */
function palmCanGrow(zones: readonly ClearZone[], x: number, z: number): boolean {
  if (terrainHeight(x, z) < 0.95 || terrainSlopeDegrees(x, z) > 24) return false;
  if (inZones(zones, x, z) || pathDistance(x, z) < PALM_PATH_MARGIN) return false;
  return lagoonEdgeDistance(x, z) >= 4;
}

function palm(rng: Rng, x: number, z: number, kind: PalmKind): PalmInstance {
  return {
    x,
    y: terrainHeight(x, z),
    z,
    yaw: rng() * Math.PI * 2,
    scale: randRange(rng, 0.85, 1.25),
    kind,
    tint: randInt(rng, 0, PALM_TINTS - 1),
  };
}

/** The ring of palms that a star hides under: planted by hand, so the hint is always true. */
function plantGrove(rng: Rng, zones: readonly ClearZone[]): PalmInstance[] {
  const palms: PalmInstance[] = [];
  const turn = rng() * Math.PI * 2;
  for (let i = 0; i < PALM_GROVE.palms; i++) {
    // A little unevenness, but never so much that two palms close the gap between them.
    const angle = turn + (i / PALM_GROVE.palms) * Math.PI * 2 + randRange(rng, -0.08, 0.08);
    const radius = PALM_GROVE.radius + randRange(rng, -0.25, 0.25);
    const x = PALM_GROVE.x + Math.cos(angle) * radius;
    const z = PALM_GROVE.z + Math.sin(angle) * radius;
    // Tall palms and leaning ones: their crowns meet over the star.
    const kind: PalmKind = i % 2 === 0 ? "tall" : "bent";
    if (palmCanGrow(zones, x, z)) palms.push(palm(rng, x, z, kind));
  }
  return palms;
}

function generatePalms(rng: Rng, seed: number, zones: readonly ClearZone[]): PalmInstance[] {
  const palms = plantGrove(rng, zones);
  for (let attempt = 0; attempt < 9000 && palms.length < 110; attempt++) {
    const { x, z } = randomPoint(rng);
    if (!palmCanGrow(zones, x, z)) continue;
    // Palms stand together in groves and leave wide stretches of open sand in between.
    const grove = fbm2D(x * 0.065 - 20, z * 0.065 + 33, seed + 5, 2);
    if (rng() > smoothstep(0.4, 0.6, grove) + 0.06) continue;
    if (palms.some((t) => Math.hypot(t.x - x, t.z - z) < PALM_SPACING)) continue;
    const roll = rng();
    palms.push(palm(rng, x, z, roll < 0.45 ? "tall" : roll < 0.75 ? "bent" : "fan"));
  }
  return palms;
}

function generateShells(rng: Rng): ShellInstance[] {
  const shells: ShellInstance[] = [];
  // Shells wash up in little handfuls, mostly down by the water.
  for (let attempt = 0; attempt < 1400 && shells.length < 240; attempt++) {
    const centre = randomPoint(rng);
    const height = terrainHeight(centre.x, centre.z);
    if (height < 0.1) continue;
    // High, dry sand gets fewer of them.
    if (height > 1.3 && rng() < 0.6) continue;
    const count = randInt(rng, 2, 4);
    for (let i = 0; i < count; i++) {
      const x = centre.x + randRange(rng, -1.4, 1.4);
      const z = centre.z + randRange(rng, -1.4, 1.4);
      const y = terrainHeight(x, z);
      if (y < 0.1) continue;
      if (pathDistance(x, z) < 1.3 || inPlayMat(x, z)) continue;
      shells.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.75, 1.3), kind: pick(rng, SHELL_KINDS) });
    }
  }
  return shells;
}

function generateRocks(rng: Rng, zones: readonly ClearZone[], palms: readonly PalmInstance[]): BeachRockInstance[] {
  const rocks: BeachRockInstance[] = [];
  let boulders = 0;
  for (let attempt = 0; attempt < 3000 && boulders < 18; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.5 || terrainSlopeDegrees(x, z) > 20) continue;
    if (inZones(zones, x, z, 0.4) || pathDistance(x, z) < PATH_MARGIN) continue;
    if (lagoonEdgeDistance(x, z) < 3) continue;
    if (palms.some((t) => Math.hypot(t.x - x, t.z - z) < 2.3)) continue;
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 5)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.3), squash: randRange(rng, 0.6, 0.85), solid: true });
    boulders++;
  }
  let pebbles = 0;
  for (let attempt = 0; attempt < 2000 && pebbles < 40; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 0.1) continue;
    if (pathDistance(x, z) < 1.3 || inPlayMat(x, z)) continue;
    rocks.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.2, 0.4), squash: randRange(rng, 0.55, 0.8), solid: false });
    pebbles++;
  }
  return rocks;
}

function generateTufts(rng: Rng, zones: readonly ClearZone[]): TuftInstance[] {
  const tufts: TuftInstance[] = [];
  for (let attempt = 0; attempt < 5000 && tufts.length < 90; attempt++) {
    const { x, z } = randomPoint(rng);
    const y = terrainHeight(x, z);
    if (y < 1.15 || terrainSlopeDegrees(x, z) > 28) continue;
    if (inZones(zones, x, z, -1) || pathDistance(x, z) < 1.6 || inPlayMat(x, z)) continue;
    if (tufts.some((t) => Math.hypot(t.x - x, t.z - z) < 1.3)) continue;
    tufts.push({ x, y, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.8, 1.35) });
  }
  return tufts;
}

function generateBoats(rng: Rng): BoatInstance[] {
  const boats: BoatInstance[] = [];
  for (let attempt = 0; attempt < 800 && boats.length < 8; attempt++) {
    const angle = rng() * Math.PI * 2;
    const radius = coastRadius(angle) * randRange(rng, 1.22, 1.5);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (terrainHeight(x, z) > -2.5) continue;
    if (boats.some((b) => Math.hypot(b.x - x, b.z - z) < 14)) continue;
    boats.push({ x, z, yaw: rng() * Math.PI * 2, scale: randRange(rng, 0.9, 1.3), tint: randInt(rng, 0, SAIL_TINTS - 1) });
  }
  return boats;
}

/** Generates all scenery for the island. Same seed, same beach. */
export function generateScenery(seed: number = WORLD.seed): BeachScenery {
  const rng = createRng(seed);
  const zones = buildClearZones();
  const palms = generatePalms(rng, seed, zones);
  const shells = generateShells(rng);
  const rocks = generateRocks(rng, zones, palms);
  const tufts = generateTufts(rng, zones);
  const boats = generateBoats(rng);
  // The music box was set out long after the palms grew: whatever stood in its way is taken out
  // afterwards, so every other palm and shell stays exactly where it always was.
  const music = leavesRoomForMusic(MUSIC_BOX, CHIMES);
  const free = standsFree("beach");
  const clearOfMusic = (p: PalmInstance) =>
    music.big(0.3)(p) && music.big(PALM_CROWNS[p.kind].reach)({ ...palmCrown(p), scale: p.scale });
  // Bridges, helping jobs and little ones came later than the plants; none grows through them, or through a big rock.
  const open = openGround({ rocks, bridges: PIERS, jobs: SAND_PILES, littleOnes: HATCHLINGS });
  return {
    palms: palms.filter((p) => clearOfMusic(p) && free(p)),
    shells: shells.filter((s) => music.small(s) && open(0.15)(s)),
    rocks: rocks.filter((r) => (r.solid ? music.big(1)(r) : music.small(r))),
    tufts: tufts.filter((t) => music.small(t) && open(0.3)(t)),
    boats,
  };
}

let sharedScenery: BeachScenery | null = null;

/** The scenery of the one and only Seashell Bay. */
export function getScenery(): BeachScenery {
  if (!sharedScenery) sharedScenery = generateScenery();
  return sharedScenery;
}
