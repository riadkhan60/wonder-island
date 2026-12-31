/**
 * Everything hand-placed in Dino Valley, resolved against the terrain: stars,
 * gems, two bridges, stone steps, stepping stones, bubble fountains, singing
 * stones, dinosaur friends, hiding little ones and the landmarks they hide by.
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
import { BRIDGE_CROSSINGS, HILLS, LAKE, LANDS, MOUNTAIN, PATHS, SPAWN, STATIONS, type StationId } from "./sites";
import { RIVER_CENTERLINE, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The bridges
// ---------------------------------------------------------------------------

const BRIDGE_LENGTH = 12.8;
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

/** The first carries the main trail north to the mountain; the second leads east to Annie. */
export const BRIDGES: readonly BridgeSpec[] = BRIDGE_CROSSINGS.map((crossing) => bridge(crossing.id, crossing.nearX));

const [riverBridge, eastBridge] = BRIDGES;

// ---------------------------------------------------------------------------
// Things to climb: stone pillars and stepping stones
// ---------------------------------------------------------------------------

function pillar(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Four six-sided stone pillars in the west meadow, each a hop higher than the last. */
export const WEST_PILLARS: readonly StepSpec[] = [
  pillar("pillar-west-1", -27, 14, 0.8),
  pillar("pillar-west-2", -25.2, 12.7, 1.6),
  pillar("pillar-west-3", -23.1, 12.6, 2.4),
  pillar("pillar-west-4", -21.3, 13.7, 3.2),
];

/** Three more at the foot of the mountain in the north-east. A gem waits on the top one. */
export const EAST_PILLARS: readonly StepSpec[] = [
  pillar("pillar-east-1", 35.2, -31.6, 0.8),
  pillar("pillar-east-2", 37.3, -32.6, 1.6),
  pillar("pillar-east-3", 39.4, -32, 2.4),
];

/** How far the tops of the stepping stones stand out of the water. */
const STONE_TOP = WORLD.seaLevel + 0.32;

/**
 * Flat stones from the south-east shore of the lake to its middle. Milo can
 * wade just as well, but hopping from stone to stone is more fun.
 */
export const LAKE_STONES: readonly StepSpec[] = (() => {
  // Away from where the river leaves the lake, so the first stone is a hop from a dry bank.
  const dirX = 0.862;
  const dirZ = -0.507;
  const stones: StepSpec[] = [];
  for (const [i, distance] of [7, 5.25, 3.5, 1.75, 0].entries()) {
    const x = LAKE.x + dirX * distance;
    const z = LAKE.z + dirZ * distance;
    const y = terrainHeight(x, z);
    stones.push({ id: `lake-stone-${i + 1}`, x, z, y, radius: 0.8, height: STONE_TOP - y });
  }
  return stones;
})();

/**
 * Everything Milo can stand on, tallest flights first: going down from one
 * flight to the next never needs more than a hop.
 */
export const STEPS: readonly StepSpec[] = [...WEST_PILLARS, ...EAST_PILLARS, ...LAKE_STONES];

/** Height of a step top or a bridge deck at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a stone or a bridge. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Bubble fountains
// ---------------------------------------------------------------------------

function fountain(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 0.9, bounceSpeed: 12.5 };
}

/** Warm springs that blow big bubbles: hop on and Milo floats up (gently). The last one is on top of the mountain. */
export const FOUNTAINS: readonly BouncerSpec[] = [
  fountain("fountain-home", 10, 45),
  fountain("fountain-lake", -46, -22),
  fountain("fountain-east", 37, 2),
  fountain("fountain-crater", MOUNTAIN.x, MOUNTAIN.z),
];

/** How far above a fountain's top its star hangs: out of reach of a jump, well within a bounce. */
const FOUNTAIN_STAR_LIFT = 3.4;

// ---------------------------------------------------------------------------
// Singing stones
// ---------------------------------------------------------------------------

/** The arc the singing stones lie on: open to the south, where Milo comes from. */
export const CHIME_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z + 1.5, radius: 4.5 } as const;

/** Eight flat stones, each singing one note higher than the one to its west. */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI - (note * Math.PI) / 7;
  const x = CHIME_ARC.x + Math.cos(angle) * CHIME_ARC.radius;
  const z = CHIME_ARC.z - Math.sin(angle) * CHIME_ARC.radius;
  return { id: `chime-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.8, note };
});

/**
 * The music box that came to the singing stones in a later update: it stands
 * on the open side of the arc, so Milo sees the stones light up behind it as
 * it plays, and the star in the middle stays where it was.
 */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CHIME_ARC.x, CHIME_ARC.z + 1.5, 0, "By the singing stones.");

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

export interface NestSpec extends Point3 {
  radius: number;
}

/** Tessa's big nest of twigs, where her little ones sleep. */
export const NEST: NestSpec = (() => {
  const x = STATIONS.tessa.x - 2.4;
  const z = STATIONS.tessa.z + 0.8;
  return { x, z, y: terrainHeight(x, z), radius: 1.8 };
})();

export interface ArchSpec extends Point3 {
  /** Rotation about Y that turns local +z along the trail; the legs stand at local x = -span/2 and +span/2. */
  yaw: number;
  /** Distance between the middles of the two legs. */
  span: number;
  /** Height of the underside of the top stone above the ground. */
  height: number;
  legRadius: number;
}

/** A natural stone arch over the trail to Benny. */
export const ARCH: ArchSpec = (() => {
  // Half way along the straight stretch of Benny's trail.
  const trail = PATHS[6];
  const from = trail[1];
  const to = trail[2];
  const x = (from.x + to.x) / 2;
  const z = (from.z + to.z) / 2;
  return { x, z, y: terrainHeight(x, z), yaw: Math.atan2(to.x - from.x, to.z - from.z), span: 4.6, height: 3.6, legRadius: 0.7 };
})();

/** Something big and round that Milo walks around: a giant egg or a boulder. */
export interface RoundThingSpec extends Point3 {
  id: string;
  radius: number;
  yaw: number;
  /** Which of its colours it has. */
  tint: number;
}

function roundThing(id: string, x: number, z: number, radius: number, yaw: number, tint: number): RoundThingSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, yaw, tint };
}

/** Spotted eggs as tall as a bunny, in the meadow north of Stella. A gem hides between them. */
export const GIANT_EGGS: readonly RoundThingSpec[] = [
  roundThing("egg-south-west", -38.4, 15.1, 1.15, 0.4, 0),
  roundThing("egg-south-east", -33.6, 14.7, 1, 1.9, 1),
  roundThing("egg-north-east", -34.2, 19.5, 1.2, 3.1, 2),
  roundThing("egg-north-west", -38.6, 19.1, 0.95, 4.4, 1),
];

/** Big round rocks east of Annie, who looks a little like one herself. A gem hides between them. */
export const BOULDERS: readonly RoundThingSpec[] = [
  roundThing("rock-north-west", 46.8, -16.8, 1.2, 0.3, 0),
  roundThing("rock-north-east", 51.4, -16.4, 1, 2.2, 1),
  roundThing("rock-south-east", 50.6, -12.4, 1.1, 3.6, 0),
  roundThing("rock-south-west", 46.6, -12.6, 0.9, 5.1, 1),
];

/** A ring of tall trees planted by hand, north of Benny, who likes the leaves at the very top. */
export const GROVE = { x: -24, z: -41, radius: 3.4, trees: 5, turn: 0.31 } as const;

export interface FernSpec extends Point3 {
  id: string;
  yaw: number;
  /** 1 is as tall as two bunnies. */
  scale: number;
}

function fern(id: string, x: number, z: number, yaw: number, scale: number): FernSpec {
  return { id, x, z, y: terrainHeight(x, z), yaw, scale };
}

/** Ferns taller than a bunny, in the north-east. A star hides among them, and so does Zap. */
export const GIANT_FERNS: readonly FernSpec[] = [
  fern("fern-south-west", 37, -26.6, 0.5, 1.1),
  fern("fern-north", 41.4, -28.2, 1.8, 0.95),
  fern("fern-east", 43.3, -24.2, 3, 1.15),
  fern("fern-south", 40.4, -21.6, 4.1, 1),
  fern("fern-west", 36.9, -22.4, 5.4, 0.9),
];

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star high above a bubble fountain. */
function fountainStar(id: string, index: number, hint: string): StarSpec {
  const f = FOUNTAINS[index];
  return { id, x: f.x, z: f.z, y: f.y + f.capHeight + FOUNTAIN_STAR_LIFT, hint };
}

const [lookoutHill, sunriseHill] = HILLS;
const topPillar = WEST_PILLARS[WEST_PILLARS.length - 1];
const middleStone = LAKE_STONES[LAKE_STONES.length - 1];

/** The twenty stars of Dino Valley. The first one is right in front of Milo's egg house. */
export const STARS: readonly StarSpec[] = [
  star("valley-star-house", ...ahead(LANDS, 7), 1.2, "Right in front of the egg house."),
  fountainStar("valley-star-fountain", 0, "High above the bubble fountain by the egg house."),
  star("valley-star-lookout", lookoutHill.x, lookoutHill.z, 1.4, "On top of the lookout hill, near the egg house."),
  star("valley-star-south-shore", 3, 57, 1.2, "At the edge of the sea, not far from the egg house."),
  star("valley-star-chimes", CHIME_ARC.x, CHIME_ARC.z, 1.2, "In the middle of the singing stones."),
  star("valley-star-bridge", riverBridge.x, riverBridge.z, 1.3, "On the wooden bridge over the river."),
  star("valley-star-pillars", topPillar.x, topPillar.z, 1.5, "Above the tall stone steps near Tessa. Hop up, up, up!"),
  star("valley-star-beach", 30, 46, 1.2, "On the beach, behind Rory the Rex."),
  star("valley-star-east-bridge", eastBridge.x, eastBridge.z, 1.3, "On the second bridge, on the way to Annie."),
  fountainStar("valley-star-fountain-east", 2, "High above the bubble fountain near Annie."),
  star("valley-star-sunrise", sunriseHill.x, sunriseHill.z, 1.4, "On top of the sunny hill, on the way to Annie."),
  star("valley-star-east-shore", 55, -6, 1.2, "By the sea, past Annie the Ankylosaurus."),
  star("valley-star-west-shore", -52, 12, 1.2, "On the sandy shore, behind the giant spotted eggs."),
  star("valley-star-lake", middleStone.x, middleStone.z, 1.4, "In the middle of the lake. Hop along the stones!"),
  star("valley-star-arch", ARCH.x, ARCH.z, 1.3, "Under the stone arch, on the trail to Benny."),
  fountainStar("valley-star-fountain-lake", 1, "High above the bubble fountain near Benny."),
  star("valley-star-north-shore", -14, -50, 1.2, "By the sea, past the ring of tall trees."),
  star("valley-star-trail", 2.6, -15.5, 1.3, "Halfway up Bubble Mountain, on the trail."),
  fountainStar("valley-star-mountain", 3, "High above Bubble Mountain. Jump in the fountain!"),
  star("valley-star-ferns", 40, -25, 1.2, "In the middle of the giant ferns, past Annie."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

const gemPillar = EAST_PILLARS[EAST_PILLARS.length - 1];

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("valley-gem-house", -10.2, 48.7, "Behind Milo's egg house."),
  gem("valley-gem-eggs", -36, 17, "In the middle of the giant spotted eggs."),
  gem("valley-gem-lake", -49, -6, "On the far side of the lake."),
  gem("valley-gem-pillars", gemPillar.x, gemPillar.z, "On top of the tall stone steps, by the giant ferns."),
  gem("valley-gem-river", 44, 33.2, "Where the river runs into the sea."),
  gem("valley-gem-mountain", 10, -55.5, "On the little beach behind Bubble Mountain."),
  gem("valley-gem-trees", GROVE.x, GROVE.z, "In the ring of tall trees, behind Benny."),
  gem("valley-gem-rocks", 49, -15, "In the middle of the big round rocks, near Annie."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six mounds of earth with a bone peeping out. Milo digs, and a fossil comes
 * up. Added in a later update, with no keep-clear zone of their own (a new
 * one would move every tree that grows after it), so jobs.test.ts checks each
 * place against the scenery.
 */
export const FOSSIL_DIGS: readonly JobSpotSpec[] = [
  spot("valley-fossil-eggs", -42, 12, "Next to the giant spotted eggs."),
  spot("valley-fossil-trees", -30, -42, "Beside the ring of tall trees."),
  spot("valley-fossil-crater", 13, -27, "Up on Bubble Mountain, by the crater."),
  spot("valley-fossil-rocks", 53, -8, "Near the big round rocks."),
  spot("valley-fossil-rory", 30, 32, "Near Rory."),
  spot("valley-fossil-foot", 11, -6, "At the foot of Bubble Mountain."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type ValleyNpcId = Exclude<StationId, "home" | "chimes">;

/** A friend who hosts a game stands at the back of their play mat, looking across it. */
function host(id: ValleyNpcId, name: string, species: Species): NpcSpec {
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

/** Tessa waits where the trail reaches her clearing, with her nest beside her. */
const TESSA: NpcSpec = (() => {
  const x = STATIONS.tessa.x + 1.4;
  const z = STATIONS.tessa.z - 0.6;
  const trailEnd = PATHS[2][PATHS[2].length - 1];
  return {
    id: "tessa",
    name: "Tessa the Triceratops",
    species: "triceratops",
    x,
    z,
    y: terrainHeight(x, z),
    yaw: Math.atan2(trailEnd.x - x, trailEnd.z - z),
  };
})();

/** The five dinosaur friends. All but Tessa stand behind a play mat. */
export const NPCS: readonly NpcSpec[] = [
  TESSA,
  host("stella", "Stella the Stegosaurus", "stegosaurus"),
  host("rory", "Rory the Rex", "trex"),
  host("benny", "Benny the Brontosaurus", "brontosaurus"),
  host("annie", "Annie the Ankylosaurus", "ankylosaurus"),
];

function trike(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** A place in the nest for each little one: one in the middle and four round it. */
export const TRIKE_BEDS: readonly Point2[] = [
  { x: NEST.x, z: NEST.z },
  ...Array.from({ length: 4 }, (_, i) => {
    const angle = 0.5 + (i * Math.PI) / 2;
    return { x: NEST.x + Math.cos(angle) * 0.98, z: NEST.z + Math.sin(angle) * 0.98 };
  }),
];

/** Tessa's five little ones, who trotted off in five directions. */
export const TRIKES: readonly LittleOneSpec[] = [
  trike("zig", "Zig", -27.5, 10.8),
  trike("zag", "Zag", 17.5, 28.5),
  trike("zip", "Zip", -44.5, 5),
  trike("zap", "Zap", 38.4, -21.2),
  trike("zoom", "Zoom", 20, 50),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon
// ---------------------------------------------------------------------------

/** Milo's house here is a big spotted eggshell with a round door. */
export const HOME: HomeSpec = {
  x: -6.5,
  z: 47,
  y: terrainHeight(-6.5, 47),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 47),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 40.6, y: terrainHeight(2.6, 40.6) };

/** The balloon lands in the grass on the left, a little way ahead of the egg house. */
export const BALLOON: BalloonSpec = { x: -7, z: 38, y: terrainHeight(-7, 38), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees and rocks must not stand, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: NEST.x, z: NEST.z, radius: NEST.radius + 1.6 },
    { x: ARCH.x, z: ARCH.z, radius: ARCH.span / 2 + 2.2 },
    { x: LAKE.x, z: LAKE.z, radius: LAKE.radius + LAKE.bank + 1 },
    // Only the tall trees stand here, so the ring reads as a ring.
    { x: GROVE.x, z: GROVE.z, radius: GROVE.radius + 2.6 },
    // The bowl on top of the mountain stays bare, and so does its rim.
    { x: MOUNTAIN.x, z: MOUNTAIN.z, radius: MOUNTAIN.topRadius + 2 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way,
  // nor right behind it. There is more land behind the start here than in the smaller worlds.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const key in STATIONS) {
    const station = STATIONS[key as StationId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of TRIKES) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  // Open ground around everything Milo jumps on, so a child can see the way up.
  for (const f of FOUNTAINS) zones.push({ x: f.x, z: f.z, radius: 4.6 });
  for (const s of [...WEST_PILLARS, ...EAST_PILLARS]) zones.push({ x: s.x, z: s.z, radius: 4.6 });
  for (const thing of [...GIANT_EGGS, ...BOULDERS]) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 1.4 });
  for (const f of GIANT_FERNS) zones.push({ x: f.x, z: f.z, radius: 2.2 });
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
