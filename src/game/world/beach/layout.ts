/**
 * Everything hand-placed in Seashell Bay, resolved against the terrain: stars,
 * the pier, the lighthouse, animal friends, hiding hatchlings, sandcastle
 * towers, beach balls, a rowing boat and the rock pools.
 */
import { ahead } from "../looking";
import { bridgeDeckHeight, hideGem, jobSpot, propHeightAt } from "../props";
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
import { HILLS, LAGOON, LANDS, PIER_SITE, SANDBAR, SPAWN, STATIONS, type StationId } from "./sites";
import { terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The pier
// ---------------------------------------------------------------------------

/**
 * A wooden pier that runs north from the beach out over the lagoon. It is a
 * level deck: both "ends" share the height of the sand where it starts.
 */
export const PIER: BridgeSpec = (() => {
  const shoreHeight = terrainHeight(PIER_SITE.x, PIER_SITE.z);
  return {
    id: "pier",
    x: PIER_SITE.x,
    z: PIER_SITE.z - PIER_SITE.length / 2,
    dirX: 0,
    dirZ: -1,
    yaw: Math.PI,
    length: PIER_SITE.length,
    width: PIER_SITE.width,
    startHeight: shoreHeight,
    endHeight: shoreHeight,
    arch: 0,
  };
})();

export const PIERS: readonly BridgeSpec[] = [PIER];

// ---------------------------------------------------------------------------
// Climbing props
// ---------------------------------------------------------------------------

function castleStep(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Three sandcastle towers, each a hop higher than the last. */
export const CASTLE_STEPS: readonly StepSpec[] = [
  castleStep("castle-step-1", -11.6, 16.1, 0.8),
  castleStep("castle-step-2", -9.5, 14.8, 1.6),
  castleStep("castle-step-3", -7.4, 15.6, 2.4),
];

function beachBall(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 1.0, bounceSpeed: 12.5 };
}

/** Giant beach balls, half sunk in the sand: land on one and Milo goes flying (gently). */
export const BEACH_BALLS: readonly BouncerSpec[] = [
  beachBall("ball-hut", 10, 23.5),
  beachBall("ball-west-arm", -21.5, -23),
  beachBall("ball-east-arm", 23, -19.5),
];

/** Height of a sandcastle top or the pier deck at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(CASTLE_STEPS, PIERS, x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a sandcastle or the pier. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// The lighthouse
// ---------------------------------------------------------------------------

const lighthouseHill = HILLS[0];
const bigDune = HILLS[1];

export interface LighthouseSpec extends Point3 {
  radius: number;
}

/** The lighthouse stands a little to one side of the hilltop, which leaves the very top to a star. */
export const LIGHTHOUSE: LighthouseSpec = (() => {
  const x = lighthouseHill.x + 1.2;
  const z = lighthouseHill.z - 1.2;
  return { x, z, y: terrainHeight(x, z), radius: 1.15 };
})();

/** A ring of palms planted by hand, east of the trail. A star hides in the middle of it. */
export const PALM_GROVE = { x: 12.5, z: 1.5, radius: 3.6, palms: 6 } as const;

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

const hutBall = BEACH_BALLS[0];
const topStep = CASTLE_STEPS[CASTLE_STEPS.length - 1];
/** A hop short of the far end of the pier. */
const pierEnd = PIER.length / 2 - 1.2;

/** The ten stars of Seashell Bay. The first one is right in front of Milo's beach hut. */
export const STARS: readonly StarSpec[] = [
  star("beach-star-hut", ...ahead(LANDS, 7), 1.2, "Right in front of the beach hut."),
  star("beach-star-pier", PIER.x + PIER.dirX * pierEnd, PIER.z + PIER.dirZ * pierEnd, 1.3, "At the far end of the wooden pier."),
  star("beach-star-lighthouse", lighthouseHill.x - 1.6, lighthouseHill.z + 1.4, 1.4, "Up on the hill, beside the lighthouse."),
  {
    id: "beach-star-ball",
    x: hutBall.x,
    z: hutBall.z,
    y: hutBall.y + hutBall.capHeight + 3.4,
    hint: "High above the bouncy beach ball. Jump on it!",
  },
  star("beach-star-sandbar", SANDBAR.x, SANDBAR.z, 1.2, "On the little sandbar in the lagoon. Wade over!"),
  star("beach-star-castle", topStep.x, topStep.z, 1.5, "Above the tallest sandcastle. Hop up the towers!"),
  star("beach-star-dune", bigDune.x, bigDune.z, 1.4, "On top of the big sand dune."),
  star("beach-star-point", -27, -27, 1.2, "Where the beach ends, far behind Coral the Crab."),
  star("beach-star-east-shore", 35, 10, 1.2, "By the rock pools, past Mango the Monkey."),
  star("beach-star-palms", PALM_GROVE.x, PALM_GROVE.z, 1.2, "Under the palm trees, between the pier and Mango."),
];

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

/**
 * Five gems, hidden here in a later update. They have no keep-clear zone (a
 * new one would move every palm that grows after it), so each lies where the
 * scenery already leaves room, and bonusGems.test.ts checks that it still does.
 */
export const GEMS: readonly TreasureSpec[] = [
  gem("beach-gem-hut", -9.7, 32.4, "Behind the beach hut."),
  gem("beach-gem-boat", 29.4, -11, "Beside the little rowboat."),
  gem("beach-gem-west", -19.4, -21.8, "Beside the blue and orange beach ball, behind Coral."),
  gem("beach-gem-parasol", 30.6, 16.6, "Under the purple beach umbrella, by the rock pools."),
  gem("beach-gem-east", 21, -20.5, "Beside the purple and pink beach ball, past the little boat."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six piles of damp sand, each with a bucket. Milo builds them into
 * sandcastles. Added after the gems, with no keep-clear zone of their own for
 * the same reason, so jobs.test.ts checks each place against the scenery.
 */
export const SAND_PILES: readonly JobSpotSpec[] = [
  spot("beach-castle-towers", -12, 12, "Next to the sandcastle towers."),
  spot("beach-castle-dune", -28, -2, "At the foot of the big sand dune."),
  spot("beach-castle-west-point", -26, -21, "Behind Coral the Crab, between the beach ball and the sea."),
  spot("beach-castle-east-point", 24, -26, "Where the beach ends, past the little boat."),
  spot("beach-castle-lighthouse", 25, -1, "Up on the hill, by the lighthouse."),
  spot("beach-castle-palms", 17, 6, "Next to the palm trees."),
];

// ---------------------------------------------------------------------------
// The music box
// ---------------------------------------------------------------------------

/**
 * A music box in the middle of the island, with five singing stones on an arc behind it: it
 * plays a tune, and Milo copies it on the stones. Added in a later update, so
 * whatever grew in the way is taken out of the scenery afterwards, and
 * music.test.ts checks the corner.
 */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, 1, 1, (3 * Math.PI) / 8, "Near Tilly, in the middle of the island.");

/** The singing stones, lowest note on the left as Milo faces the box. */
export const CHIMES: readonly ChimeSpec[] = stonesBehind(MUSIC_BOX, 5, "beach-chime-", terrainHeight);

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type BeachNpcId = Exclude<StationId, "home">;

function npc(id: BeachNpcId, name: string, species: Species, offsetZ: number, yaw: number, stageOffsetZ?: number): NpcSpec {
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

/** The three animal friends. Coral and Mango each stand behind their play mat. */
export const NPCS: readonly NpcSpec[] = [
  npc("tilly", "Tilly the Turtle", "turtle", 0, 0.5),
  npc("coral", "Coral the Crab", "crab", -1.9, 0, 1.6),
  npc("mango", "Mango the Monkey", "monkey", -1.9, 0, 1.6),
];

function hatchling(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Tilly's three hatchlings, who are off exploring the beach. */
export const HATCHLINGS: readonly LittleOneSpec[] = [
  hatchling("bubble", "Bubble", -14.5, 18),
  hatchling("pebble", "Pebble", 27, -15),
  hatchling("ripple", "Ripple", -28, 19),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon, beach things
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = {
  x: -6.5,
  z: 30,
  y: terrainHeight(-6.5, 30),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 30),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 24, y: terrainHeight(2.6, 24) };

/** The balloon lands beside the trail, a little way ahead of the beach hut. */
export const BALLOON: BalloonSpec = { x: 5.8, z: 17.5, y: terrainHeight(5.8, 17.5), radius: 3.4 };

export interface ParasolSpec extends Point3 {
  id: string;
  yaw: number;
  /** Which pair of stripe colours it has. */
  tint: number;
}

function parasol(id: string, x: number, z: number, yaw: number, tint: number): ParasolSpec {
  return { id, x, z, y: terrainHeight(x, z), yaw, tint };
}

/** Parasols with a towel in their shade. One of them hides a hatchling. */
export const PARASOLS: readonly ParasolSpec[] = [
  parasol("parasol-hut", 6.2, 30.2, -0.5, 0),
  parasol("parasol-castles", -15.8, 19.4, 0.9, 1),
  parasol("parasol-palms", -29.6, 20.4, 2.2, 2),
  parasol("parasol-east", 31.5, 15.5, -1.2, 3),
];

export interface RowboatSpec extends Point3 {
  yaw: number;
  length: number;
  width: number;
}

/**
 * A little rowing boat pulled up on the sand of the east arm, past the
 * lighthouse. Pebble likes to play beside it.
 */
export const ROWBOAT: RowboatSpec = {
  x: 27.8,
  z: -12.6,
  y: terrainHeight(27.8, -12.6),
  /** The bow points out to sea. */
  yaw: 1.92,
  length: 3.4,
  width: 1.5,
};

export interface RockPoolSpec extends Point3 {
  id: string;
  radius: number;
}

function rockPool(id: string, x: number, z: number, radius: number): RockPoolSpec {
  return { id, x, z, y: terrainHeight(x, z), radius };
}

/** Puddles ringed with rocks at the top of the east beach. A star hides among them. */
export const ROCK_POOLS: readonly RockPoolSpec[] = [
  rockPool("pool-south", 32.6, 13, 1.05),
  rockPool("pool-middle", 32.3, 10.2, 0.9),
  rockPool("pool-north", 32.9, 6.4, 1.2),
];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where palms and rocks must not stand, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, radius: 3.4 },
    { x: SANDBAR.x, z: SANDBAR.z, radius: SANDBAR.radius + 2 },
    // The beach end of the pier.
    { x: PIER_SITE.x, z: PIER_SITE.z + 1.5, radius: 4.2 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way.
  for (const back of [6, 10.5]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const n of NPCS) {
    const station = STATIONS[n.id as BeachNpcId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const h of HATCHLINGS) zones.push({ x: h.x, z: h.z, radius: 2.6 });
  // Open sand around everything Milo jumps on, so a child can see the way up.
  for (const b of BEACH_BALLS) zones.push({ x: b.x, z: b.z, radius: 4.6 });
  for (const s of CASTLE_STEPS) zones.push({ x: s.x, z: s.z, radius: 4.6 });
  for (const p of PARASOLS) zones.push({ x: p.x, z: p.z, radius: 2.4 });
  zones.push({ x: ROWBOAT.x, z: ROWBOAT.z, radius: ROWBOAT.length / 2 + 1.2 });
  for (const pool of ROCK_POOLS) zones.push({ x: pool.x, z: pool.z, radius: pool.radius + 1.2 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  return zones;
}

export { bridgeDeckHeight, LAGOON };
