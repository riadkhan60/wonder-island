/**
 * Everything hand-placed in Sunny Savanna, resolved against the terrain:
 * stars, gems, two bridges, rock steps, stepping stones, big drums to bounce
 * on, little drums that sing, animal friends, wandering calves and the
 * landmarks they wander to.
 */
import { ahead } from "../looking";
import { hideGem, jobSpot, propHeightAt } from "../props";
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
import { BRIDGE_CROSSINGS, HILLS, LAKE, LANDS, PATHS, SPAWN, STATIONS, TABLE_ROCK, type StationId } from "./sites";
import { RIVER_CENTERLINE, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The bridges
// ---------------------------------------------------------------------------

/** Long enough to reach from one dry bank to the other. */
const BRIDGE_LENGTH = 14;
const BRIDGE_WIDTH = 3.4;
const BRIDGE_ARCH = 1;

/** An arched bridge square across the river, where the river passes `nearX`. Its +z end is the south one. */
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
    arch: BRIDGE_ARCH,
  };
}

/** The first carries the main trail north to Table Rock; the second leads west to Mika. */
export const BRIDGES: readonly BridgeSpec[] = BRIDGE_CROSSINGS.map((crossing) => bridge(crossing.id, crossing.nearX));

const [riverBridge, westBridge] = BRIDGES;

// ---------------------------------------------------------------------------
// Things to climb: rock steps and stepping stones
// ---------------------------------------------------------------------------

function rock(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Four piles of flat rocks east of the grass hut, each a hop higher than the last. */
export const SOUTH_ROCKS: readonly StepSpec[] = [
  rock("rock-south-1", 16.6, 47.6, 0.8),
  rock("rock-south-2", 18.5, 46.4, 1.6),
  rock("rock-south-3", 20.6, 46.3, 2.4),
  rock("rock-south-4", 22.5, 47.4, 3.2),
];

/** Three more in the east, past Hugo. A gem waits on the top one. */
export const EAST_ROCKS: readonly StepSpec[] = [
  rock("rock-east-1", 53.5, -10.5, 0.8),
  rock("rock-east-2", 55.6, -11.6, 1.6),
  rock("rock-east-3", 57.7, -11, 2.4),
];

/** How far the tops of the stepping stones stand out of the water. */
const STONE_TOP = WORLD.seaLevel + 0.32;

/**
 * Flat stones from the south-east bank of the watering hole to its middle.
 * Milo can wade just as well, but hopping from stone to stone is more fun.
 */
export const HOLE_STONES: readonly StepSpec[] = (() => {
  // Away from where the river leaves the hole, so the first stone is a hop from a dry bank.
  const dirX = 0.7;
  const dirZ = 0.714;
  const stones: StepSpec[] = [];
  for (const [i, distance] of [7, 5.25, 3.5, 1.75, 0].entries()) {
    const x = LAKE.x + dirX * distance;
    const z = LAKE.z + dirZ * distance;
    const y = terrainHeight(x, z);
    stones.push({ id: `hole-stone-${i + 1}`, x, z, y, radius: 0.8, height: STONE_TOP - y });
  }
  return stones;
})();

/**
 * Everything Milo can stand on, tallest flights first: going down from one
 * flight to the next never needs more than a hop.
 */
export const STEPS: readonly StepSpec[] = [...SOUTH_ROCKS, ...EAST_ROCKS, ...HOLE_STONES];

/** Height of a step top or a bridge deck at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a rock or a bridge. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Big drums
// ---------------------------------------------------------------------------

function drum(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 0.9, bounceSpeed: 12.5 };
}

/** Drums as wide as a hut: hop on and boom, up Milo goes (gently). The last one is on top of Table Rock. */
export const DRUMS: readonly BouncerSpec[] = [
  drum("drum-home", 10, 49),
  drum("drum-west", -38, 7),
  drum("drum-east", 38, -34),
  drum("drum-rock", TABLE_ROCK.x, TABLE_ROCK.z),
];

/** How far above a drum's top its star hangs: out of reach of a jump, well within a bounce. */
const DRUM_STAR_LIFT = 3.4;

// ---------------------------------------------------------------------------
// Little drums that sing
// ---------------------------------------------------------------------------

/** The arc the little drums stand on: open to the south, where Milo comes from. */
export const CHIME_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z + 1.5, radius: 4.5 } as const;

/** Eight little drums sunk in the ground, each singing one note higher than the one to its west. */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI - (note * Math.PI) / 7;
  const x = CHIME_ARC.x + Math.cos(angle) * CHIME_ARC.radius;
  const z = CHIME_ARC.z - Math.sin(angle) * CHIME_ARC.radius;
  return { id: `savanna-drum-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.8, note };
});

/** The music box stands on the open side of the arc, so Milo sees the drums light up behind it as it plays. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CHIME_ARC.x, CHIME_ARC.z + 1.5, 0, "By the little drums.");

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

export interface MudPoolSpec extends Point3 {
  radius: number;
}

/** Ellie's mud pool, where her calves roll and splash. It lies beside her, on the flat ground of her clearing. */
export const MUD_POOL: MudPoolSpec = (() => {
  const x = STATIONS.ellie.x + 2.4;
  const z = STATIONS.ellie.z + 0.9;
  return { x, z, y: terrainHeight(x, z), radius: 2 };
})();

export interface BaobabSpec extends Point3 {
  yaw: number;
  /** Radius of the fat trunk at the ground. */
  trunkRadius: number;
  /** How far the branches spread from the middle, and how high they reach. */
  reach: number;
  height: number;
}

/** The big baobab: an old tree with a trunk as fat as a hut, beside the main trail before the first bridge. */
export const BAOBAB: BaobabSpec = (() => {
  const x = -8;
  const z = 16;
  return { x, z, y: terrainHeight(x, z), yaw: 0.6, trunkRadius: 1.6, reach: 5, height: 8.5 };
})();

/** Something tall and round that Milo walks around: a termite tower. */
export interface TowerSpec extends Point3 {
  id: string;
  radius: number;
  height: number;
  yaw: number;
  /** Which of its colours it has. */
  tint: number;
}

function tower(id: string, x: number, z: number, radius: number, height: number, yaw: number, tint: number): TowerSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, height, yaw, tint };
}

/** Tall towers of red clay that termites built, north of Mika. A gem hides between them. */
export const TERMITE_TOWERS: readonly TowerSpec[] = [
  tower("tower-south-west", -52.4, -11.7, 1.05, 3, 0.4, 0),
  tower("tower-south-east", -47.6, -11.9, 0.9, 2.4, 1.9, 1),
  tower("tower-north-east", -47.8, -16.5, 1.1, 3.4, 3.1, 0),
  tower("tower-north-west", -52.2, -16.2, 0.85, 2.2, 4.4, 1),
];

/** The middle of the four termite towers. */
const TOWERS_MIDDLE: Point2 = { x: -50, z: -14 };

/** A ring of flat-topped acacia trees, north of the trail to Gigi, who likes the leaves at the very top. */
export const GROVE = { x: 2, z: -50, radius: 3.4, trees: 5, turn: 0.94 } as const;

export interface GrassClumpSpec extends Point3 {
  id: string;
  yaw: number;
  /** 1 is as tall as two bunnies. */
  scale: number;
}

function clump(id: string, x: number, z: number, yaw: number, scale: number): GrassClumpSpec {
  return { id, x, z, y: terrainHeight(x, z), yaw, scale };
}

/** Grass taller than a bunny, between Table Rock and Gigi. A star hides in it, and so does Popcorn. */
export const TALL_GRASS: readonly GrassClumpSpec[] = [
  clump("grass-south-west", 3.2, -33.6, 0.5, 1.1),
  clump("grass-north", 7.4, -39.2, 1.8, 0.95),
  clump("grass-east", 9.3, -35.2, 3, 1.15),
  clump("grass-south", 6.4, -32.6, 4.1, 1),
  clump("grass-west", 2.9, -37.4, 5.4, 0.9),
];

/** The middle of the tall grass. */
const GRASS_MIDDLE: Point2 = { x: 6, z: -36 };

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star high above a big drum. */
function drumStar(id: string, index: number, hint: string): StarSpec {
  const d = DRUMS[index];
  return { id, x: d.x, z: d.z, y: d.y + d.capHeight + DRUM_STAR_LIFT, hint };
}

const [lookoutHill, sunriseHill] = HILLS;
const topRock = SOUTH_ROCKS[SOUTH_ROCKS.length - 1];
const middleStone = HOLE_STONES[HOLE_STONES.length - 1];
/** Where the trail up Table Rock crosses the ledge. */
const ledgeOnTrail = PATHS[1][2];

/** The twenty stars of Sunny Savanna. The first one is right in front of Milo's grass hut. */
export const STARS: readonly StarSpec[] = [
  star("savanna-star-hut", ...ahead(LANDS, 7), 1.2, "Right in front of the grass hut."),
  drumStar("savanna-star-drum", 0, "High above the big drum by the hut."),
  star("savanna-star-lookout", lookoutHill.x, lookoutHill.z, 1.4, "On top of the lookout hill, near the hut."),
  star("savanna-star-south-shore", 6, 62, 1.2, "At the edge of the sea, past the big drum by the hut."),
  star("savanna-star-little-drums", CHIME_ARC.x, CHIME_ARC.z, 1.2, "In the middle of the little drums."),
  star("savanna-star-bridge", riverBridge.x, riverBridge.z, 1.3, "On the wooden bridge over the river."),
  star("savanna-star-rocks", topRock.x, topRock.z, 1.5, "Above the rock steps near Zara. Hop up, up, up!"),
  star("savanna-star-beach", 36, 48, 1.2, "On the beach, behind Zara the Zebra."),
  star("savanna-star-west-bridge", westBridge.x, westBridge.z, 1.3, "On the second bridge, on the way to Mika."),
  drumStar("savanna-star-drum-east", 2, "High above the big drum near Gigi."),
  star("savanna-star-sunrise", sunriseHill.x, sunriseHill.z, 1.4, "On top of the sunny hill, between Zara and Hugo."),
  star("savanna-star-east-shore", 60, 18, 1.2, "On the sunny shore, past Hugo the Hippo."),
  star("savanna-star-west-shore", -57, -21, 1.2, "On the sandy shore, past the termite towers."),
  star("savanna-star-hole", middleStone.x, middleStone.z, 1.4, "In the middle of the watering hole. Hop along the stones!"),
  star("savanna-star-ledge", ledgeOnTrail.x, ledgeOnTrail.z, 1.3, "Halfway up Table Rock, on the ledge."),
  drumStar("savanna-star-table-rock", 3, "High above Table Rock. Jump on the big drum!"),
  star("savanna-star-north-shore", 14, -58, 1.2, "By the sea, behind Gigi the Giraffe."),
  star("savanna-star-grass", GRASS_MIDDLE.x, GRASS_MIDDLE.z, 1.2, "In the tall grass, on the way to Gigi."),
  star("savanna-star-acacias", GROVE.x, GROVE.z, 1.3, "In the ring of acacia trees, behind Gigi."),
  drumStar("savanna-star-drum-west", 1, "High above the big drum near Mika."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

const gemRock = EAST_ROCKS[EAST_ROCKS.length - 1];

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("savanna-gem-hut", -10.2, 51.7, "Behind Milo's grass hut."),
  gem("savanna-gem-towers", TOWERS_MIDDLE.x, TOWERS_MIDDLE.z, "Between the termite towers, near Mika."),
  gem("savanna-gem-hole", 24, -32, "On the far side of the watering hole."),
  gem("savanna-gem-rocks", gemRock.x, gemRock.z, "On top of the rock steps near Hugo."),
  gem("savanna-gem-beach", -30, -58, "On the little beach behind Table Rock."),
  gem("savanna-gem-baobab", BAOBAB.x + 2.6, BAOBAB.z - 1.6, "In the shade of the big baobab tree."),
  gem("savanna-gem-river", -56, 38, "Where the river runs into the sea."),
  gem("savanna-gem-mud", MUD_POOL.x + 2.7, MUD_POOL.z + 1.2, "Beside Ellie's mud pool."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/** Six dry drinking pools. Milo pours water in, and a thirsty bird comes for a drink. */
export const DRINKING_POOLS: readonly JobSpotSpec[] = [
  spot("savanna-pool-towers", -52, -8, "Next to the termite towers."),
  spot("savanna-pool-acacias", 9.3, -51.1, "Beside the ring of acacia trees."),
  spot("savanna-pool-mika", -40, -6, "Near Mika."),
  spot("savanna-pool-baobab", -14, 13, "Near the big baobab tree."),
  spot("savanna-pool-zara", 40, 30, "Near Zara."),
  spot("savanna-pool-sunrise", 26, 12, "At the foot of the sunny hill."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type SavannaNpcId = Exclude<StationId, "home" | "chimes" | "ellie">;

/** A friend who hosts a game stands at the back of their play mat, looking across it. */
function host(id: SavannaNpcId, name: string, species: Species): NpcSpec {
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

/** Ellie waits where the trail reaches her clearing, with her mud pool beside her. */
const ELLIE: NpcSpec = (() => {
  const x = STATIONS.ellie.x - 1.3;
  const z = STATIONS.ellie.z - 0.5;
  const trailEnd = PATHS[2][PATHS[2].length - 1];
  return {
    id: "ellie",
    name: "Ellie the Elephant",
    species: "elephant",
    x,
    z,
    y: terrainHeight(x, z),
    yaw: Math.atan2(trailEnd.x - x, trailEnd.z - z),
  };
})();

/** The five savanna friends. All but Ellie stand behind a play mat. */
export const NPCS: readonly NpcSpec[] = [
  ELLIE,
  host("gigi", "Gigi the Giraffe", "giraffe"),
  host("hugo", "Hugo the Hippo", "hippo"),
  host("zara", "Zara the Zebra", "zebra"),
  host("mika", "Mika the Meerkat", "meerkat"),
];

function calf(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** A place in the mud pool for each calf: one in the middle and four round it. */
export const CALF_BEDS: readonly Point2[] = [
  { x: MUD_POOL.x, z: MUD_POOL.z },
  ...Array.from({ length: 4 }, (_, i) => {
    const angle = 0.5 + (i * Math.PI) / 2;
    return { x: MUD_POOL.x + Math.cos(angle) * 1.05, z: MUD_POOL.z + Math.sin(angle) * 1.05 };
  }),
];

/** Ellie's five calves, who wandered off in five directions. */
export const CALVES: readonly LittleOneSpec[] = [
  calf("peanut", "Peanut", TABLE_ROCK.x - 4.6, TABLE_ROCK.z + 2.4),
  calf("biscuit", "Biscuit", -7.6, 25),
  calf("tumble", "Tumble", 30, -2),
  calf("popcorn", "Popcorn", 9.2, -32.4),
  calf("button", "Button", -12, 58),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon
// ---------------------------------------------------------------------------

/** Milo's house here is a round grass hut with a pointed roof. */
export const HOME: HomeSpec = {
  x: -6.5,
  z: 51,
  y: terrainHeight(-6.5, 51),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 51),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 44.6, y: terrainHeight(2.6, 44.6) };

/** The balloon lands in the grass on the left, a little way ahead of the hut. */
export const BALLOON: BalloonSpec = { x: -7, z: 42, y: terrainHeight(-7, 42), radius: 3.4 };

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
    { x: MUD_POOL.x, z: MUD_POOL.z, radius: MUD_POOL.radius + 1.6 },
    { x: BAOBAB.x, z: BAOBAB.z, radius: BAOBAB.reach + 1.5 },
    { x: LAKE.x, z: LAKE.z, radius: LAKE.radius + LAKE.bank + 1 },
    // Only the acacias stand here, so the ring reads as a ring.
    { x: GROVE.x, z: GROVE.z, radius: GROVE.radius + 2.6 },
    // The top of Table Rock stays bare, and so does its rim.
    { x: TABLE_ROCK.x, z: TABLE_ROCK.z, radius: TABLE_ROCK.topRadius + 2 },
    { x: TOWERS_MIDDLE.x, z: TOWERS_MIDDLE.z, radius: 4.8 },
  ];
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
  for (const little of CALVES) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  // Built with the savanna, the drinking pools have room of their own, wide enough that no crown hangs over one.
  for (const pool of DRINKING_POOLS) zones.push({ x: pool.x, z: pool.z, radius: 3.8 });
  // Open ground around everything Milo jumps on, so a child can see the way up.
  for (const d of DRUMS) zones.push({ x: d.x, z: d.z, radius: 4.6 });
  for (const s of [...SOUTH_ROCKS, ...EAST_ROCKS]) zones.push({ x: s.x, z: s.z, radius: 4.6 });
  for (const t of TERMITE_TOWERS) zones.push({ x: t.x, z: t.z, radius: t.radius + 1.4 });
  for (const c of TALL_GRASS) zones.push({ x: c.x, z: c.z, radius: 2.2 });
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
