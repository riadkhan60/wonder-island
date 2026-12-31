/**
 * Everything hand-placed in Snowflake Hills, resolved against the terrain:
 * stars, animal friends, hiding chicks, ice steps, snow tubes and snowmen.
 */
import { ahead } from "../looking";
import { hideGem, jobSpot, propHeightAt } from "../props";
import { musicBox, stonesBehind } from "../music";
import type {
  BalloonSpec,
  BouncerSpec,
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
import { HILLS, LAKE, LANDS, SPAWN, STATIONS, type StationId } from "./sites";
import { terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Climbing props
// ---------------------------------------------------------------------------

function iceStep(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Three blocks of ice, each a hop higher than the last. */
export const ICE_STEPS: readonly StepSpec[] = [
  iceStep("ice-step-1", 11.4, 16.6, 0.8),
  iceStep("ice-step-2", 13.5, 15.3, 1.6),
  iceStep("ice-step-3", 15.6, 16.1, 2.4),
];

function snowTube(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 0.8, bounceSpeed: 12.5 };
}

/** Puffed-up snow tubes: land on one and Milo goes flying (gently). */
export const SNOW_TUBES: readonly BouncerSpec[] = [
  snowTube("tube-igloo", -10, 21.5),
  snowTube("tube-north", 2, -27),
  snowTube("tube-east", 33, -9),
];

/** Height of an ice step top at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(ICE_STEPS, [], x, z);
}

/** Height of the surface Milo would stand on at a point: the ground or an ice step. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

const auroraHill = HILLS[0];
const snowmanKnoll = HILLS[1];
const iglooTube = SNOW_TUBES[0];
const topStep = ICE_STEPS[ICE_STEPS.length - 1];

/** The ten stars of Snowflake Hills. The first one is right in front of Milo's igloo. */
export const STARS: readonly StarSpec[] = [
  star("snow-star-igloo", ...ahead(LANDS, 5.8), 1.2, "Right in front of the igloo."),
  star("snow-star-lake", LAKE.x, LAKE.z, 1.2, "In the middle of the frozen lake."),
  star("snow-star-aurora-hill", auroraHill.x, auroraHill.z, 1.4, "On top of the big snowy hill."),
  {
    id: "snow-star-tube",
    x: iglooTube.x,
    z: iglooTube.z,
    y: iglooTube.y + iglooTube.capHeight + 3.4,
    hint: "High above the bouncy snow tube. Jump on it!",
  },
  star("snow-star-knoll", snowmanKnoll.x, snowmanKnoll.z, 1.4, "On top of the little snowy hill, past Penny."),
  star("snow-star-steps", topStep.x, topStep.z, 1.5, "Above the tallest block of ice. Hop up the steps!"),
  star("snow-star-east-shore", 35, 14, 1.2, "By the icy sea, past Wally the Walrus."),
  star("snow-star-north-shore", -8, -32, 1.2, "By the icy sea, behind Finn the Fox."),
  star("snow-star-pines", -23, 19.5, 1.2, "Among the snowy pines behind Penny, by the sea."),
  star("snow-star-west-shore", -33, -12, 1.2, "By the sea, behind the snowman with a red bucket."),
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
  gem("snow-gem-igloo", -10.8, 32.2, "Behind the igloo."),
  gem("snow-gem-snowman", -19.2, 9.2, "Behind the snowman next to Penny."),
  gem("snow-gem-north", 2, -24.7, "Beside the blue snow tube, in the trees near Finn."),
  gem("snow-gem-east", 30.8, -8.2, "Beside the green snow tube, past Wally."),
  gem("snow-gem-ice", 4, -11.3, "On the ice at the far end of the frozen lake."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six lanterns of ice whose candles have gone out. Milo lights them, and they
 * glow. Added after the gems, with no keep-clear zone of their own for the
 * same reason, so jobs.test.ts checks each place against the scenery.
 */
export const ICE_LANTERNS: readonly JobSpotSpec[] = [
  spot("snow-lantern-penny", -17, 19, "Near Penny, by the snowy pines."),
  spot("snow-lantern-snowman", -29, -6, "Next to the snowman with a red bucket on his head."),
  spot("snow-lantern-finn", -6, -23, "Near Finn the Fox."),
  spot("snow-lantern-hill", 12, -12, "At the foot of the big snowy hill."),
  spot("snow-lantern-ice", 19, 12, "Next to the blocks of ice."),
  spot("snow-lantern-lake", -7, -4, "On the bank of the frozen lake."),
];

// ---------------------------------------------------------------------------
// The music box
// ---------------------------------------------------------------------------

/**
 * A music box in the path from Penny to Finn, with five singing stones on an arc behind it: it
 * plays a tune, and Milo copies it on the stones. Added in a later update, so
 * whatever grew in the way is taken out of the scenery afterwards, and
 * music.test.ts checks the corner.
 */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, -13, 3, Math.PI / 2, "On the path from Penny to Finn.");

/** The singing stones, lowest note on the left as Milo faces the box. */
export const CHIMES: readonly ChimeSpec[] = stonesBehind(MUSIC_BOX, 5, "snow-chime-", terrainHeight);

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type SnowNpcId = Exclude<StationId, "home">;

function npc(id: SnowNpcId, name: string, species: Species, offsetZ: number, yaw: number, stageOffsetZ?: number): NpcSpec {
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

/** The three animal friends. Finn and Wally each stand behind their play mat. */
export const NPCS: readonly NpcSpec[] = [
  npc("penny", "Penny the Penguin", "penguin", 0, 0.5),
  npc("finn", "Finn the Fox", "fox", -1.9, 0, 1.6),
  npc("wally", "Wally the Walrus", "walrus", -1.9, 0, 1.6),
];

function chick(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Penny's three chicks, who are playing hide-and-seek. */
export const CHICKS: readonly LittleOneSpec[] = [
  chick("flip", "Flip", 17.5, 18.5),
  chick("flap", "Flap", 3.5, -19.5),
  chick("flop", "Flop", -26.8, -8.4),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon, snowmen
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = {
  x: -6.5,
  z: 30.5,
  y: terrainHeight(-6.5, 30.5),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 30.5),
  radius: 2.6,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 24.2, y: terrainHeight(2.6, 24.2) };

/** The balloon lands beside the trail, a little way ahead of the igloo. */
export const BALLOON: BalloonSpec = { x: 5.5, z: 18, y: terrainHeight(5.5, 18), radius: 3.4 };

export interface SnowmanSpec extends Point3 {
  id: string;
  yaw: number;
  scale: number;
}

function snowman(id: string, x: number, z: number, faceX: number, faceZ: number, scale = 1): SnowmanSpec {
  return { id, x, z, y: terrainHeight(x, z), yaw: Math.atan2(faceX - x, faceZ - z), scale };
}

/** Snowmen the chicks built. Each one looks toward the trail, and one of them hides a chick. */
export const SNOWMEN: readonly SnowmanSpec[] = [
  snowman("snowman-knoll", -25, -7.2, -9, -7, 1.1),
  snowman("snowman-trail", 4.6, 12.6, 0, 20),
  snowman("snowman-penny", -17.6, 10.4, -10, 16, 0.9),
];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees and rocks must not grow, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: LAKE.x, z: LAKE.z, radius: LAKE.radius + LAKE.bank + 1.5 },
  ];
  for (const n of NPCS) {
    const station = STATIONS[n.id as SnowNpcId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  // The first star's room lies due north of Milo, where it hung before he looked towards a friend: were it moved, every tree and stone would be dealt anew.
  for (const s of [{ x: SPAWN.x, z: SPAWN.z - 7 }, ...STARS.slice(1)]) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const c of CHICKS) zones.push({ x: c.x, z: c.z, radius: 2.6 });
  for (const t of SNOW_TUBES) zones.push({ x: t.x, z: t.z, radius: 2.8 });
  for (const s of ICE_STEPS) zones.push({ x: s.x, z: s.z, radius: 2.6 });
  for (const s of SNOWMEN) zones.push({ x: s.x, z: s.z, radius: 2.2 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  return zones;
}
