/**
 * Everything hand-placed in Rainbow Forest, resolved against the terrain:
 * stars, bridges, animal friends, ducklings and climbing props.
 */
import { ahead } from "../looking";
import { bridgeDeckHeight, bridgeLocal, hideGem, jobSpot, propHeightAt } from "../props";
import { musicBox, stonesBehind } from "../music";
import type {
  BalloonSpec,
  BouncerSpec,
  BridgeSpec,
  ChimeSpec,
  ClearZone,
  HomeSpec,
  JobSpotSpec,
  LittleOneSpec,
  MusicSpec,
  NpcSpec,
  Point3,
  Species,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { BRIDGE_CROSSINGS, HILLS, LANDS, POND, SPAWN, STATIONS, type StationId } from "./sites";
import { RIVER_CENTERLINE, terrainHeight } from "./terrain";

export { bridgeDeckHeight, bridgeLocal };

// ---------------------------------------------------------------------------
// Bridges
// ---------------------------------------------------------------------------

const BRIDGE_LENGTH = 14;
const BRIDGE_WIDTH = 3.4;
const BRIDGE_ARCH = 1.1;

function buildBridge({ id, nearX, southX }: (typeof BRIDGE_CROSSINGS)[number]): BridgeSpec {
  let index = 1;
  let best = Infinity;
  for (let i = 1; i < RIVER_CENTERLINE.length - 1; i++) {
    const d = Math.abs(RIVER_CENTERLINE[i].x - nearX);
    if (d < best) {
      best = d;
      index = i;
    }
  }
  const p = RIVER_CENTERLINE[index];
  const before = RIVER_CENTERLINE[index - 1];
  const after = RIVER_CENTERLINE[index + 1];
  const tx = after.x - before.x;
  const tz = after.z - before.z;
  const len = Math.hypot(tx, tz);
  // Perpendicular to the river, pointing south (+z).
  let dirX = -tz / len;
  let dirZ = tx / len;
  if (dirZ < 0) {
    dirX = -dirX;
    dirZ = -dirZ;
  }
  const half = BRIDGE_LENGTH / 2;
  if (southX !== undefined) {
    dirX = (southX - p.x) / half;
    dirZ = Math.sqrt(1 - dirX * dirX);
  }
  return {
    id,
    x: p.x,
    z: p.z,
    dirX,
    dirZ,
    yaw: Math.atan2(dirX, dirZ),
    length: BRIDGE_LENGTH,
    width: BRIDGE_WIDTH,
    startHeight: terrainHeight(p.x - dirX * half, p.z - dirZ * half),
    endHeight: terrainHeight(p.x + dirX * half, p.z + dirZ * half),
    arch: BRIDGE_ARCH,
  };
}

export const BRIDGES: readonly BridgeSpec[] = BRIDGE_CROSSINGS.map(buildBridge);

// ---------------------------------------------------------------------------
// Climbing props
// ---------------------------------------------------------------------------

function stump(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Three log steps, each a hop higher than the last. */
export const STUMPS: readonly StepSpec[] = [
  stump("stump-1", -10.6, 9.6, 0.8),
  stump("stump-2", -8.5, 8.3, 1.6),
  stump("stump-3", -6.4, 9.1, 2.4),
];

function bounceMushroom(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 1.0, bounceSpeed: 12.5 };
}

/** Big springy mushrooms that send Milo flying (gently). */
export const BOUNCE_MUSHROOMS: readonly BouncerSpec[] = [
  bounceMushroom("mushroom-meadow", 9, 22),
  bounceMushroom("mushroom-woods", -6, -29),
  bounceMushroom("mushroom-east", 30, -14),
];

/**
 * Height of a stump top or bridge deck at a point, or -Infinity where there is
 * only bare ground.
 */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STUMPS, BRIDGES, x, z);
}

/**
 * Height of the surface Milo would stand on at a point: the ground, a stump
 * top or a bridge deck.
 */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

const sunnyHill = HILLS[0];
const lookoutKnoll = HILLS[1];
const meadowMushroom = BOUNCE_MUSHROOMS[0];
const topStump = STUMPS[STUMPS.length - 1];

/** The ten stars of Rainbow Forest. The first one is right in front of Milo's home. */
export const STARS: readonly StarSpec[] = [
  star("star-home", ...ahead(LANDS, 7), 1.2, "Right in front of Milo's house."),
  star("star-bridge", BRIDGES[0].x, BRIDGES[0].z, 1.3, "In the middle of the rainbow bridge."),
  star("star-sunny-hill", sunnyHill.x, sunnyHill.z, 1.4, "On top of the big sunny hill."),
  {
    id: "star-mushroom",
    x: meadowMushroom.x,
    z: meadowMushroom.z,
    y: meadowMushroom.y + meadowMushroom.capHeight + 3.4,
    hint: "High above the bouncy mushroom. Jump on it!",
  },
  star("star-pond", POND.x, POND.z, 1.2, "On the tiny island in the duck pond."),
  star("star-west-shore", -31, -7, 1.2, "By the sea, below the big sunny hill."),
  star("star-east-beach", 38, 9, 1.2, "On the sunny beach, past the little lookout hill."),
  star("star-north-woods", 3, -33, 1.2, "Deep in the woods, past Bruno the Bear."),
  star("star-lookout", lookoutKnoll.x, lookoutKnoll.z, 1.4, "On top of the little lookout hill."),
  star("star-stumps", topStump.x, topStump.z, 1.5, "Above the tallest tree stump. Hop up the steps!"),
];

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

/**
 * Five gems, hidden here in a later update. They have no keep-clear zone (a
 * new one would move every tree that grows after it), so each lies where the
 * scenery already leaves room, and bonusGems.test.ts checks that it still does.
 */
export const GEMS: readonly TreasureSpec[] = [
  gem("forest-gem-house", -9.7, 31.8, "Behind Milo's house."),
  gem("forest-gem-woods", -3.2, -31.3, "Beside the bouncy mushroom, over the rainbow bridge."),
  gem("forest-gem-east", 27.6, -13.4, "Beside the bouncy mushroom near the duck pond."),
  gem("forest-gem-pond", 9.2, -15.4, "On the bank of the duck pond, near Bruno."),
  gem("forest-gem-stumps", -13, 10.4, "Next to the smallest tree stump."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six beds of flowers that have gone thirsty. Milo waters them, and they open.
 * Added after the gems, with no keep-clear zone of their own for the same
 * reason, so jobs.test.ts checks each place against the scenery.
 */
export const FLOWER_BEDS: readonly JobSpotSpec[] = [
  spot("forest-flowers-signpost", 6, 26, "Next to the signpost."),
  spot("forest-flowers-olive", -25, 13, "Near Olive the Owl."),
  spot("forest-flowers-hill", -20, -4, "At the foot of the big sunny hill."),
  spot("forest-flowers-bruno", 7, -23, "Near Bruno the Bear."),
  spot("forest-flowers-lookout", 26, 7, "At the foot of the little lookout hill."),
  spot("forest-flowers-bridge", 3, 4, "Near the rainbow bridge."),
];

// ---------------------------------------------------------------------------
// The music box
// ---------------------------------------------------------------------------

/**
 * A music box in the path to Olive, with five singing stones on an arc behind it: it
 * plays a tune, and Milo copies it on the stones. Added in a later update, so
 * whatever grew in the way is taken out of the scenery afterwards, and
 * music.test.ts checks the corner.
 */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, -7, 19, Math.PI, "Beside the path to Olive.");

/** The singing stones, lowest note on the left as Milo faces the box. */
export const CHIMES: readonly ChimeSpec[] = stonesBehind(MUSIC_BOX, 5, "forest-chime-", terrainHeight);

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type ForestNpcId = Exclude<StationId, "home">;

function npc(id: ForestNpcId, name: string, species: Species, offsetZ: number, yaw: number, stageOffsetZ?: number): NpcSpec {
  const station = STATIONS[id];
  const x = station.x;
  const z = station.z + offsetZ;
  const spec: NpcSpec = { id, name, species, x, z, y: terrainHeight(x, z), yaw };
  if (stageOffsetZ !== undefined) {
    const sz = station.z + stageOffsetZ;
    spec.stage = { x: station.x, z: sz, y: terrainHeight(station.x, sz) };
  }
  return spec;
}

/** The three animal friends. Olive and Bruno each stand behind their play mat. */
export const NPCS: readonly NpcSpec[] = [
  npc("olive", "Olive the Owl", "owl", -1.9, 0, 1.6),
  npc("dottie", "Dottie the Duck", "duck", 0, 0.5),
  npc("bruno", "Bruno the Bear", "bear", -1.9, 0, 1.6),
];

function duckling(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Dottie's three lost ducklings. */
export const DUCKLINGS: readonly LittleOneSpec[] = [
  duckling("pip", "Pip", 11, 14),
  duckling("pop", "Pop", -3, -27),
  duckling("puddle", "Puddle", -33, 14),
];

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = {
  x: -6.5,
  z: 29.5,
  y: terrainHeight(-6.5, 29.5),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 29.5),
  radius: 2.3,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 23.2, y: terrainHeight(2.6, 23.2) };

/** The balloon waits beside the path, a little way ahead of Milo's house, where he sees it at once. */
export const BALLOON: BalloonSpec = { x: 5, z: 17.5, y: terrainHeight(5, 17.5), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees and rocks must not grow, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.5 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: POND.x, z: POND.z, radius: POND.radius + POND.bank + 1 },
  ];
  for (const n of NPCS) {
    const station = STATIONS[n.id as ForestNpcId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  // The first star's room lies due north of Milo, where it hung before he looked towards a friend: were it moved, every tree and stone would be dealt anew.
  for (const s of [{ x: SPAWN.x, z: SPAWN.z - 7 }, ...STARS.slice(1)]) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const d of DUCKLINGS) zones.push({ x: d.x, z: d.z, radius: 2.6 });
  for (const m of BOUNCE_MUSHROOMS) zones.push({ x: m.x, z: m.z, radius: 2.8 });
  for (const s of STUMPS) zones.push({ x: s.x, z: s.z, radius: 2.6 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  for (const bridge of BRIDGES) {
    // Keep the approaches at both ends of each bridge open.
    for (const end of [-1, 1]) {
      const s = (bridge.length / 2 + 2) * end;
      zones.push({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s, radius: 4 });
    }
  }
  return zones;
}
