/**
 * Everything hand-placed in Jungle Falls, resolved against the terrain:
 * stars, gems, the waterfall, two rope bridges, tree stumps and stepping
 * stones, giant flowers to bounce on, logs that sing, animal friends,
 * wandering capybara pups and the landmarks they wander to.
 */
import { ahead } from "../looking";
import { hideGem, jobSpot, LOG_TOP, propHeightAt } from "../props";
import { musicBox } from "../music";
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
  Point2,
  Point3,
  Species,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { WORLD } from "./config";
import { BRIDGE_CROSSINGS, HILLS, LANDS, PATHS, PLATEAU, POOL, SKY_POOL, SPAWN, STATIONS, type StationId } from "./sites";
import { RIVER_CENTERLINE, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The waterfall
// ---------------------------------------------------------------------------

export interface FallsSpec extends Point3 {
  /** Where the falling water lands in the plunge pool, at the water's surface: straight south of where it leaves the rim. */
  landZ: number;
  /** How wide the sheet of water is. */
  width: number;
}

/**
 * The waterfall leaps off the south rim of the plateau, where the pool on top
 * spills over, and lands in the plunge pool far below. It flies out so far
 * that a path runs underneath it, along the foot of the cliff.
 */
export const FALLS: FallsSpec = (() => {
  const z = PLATEAU.z + PLATEAU.topRadius;
  return { x: PLATEAU.x, z, y: terrainHeight(PLATEAU.x, z), landZ: POOL.z - 4.5, width: 7 };
})();

/** Height of the falling water above the ground's sea level, `z` along its way down: it leaves the rim level and curves down. */
export function fallsHeight(z: number): number {
  const t = Math.min(1, Math.max(0, (z - FALLS.z) / (FALLS.landZ - FALLS.z)));
  return FALLS.y * (1 - t * t);
}

/** The surface of the pool on top of the plateau, a little below the rim of its basin. */
export const SKY_POOL_WATER: Point3 & { radius: number } = {
  x: SKY_POOL.x,
  z: SKY_POOL.z,
  y: terrainHeight(SKY_POOL.x, SKY_POOL.z) + SKY_POOL.depth - 0.12,
  radius: SKY_POOL.radius + 0.35,
};

// ---------------------------------------------------------------------------
// The rope bridges
// ---------------------------------------------------------------------------

/** Long enough to reach from one dry bank to the other. */
const BRIDGE_LENGTH = 14;
const BRIDGE_WIDTH = 3;
/** A rope bridge dips a little in the middle instead of arching up. */
const BRIDGE_SAG = -0.35;

/** A rope bridge square across the river, where the river passes `nearX`. Its +z end is the south one. */
function bridge(id: string, nearX: number): BridgeSpec {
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
  const length = Math.hypot(tx, tz);
  let dirX = -tz / length;
  let dirZ = tx / length;
  if (dirZ < 0) {
    dirX = -dirX;
    dirZ = -dirZ;
  }
  const half = BRIDGE_LENGTH / 2;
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
    arch: BRIDGE_SAG,
  };
}

/** The first carries the trail from the plunge pool to Fern; the second the trail from Lulu to Sasha. */
export const BRIDGES: readonly BridgeSpec[] = BRIDGE_CROSSINGS.map((crossing) => bridge(crossing.id, crossing.nearX));

const [fernBridge, sashaBridge] = BRIDGES;

// ---------------------------------------------------------------------------
// Things to climb: tree stumps and stepping stones
// ---------------------------------------------------------------------------

function stump(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Four old tree stumps east of the hut, each a hop taller than the last. */
export const HUT_STUMPS: readonly StepSpec[] = [
  stump("stump-hut-1", 16.6, 57.6, 0.8),
  stump("stump-hut-2", 18.5, 56.4, 1.6),
  stump("stump-hut-3", 20.6, 56.3, 2.4),
  stump("stump-hut-4", 22.5, 57.4, 3.2),
];

/** Three more in the east, past Sasha. A gem waits on the top one. */
export const EAST_STUMPS: readonly StepSpec[] = [
  stump("stump-east-1", 60, -12, 0.8),
  stump("stump-east-2", 62.1, -13.1, 1.6),
  stump("stump-east-3", 64.2, -12.5, 2.4),
];

/** How far the tops of the stepping stones stand out of the water. */
const STONE_TOP = WORLD.seaLevel + 0.32;

/**
 * Flat stones from the south-west bank of the plunge pool to its middle.
 * Milo can wade just as well, but hopping from stone to stone is more fun.
 */
export const POOL_STONES: readonly StepSpec[] = (() => {
  // Away from where the river leaves the pool, in the east.
  const dirX = -0.5;
  const dirZ = 0.866;
  const stones: StepSpec[] = [];
  for (const [i, distance] of [7, 5.25, 3.5, 1.75, 0].entries()) {
    const x = POOL.x + dirX * distance;
    const z = POOL.z + dirZ * distance;
    const y = terrainHeight(x, z);
    stones.push({ id: `pool-stone-${i + 1}`, x, z, y, radius: 0.8, height: STONE_TOP - y });
  }
  return stones;
})();

/**
 * Everything Milo can stand on, tallest flights first: going down from one
 * flight to the next never needs more than a hop.
 */
export const STEPS: readonly StepSpec[] = [...HUT_STUMPS, ...EAST_STUMPS, ...POOL_STONES];

/** Height of a step top or a bridge deck at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a stump, a stone or a bridge. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Giant bouncy flowers
// ---------------------------------------------------------------------------

function flower(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 0.9, bounceSpeed: 12.5 };
}

/** Flowers as wide as a hut, with springy middles: hop on and boing, up Milo goes. The last one grows on top of the plateau. */
export const FLOWERS: readonly BouncerSpec[] = [
  flower("flower-home", 10, 59),
  flower("flower-west", -40, 12),
  flower("flower-east", 48, 34),
  flower("flower-plateau", PLATEAU.x - 7.5, PLATEAU.z + 2),
];

/** How far above a flower's middle its star hangs: out of reach of a jump, well within a bounce. */
const FLOWER_STAR_LIFT = 3.4;

// ---------------------------------------------------------------------------
// Logs that sing
// ---------------------------------------------------------------------------

/** The arc the singing logs lie on: open to the south, where Milo comes from. */
export const CHIME_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z + 1.5, radius: 4.5 } as const;

/**
 * Eight short hollow logs lying in the clearing, each singing one note
 * higher than the one to its west. Like the keys of a xylophone, each points
 * at the middle of the arc, and the lower its note, the longer it is. Milo
 * steps up onto a log to make it sing.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI - (note * Math.PI) / 7;
  const x = CHIME_ARC.x + Math.cos(angle) * CHIME_ARC.radius;
  const z = CHIME_ARC.z - Math.sin(angle) * CHIME_ARC.radius;
  return { id: `jungle-log-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.8, note, yaw: angle, stretch: 1.12 - (note * 0.26) / 7, top: LOG_TOP };
});

/** The music box stands on the open side of the arc, so Milo sees the logs light up behind it as it plays. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CHIME_ARC.x, CHIME_ARC.z + 1.5, 0, "By the singing logs.");

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

export interface WarmPoolSpec extends Point3 {
  radius: number;
}

/** Lulu's warm bathing pool, where her pups float and doze. It lies beside her, on the flat ground of her clearing. */
export const WARM_POOL: WarmPoolSpec = (() => {
  const x = STATIONS.lulu.x + 2.4;
  const z = STATIONS.lulu.z + 0.9;
  return { x, z, y: terrainHeight(x, z), radius: 2 };
})();

export interface KapokSpec extends Point3 {
  yaw: number;
  /** Radius of the trunk with its great roots at the ground. */
  trunkRadius: number;
  /** How far the branches spread from the middle, and how high they reach. */
  reach: number;
  height: number;
}

/** The great kapok tree: the tallest tree in the jungle, with roots like walls, beside the trail to the falls. */
export const KAPOK: KapokSpec = (() => {
  const x = -10;
  const z = 22;
  return { x, z, y: terrainHeight(x, z), yaw: 0.4, trunkRadius: 1.4, reach: 6, height: 11 };
})();

/** A great round boulder, green with moss. */
export interface BoulderSpec extends Point3 {
  id: string;
  radius: number;
  /** How tall it stands. */
  height: number;
  yaw: number;
}

function boulder(id: string, x: number, z: number, radius: number, height: number, yaw: number): BoulderSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, height, yaw };
}

/** Four mossy boulders north of Cleo, huddled round a gem. */
export const MOSSY_BOULDERS: readonly BoulderSpec[] = [
  boulder("boulder-south-west", -54.4, -11.7, 1.05, 1.9, 0.4),
  boulder("boulder-south-east", -49.6, -11.9, 0.9, 1.6, 1.9),
  boulder("boulder-north-east", -49.8, -16.5, 1.1, 2.1, 3.1),
  boulder("boulder-north-west", -54.2, -16.2, 0.85, 1.5, 4.4),
];

/** The middle of the four mossy boulders. */
const BOULDERS_MIDDLE: Point2 = { x: -52, z: -14 };

/** A ring of tall palms west of the waterfall, round a star. */
export const PALM_RING = { x: -36, z: -24, radius: 3.4, trees: 5, turn: 0.47 } as const;

export interface LeafClumpSpec extends Point3 {
  id: string;
  yaw: number;
  /** 1 is as tall as two bunnies. */
  scale: number;
}

function leaves(id: string, x: number, z: number, yaw: number, scale: number): LeafClumpSpec {
  return { id, x, z, y: terrainHeight(x, z), yaw, scale };
}

/** Leaves so big Milo could sleep under one, north-east of Fern. A star hides among them, and so does Drop. */
export const GIANT_LEAVES: readonly LeafClumpSpec[] = [
  leaves("leaves-south-west", 37.2, -35.6, 0.5, 1.1),
  leaves("leaves-north", 41.4, -41.2, 1.8, 0.95),
  leaves("leaves-east", 43.3, -37.2, 3, 1.15),
  leaves("leaves-south", 40.4, -34.6, 4.1, 1),
  leaves("leaves-west", 36.9, -39.4, 5.4, 0.9),
];

/** The middle of the giant leaves. */
const LEAVES_MIDDLE: Point2 = { x: 40, z: -38 };

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star high above a giant flower. */
function flowerStar(id: string, index: number, hint: string): StarSpec {
  const f = FLOWERS[index];
  return { id, x: f.x, z: f.z, y: f.y + f.capHeight + FLOWER_STAR_LIFT, hint };
}

const [lookoutHill, sunriseHill] = HILLS;
const topStump = HUT_STUMPS[HUT_STUMPS.length - 1];
const middleStone = POOL_STONES[POOL_STONES.length - 1];
/** Right under the middle of the waterfall, on the path behind it. */
const behindTheFalls = PATHS[2][2];

/** The twenty stars of Jungle Falls. The first one is right in front of Milo's hut on stilts. */
export const STARS: readonly StarSpec[] = [
  star("jungle-star-hut", ...ahead(LANDS, 7), 1.2, "Right in front of the hut on stilts."),
  flowerStar("jungle-star-flower", 0, "High above the big flower by the hut."),
  star("jungle-star-lookout", lookoutHill.x, lookoutHill.z, 1.4, "On top of the lookout hill, near the hut."),
  star("jungle-star-south-shore", 6, 68, 1.2, "At the edge of the sea, past the big flower by the hut."),
  star("jungle-star-logs", CHIME_ARC.x, CHIME_ARC.z, 1.2, "In the middle of the singing logs."),
  star("jungle-star-fern-bridge", fernBridge.x, fernBridge.z, 1.3, "On the rope bridge, on the way to Fern."),
  star("jungle-star-stumps", topStump.x, topStump.z, 1.5, "Above the tree stumps near the hut. Hop up, up, up!"),
  star("jungle-star-sunrise", sunriseHill.x, sunriseHill.z, 1.4, "On top of the sunny hill, near Lulu."),
  star("jungle-star-sasha-bridge", sashaBridge.x, sashaBridge.z, 1.3, "On the second rope bridge, on the way to Sasha."),
  flowerStar("jungle-star-flower-east", 2, "High above the big flower by the sunny hill."),
  star("jungle-star-east-shore", 72, 6, 1.2, "On the sunny shore, past Sasha the Sloth."),
  star("jungle-star-west-shore", -68, -6, 1.2, "On the sandy shore, past Cleo the Chameleon."),
  star("jungle-star-pool", middleStone.x, middleStone.z, 1.4, "In the middle of the falls pool. Hop along the stones!"),
  star("jungle-star-behind-falls", behindTheFalls.x, behindTheFalls.z, 1.2, "Behind the waterfall! Walk under the water."),
  flowerStar("jungle-star-plateau", 3, "High above the plateau. Jump on the big flower!"),
  star("jungle-star-north-shore", 12, -80, 1.2, "Down by the sea, far behind Toby the Toucan."),
  star("jungle-star-leaves", LEAVES_MIDDLE.x, LEAVES_MIDDLE.z, 1.2, "Under the giant leaves, past Fern."),
  star("jungle-star-palms", PALM_RING.x, PALM_RING.z, 1.3, "In the middle of the ring of palm trees."),
  flowerStar("jungle-star-flower-west", 1, "High above the big flower near Cleo."),
  star("jungle-star-sky-pool", SKY_POOL.x, SKY_POOL.z, 1.3, "In the little pool at the top of the waterfall."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

const gemStump = EAST_STUMPS[EAST_STUMPS.length - 1];

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("jungle-gem-hut", -10.2, 61.7, "Behind Milo's hut on stilts."),
  gem("jungle-gem-boulders", BOULDERS_MIDDLE.x, BOULDERS_MIDDLE.z, "Between the mossy boulders, near Cleo."),
  gem("jungle-gem-kapok", KAPOK.x + 2.6, KAPOK.z - 1.6, "Between the roots of the big kapok tree."),
  gem("jungle-gem-stumps", gemStump.x, gemStump.z, "On top of the tree stumps near Sasha."),
  gem("jungle-gem-beach", -26, -74, "On the little beach behind the plateau."),
  gem("jungle-gem-river", 68, 37.3, "Where the river runs into the sea."),
  gem("jungle-gem-warm-pool", WARM_POOL.x + 1.6, WARM_POOL.z + 2.6, "Beside Lulu's warm pool."),
  gem("jungle-gem-plateau", PLATEAU.x - 7, PLATEAU.z - 9, "On top of the plateau, behind Toby."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/** Six birdhouses lying on the ground. Milo hangs each one up on its post, and a little bird moves in. */
export const BIRDHOUSES: readonly JobSpotSpec[] = [
  spot("jungle-birdhouse-kapok", -16, 16.5, "Near the big kapok tree."),
  spot("jungle-birdhouse-boulders", -45.5, -15, "Next to the mossy boulders."),
  spot("jungle-birdhouse-sasha", 66, 15, "Near Sasha."),
  spot("jungle-birdhouse-lulu", 12, 28, "Near Lulu."),
  spot("jungle-birdhouse-sunrise", 31, 46, "At the foot of the sunny hill."),
  spot("jungle-birdhouse-palms", -28.6, -22.3, "Beside the ring of palm trees."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type JungleNpcId = Exclude<StationId, "home" | "chimes" | "lulu">;

/** A friend who hosts a game stands at the back of their play mat, looking across it. */
function host(id: JungleNpcId, name: string, species: Species): NpcSpec {
  const station = STATIONS[id];
  const z = station.z - 1.9;
  const stageZ = station.z + 1.6;
  return {
    id,
    name,
    species,
    x: station.x,
    z,
    y: terrainHeight(station.x, z),
    yaw: 0,
    stage: { x: station.x, z: stageZ, y: terrainHeight(station.x, stageZ) },
  };
}

/** Lulu waits where the trail reaches her clearing, with her warm pool beside her. */
const LULU: NpcSpec = (() => {
  const x = STATIONS.lulu.x - 1.3;
  const z = STATIONS.lulu.z - 0.5;
  const trailEnd = PATHS[7][PATHS[7].length - 1];
  return {
    id: "lulu",
    name: "Lulu the Capybara",
    species: "capybara",
    x,
    z,
    y: terrainHeight(x, z),
    yaw: Math.atan2(trailEnd.x - x, trailEnd.z - z),
  };
})();

/** The five jungle friends. All but Lulu stand behind a play mat. */
export const NPCS: readonly NpcSpec[] = [
  LULU,
  host("cleo", "Cleo the Chameleon", "chameleon"),
  host("toby", "Toby the Toucan", "toucan"),
  host("fern", "Fern the Frog", "frog"),
  host("sasha", "Sasha the Sloth", "sloth"),
];

function pup(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** A place in the warm pool for each pup: one in the middle and four round it. */
export const PUP_BEDS: readonly Point2[] = [
  { x: WARM_POOL.x, z: WARM_POOL.z },
  ...Array.from({ length: 4 }, (_, i) => {
    const angle = 0.5 + (i * Math.PI) / 2;
    return { x: WARM_POOL.x + Math.cos(angle) * 1.05, z: WARM_POOL.z + Math.sin(angle) * 1.05 };
  }),
];

/** Lulu's five pups, who wandered off in five directions. */
export const PUPS: readonly LittleOneSpec[] = [
  pup("splish", "Splish", PLATEAU.x + 7, PLATEAU.z + 4),
  pup("splash", "Splash", STATIONS.chimes.x + 7.4, STATIONS.chimes.z - 3),
  pup("drip", "Drip", -10.5, -14),
  pup("drop", "Drop", 43.2, -34.6),
  pup("sploosh", "Sploosh", -12, 66),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon
// ---------------------------------------------------------------------------

/** Milo's house here is a little wooden hut on stilts, with a leafy roof. */
export const HOME: HomeSpec = {
  x: -6.5,
  z: 61,
  y: terrainHeight(-6.5, 61),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 61),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 54.6, y: terrainHeight(2.6, 54.6) };

/** The balloon lands in a clearing on the left, a little way ahead of the hut. */
export const BALLOON: BalloonSpec = { x: -7, z: 52, y: terrainHeight(-7, 52), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees, bushes and rocks must not stand, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: WARM_POOL.x, z: WARM_POOL.z, radius: WARM_POOL.radius + 1.6 },
    { x: KAPOK.x, z: KAPOK.z, radius: KAPOK.reach + 1.5 },
    { x: POOL.x, z: POOL.z, radius: POOL.radius + POOL.bank + 1 },
    // Only the palms stand here, so the ring reads as a ring.
    { x: PALM_RING.x, z: PALM_RING.z, radius: PALM_RING.radius + 2.6 },
    // The little pool on the plateau, and the rim where the water leaves it, stay open to the sky.
    { x: SKY_POOL.x, z: SKY_POOL.z, radius: SKY_POOL.radius + 3 },
    { x: FALLS.x, z: FALLS.z, radius: 5 },
    { x: BOULDERS_MIDDLE.x, z: BOULDERS_MIDDLE.z, radius: 4.8 },
  ];
  // Nothing grows on the face under the falls, nor on the path behind the water, so the waterfall is
  // seen from all round and the camera can follow Milo under it.
  for (let z = FALLS.z + 1; z < FALLS.landZ; z += 2.5) zones.push({ x: FALLS.x, z, radius: FALLS.width / 2 + 3.5 });
  for (const p of PATHS[2]) zones.push({ x: p.x, z: p.z, radius: 4 });
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way,
  // nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const key in STATIONS) {
    const station = STATIONS[key as StationId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of PUPS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  // Grown with the jungle, the birdhouses have room of their own, wide enough that no crown hangs over one.
  for (const house of BIRDHOUSES) zones.push({ x: house.x, z: house.z, radius: 3.8 });
  // Open ground around everything Milo jumps on, so a child can see the way up.
  for (const f of FLOWERS) zones.push({ x: f.x, z: f.z, radius: 4.6 });
  for (const s of [...HUT_STUMPS, ...EAST_STUMPS]) zones.push({ x: s.x, z: s.z, radius: 4.6 });
  for (const b of MOSSY_BOULDERS) zones.push({ x: b.x, z: b.z, radius: b.radius + 1.4 });
  for (const c of GIANT_LEAVES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  // Keep the approaches at both ends of each bridge open.
  for (const b of BRIDGES) {
    for (const end of [-1, 1]) {
      const s = (b.length / 2 + 2) * end;
      zones.push({ x: b.x + b.dirX * s, z: b.z + b.dirZ * s, radius: 4 });
    }
  }
  return zones;
}
