/**
 * Everything hand-placed on the Stardust Moon, resolved against the terrain:
 * stars, gems, moon towers and stepping stones, trampolines, crystals that
 * sing, animal friends, wandering baby mice and the landmarks they wander to.
 */
import { ahead } from "../looking";
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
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
  Point2,
  Point3,
  Species,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { WORLD } from "./config";
import { BIG_CRATER, CRATERS, HILLS, LANDS, PATHS, POOL, SPAWN, STATIONS, type StationId } from "./sites";
import { terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Things to climb: moon towers and stepping stones
// ---------------------------------------------------------------------------

/**
 * How much higher each tier of a moon tower is than the one below. At home
 * this would be far too tall a step for Milo; up here, where he jumps twice as
 * high, it is an easy, floaty hop. Two of them are more than he can jump, so
 * the tier after the next one is always a wall in front of him.
 */
const TIER_RISE = 2.25;
/** How wide the ledge of each tier is, and how far the top reaches from its middle: room to land, even coming in fast. */
const TIER_LEDGE = 1.5;

/**
 * A round tower of tiers like a tall cake, widest tier first.
 *
 * On the moon one hop carries Milo six or seven steps: much too far to come
 * down on anything small. So every tier is a ledge that goes all the way
 * round the next one. He pushes towards the middle from any side and hops,
 * the wall of the tier above stops him, and he floats down onto the ledge:
 * one tier a hop, however he steers.
 */
function tower(prefix: string, x: number, z: number, tiers: number): StepSpec[] {
  const y = terrainHeight(x, z);
  return Array.from({ length: tiers }, (_, i) => ({
    id: `${prefix}${i + 1}`,
    x,
    z,
    y,
    radius: TIER_LEDGE * (tiers - i),
    height: TIER_RISE * (i + 1),
  }));
}

/** The moon tower east of the rocket: three tiers, as high as a house, with a star on top. */
export const HOME_TOWER: readonly StepSpec[] = tower("moon-tower-home-", 19.5, 57, 3);

/** Another in the east, past Dusty. A gem waits on top. */
export const EAST_TOWER: readonly StepSpec[] = tower("moon-tower-east-", 62, -12.5, 3);

export const TOWERS: readonly (readonly StepSpec[])[] = [HOME_TOWER, EAST_TOWER];

/** How far the tops of the stepping stones stand out of the sea of stars. */
const STONE_TOP = WORLD.seaLevel + 0.32;

/**
 * Flat stones from the west bank of the Star Pool, where the trail passes, to
 * its middle. Milo can wade just as well, but hopping from stone to stone is
 * more fun.
 */
export const POOL_STONES: readonly StepSpec[] = (() => {
  const dirX = -0.99;
  const dirZ = 0.14;
  const stones: StepSpec[] = [];
  for (const [i, distance] of [7, 5.25, 3.5, 1.75, 0].entries()) {
    const x = POOL.x + dirX * distance;
    const z = POOL.z + dirZ * distance;
    const y = terrainHeight(x, z);
    stones.push({ id: `moon-pool-stone-${i + 1}`, x, z, y, radius: 0.8, height: STONE_TOP - y });
  }
  return stones;
})();

/** Everything Milo can stand on: the tiers of the towers, then the stepping stones. */
export const STEPS: readonly StepSpec[] = [...HOME_TOWER, ...EAST_TOWER, ...POOL_STONES];

/** Height of a tower's tier or a stepping stone's top at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, [], x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a tier of a tower or a stone. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// Trampolines
// ---------------------------------------------------------------------------

function trampoline(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.3, capHeight: 0.7, bounceSpeed: 12.5 };
}

/** Round trampolines, low enough to step up onto. With the moon pulling so gently, a bounce goes as high as a tree. */
export const TRAMPOLINES: readonly BouncerSpec[] = [
  trampoline("trampoline-home", 10, 59),
  trampoline("trampoline-west", -36, 19),
  trampoline("trampoline-east", 54, 24),
  trampoline("trampoline-north", 24, -38),
];

/** How far above a trampoline's sheet its star hangs: out of reach of even a moon jump, well within a bounce. */
const TRAMPOLINE_STAR_LIFT = 5.4;

/**
 * How high above the ground the two floating stars hover: too high for a jump
 * at home, an easy one here. They teach, without a word, that Milo jumps
 * higher on the moon.
 */
export const FLOAT_HEIGHT = 3.9;

// ---------------------------------------------------------------------------
// Crystals that sing
// ---------------------------------------------------------------------------

/** The arc the singing crystals lie on: open to the south, where Milo comes from. */
export const CHIME_ARC = { x: STATIONS.chimes.x, z: STATIONS.chimes.z + 1.5, radius: 4.5 } as const;

/**
 * Eight flat crystals set into the dust, each singing one note higher than
 * the one to its west and glowing as Milo walks over it.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI - (note * Math.PI) / 7;
  const x = CHIME_ARC.x + Math.cos(angle) * CHIME_ARC.radius;
  const z = CHIME_ARC.z - Math.sin(angle) * CHIME_ARC.radius;
  return { id: `moon-crystal-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.8, note };
});

/** The music box stands on the open side of the arc, so Milo sees the crystals light up behind it as it plays. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CHIME_ARC.x, CHIME_ARC.z + 1.5, 0, "By the singing crystals.");

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands on the moon and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(x: number, z: number, radius: number, yaw: number): LandmarkSpec {
  return { x, z, y: terrainHeight(x, z), yaw, radius };
}

export interface PicnicSpec extends Point3 {
  radius: number;
}

/** Mimi's picnic blanket, with a big round cheese in the middle. It lies beside her, on the flat ground of her clearing. */
export const PICNIC: PicnicSpec = (() => {
  const x = STATIONS.mimi.x + 2.4;
  const z = STATIONS.mimi.z + 0.9;
  return { x, z, y: terrainHeight(x, z), radius: 2 };
})();

/** How far from its middle the cheese on the blanket reaches. */
export const CHEESE_RADIUS = 0.6;

const [flagHill, earthriseHill] = HILLS;

/** The flag on top of Flag Hill, in the middle of the moon. It can be seen from nearly everywhere. */
export const FLAG: LandmarkSpec = landmark(flagHill.x + 1.3, flagHill.z - 0.6, 0.35, 0.5);

export interface TelescopeSpec extends LandmarkSpec {
  /** How high its top end points. */
  height: number;
}

/** Luna's telescope, beside her play mat on the side away from the trails. */
export const TELESCOPE: TelescopeSpec = { ...landmark(STATIONS.luna.x - 3.8, STATIONS.luna.z - 3, 0.7, 2.2), height: 2.2 };

/** The little moon buggy, parked between the trails east of Flag Hill. */
export const BUGGY: LandmarkSpec = landmark(27, 4, 1.6, 0.9);

/**
 * The dish and the spoon: a dish that listens to the stars and, beside it, a
 * spoon as tall as a rocket, standing in the dust. Nobody knows how the spoon
 * got to the moon.
 */
export const DISH: LandmarkSpec = landmark(-26.2, 24, 1.5, 0.7);
export const SPOON: LandmarkSpec = landmark(-21.2, 24.8, 0.8, -0.4);

/** A big round moon rock. */
export interface MoonRockSpec extends Point3 {
  id: string;
  radius: number;
  /** How tall it stands. */
  height: number;
  yaw: number;
}

function rock(id: string, x: number, z: number, radius: number, height: number, yaw: number): MoonRockSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, height, yaw };
}

/** Four big moon rocks north of Luna, huddled round a gem. */
export const MOON_ROCKS: readonly MoonRockSpec[] = [
  rock("moon-rock-south-west", -54.4, -11.7, 1.05, 1.9, 0.4),
  rock("moon-rock-south-east", -49.6, -11.9, 0.9, 1.6, 1.9),
  rock("moon-rock-north-east", -49.8, -16.5, 1.1, 2.1, 3.1),
  rock("moon-rock-north-west", -54.2, -16.2, 0.85, 1.5, 4.4),
];

/** The middle of the four moon rocks. */
const ROCKS_MIDDLE: Point2 = { x: -52, z: -14 };

/** A ring of tall standing stones west of the Big Crater, round a star. */
export const STONE_RING = { x: -44, z: -26, radius: 3.4, stones: 6, turn: 0.3 } as const;

/** Six stones taller than Milo's rocket is wide, set in a ring long ago. */
export const STANDING_STONES: readonly MoonRockSpec[] = Array.from({ length: STONE_RING.stones }, (_, i) => {
  const angle = STONE_RING.turn + (i / STONE_RING.stones) * Math.PI * 2;
  const x = STONE_RING.x + Math.cos(angle) * STONE_RING.radius;
  const z = STONE_RING.z + Math.sin(angle) * STONE_RING.radius;
  // No two are quite the same height.
  return rock(`standing-stone-${i + 1}`, x, z, 0.6, 2.7 + ((i * 5) % 4) * 0.2, -angle);
});

/** A crystal as tall as a house. */
export interface GiantCrystalSpec extends Point3 {
  id: string;
  radius: number;
  height: number;
  yaw: number;
  /** Which of the crystal colours it glows in. */
  tint: number;
}

/** The garden of giant crystals, north-east of Nova, at the end of the trail. */
export const GARDEN = { x: 46, z: -46, radius: 3.4, crystals: 5 } as const;

/**
 * Five giant crystals round a star. They stand evenly round the garden, with
 * the widest gap where the trail arrives, so the way in is plain to see.
 */
export const GIANT_CRYSTALS: readonly GiantCrystalSpec[] = (() => {
  const trailEnd = PATHS[10][PATHS[10].length - 1];
  const wayIn = Math.atan2(trailEnd.z - GARDEN.z, trailEnd.x - GARDEN.x);
  return Array.from({ length: GARDEN.crystals }, (_, i) => {
    const angle = wayIn + ((i + 0.5) / GARDEN.crystals) * Math.PI * 2;
    const x = GARDEN.x + Math.cos(angle) * GARDEN.radius;
    const z = GARDEN.z + Math.sin(angle) * GARDEN.radius;
    return { id: `giant-crystal-${i + 1}`, x, z, y: terrainHeight(x, z), radius: 0.7, height: 3.4 + ((i * 3) % 5) * 0.3, yaw: angle * 1.7, tint: i };
  });
})();

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star high above a trampoline. */
function trampolineStar(id: string, index: number, hint: string): StarSpec {
  const t = TRAMPOLINES[index];
  return { id, x: t.x, z: t.z, y: t.y + t.capHeight + TRAMPOLINE_STAR_LIFT, hint };
}

const towerTop = HOME_TOWER[HOME_TOWER.length - 1];
const middleStone = POOL_STONES[POOL_STONES.length - 1];
const [littleCrater] = CRATERS;

/** The twenty stars of the Stardust Moon. The first one is right in front of Milo's rocket. */
export const STARS: readonly StarSpec[] = [
  star("moon-star-rocket", ...ahead(LANDS, 7), 1.2, "Right in front of Milo's rocket."),
  trampolineStar("moon-star-trampoline", 0, "High above the trampoline by the rocket."),
  star("moon-star-hill", earthriseHill.x, earthriseHill.z, 1.4, "On top of the little hill, near Mimi's picnic."),
  star("moon-star-south-shore", 6, 72, 1.2, "By the sea of stars, past the trampoline near the rocket."),
  star("moon-star-crystals", CHIME_ARC.x, CHIME_ARC.z, 1.2, "In the middle of the singing crystals."),
  star("moon-star-trail", 0.9, 28, FLOAT_HEIGHT, "Floating over the trail. Jump up high!"),
  star("moon-star-tower", towerTop.x, towerTop.z, 1.2, "On top of the moon tower by the rocket. Hop up, up, up!"),
  star("moon-star-little-crater", littleCrater.x, littleCrater.z, FLOAT_HEIGHT, "Floating over a little crater, past the singing crystals."),
  star("moon-star-pool", middleStone.x, middleStone.z, 1.4, "In the middle of the Star Pool. Hop along the stones!"),
  trampolineStar("moon-star-trampoline-east", 2, "High above the trampoline near the Star Pool."),
  star("moon-star-east-shore", 72, 4, 1.2, "By the sea of stars, past Dusty the Sheep."),
  star("moon-star-west-shore", -66, -6, 1.2, "By the sea of stars, past Luna the Cat."),
  star("moon-star-flag", flagHill.x, flagHill.z, 1.4, "On top of Flag Hill, next to the flag."),
  star("moon-star-gate", BIG_CRATER.x, BIG_CRATER.z + BIG_CRATER.crestRadius, 1.2, "In the gap in the Big Crater's wall."),
  star("moon-star-wall", BIG_CRATER.x, BIG_CRATER.z - BIG_CRATER.crestRadius, 1.3, "On top of the Big Crater's wall, at the back."),
  star("moon-star-north-shore", 10, -72, 1.2, "By the sea of stars, far past Cosmo and his crater."),
  star("moon-star-garden", GARDEN.x, GARDEN.z, 1.2, "Among the giant crystals, past Nova."),
  star("moon-star-stones", STONE_RING.x, STONE_RING.z, 1.3, "In the middle of the ring of tall stones."),
  trampolineStar("moon-star-trampoline-west", 1, "High above the trampoline near Luna."),
  trampolineStar("moon-star-trampoline-north", 3, "High above the trampoline near Nova."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

const gemTier = EAST_TOWER[EAST_TOWER.length - 1];

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("moon-gem-rocket", -10.2, 61.7, "Behind Milo's rocket."),
  gem("moon-gem-rocks", ROCKS_MIDDLE.x, ROCKS_MIDDLE.z, "In the middle of the big round moon rocks, near Luna."),
  gem("moon-gem-dish", (DISH.x + SPOON.x) / 2 + 0.1, (DISH.z + SPOON.z) / 2, "Between the dish and the spoon."),
  gem("moon-gem-tower", gemTier.x, gemTier.z, "On top of the moon tower near Dusty."),
  gem("moon-gem-beach", -28, -68, "On the little beach behind the Big Crater."),
  gem("moon-gem-buggy", BUGGY.x + 2.3, BUGGY.z + 1.8, "Behind the moon buggy."),
  gem("moon-gem-picnic", PICNIC.x + 1.6, PICNIC.z + 2.6, "Beside Mimi's picnic blanket."),
  gem("moon-gem-crater", BIG_CRATER.x, BIG_CRATER.z - 8.3, "At the back of the Big Crater, behind Cosmo."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const pad = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/** Six toy rockets waiting on their launch pads. Milo sends each one up among the stars, whenever he likes: nothing counts down. */
export const LAUNCH_PADS: readonly JobSpotSpec[] = [
  pad("moon-rocket-dish", -30.5, 21, "Near the dish and the spoon."),
  pad("moon-rocket-rocks", -45.5, -15, "Next to the big moon rocks."),
  pad("moon-rocket-dusty", 66, 15, "Near Dusty."),
  pad("moon-rocket-mimi", 12, 28, "Near Mimi."),
  pad("moon-rocket-hill", 25, 44, "At the foot of the little hill."),
  pad("moon-rocket-stones", -37, -23.5, "Beside the ring of tall stones."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type MoonNpcId = Exclude<StationId, "home" | "chimes" | "mimi">;

/** A friend who hosts a game stands at the back of their play mat, looking across it. */
function host(id: MoonNpcId, name: string, species: Species): NpcSpec {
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

/** Mimi waits where the trail reaches her clearing, with her picnic blanket beside her. */
const MIMI: NpcSpec = (() => {
  const x = STATIONS.mimi.x - 1.3;
  const z = STATIONS.mimi.z - 0.5;
  const trailEnd = PATHS[6][PATHS[6].length - 1];
  return {
    id: "mimi",
    name: "Mimi the Mouse",
    species: "mouse",
    x,
    z,
    y: terrainHeight(x, z),
    yaw: Math.atan2(trailEnd.x - x, trailEnd.z - z),
  };
})();

/** The five moon friends. All but Mimi stand behind a play mat. */
export const NPCS: readonly NpcSpec[] = [
  MIMI,
  host("luna", "Luna the Cat", "cat"),
  host("cosmo", "Cosmo the Dog", "dog"),
  host("nova", "Nova the Cow", "cow"),
  host("dusty", "Dusty the Sheep", "sheep"),
];

function mouse(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** A place on the picnic blanket for each little mouse, all round the cheese. */
export const PICNIC_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.5 + (i * Math.PI * 2) / 5;
  return { x: PICNIC.x + Math.cos(angle) * 1.25, z: PICNIC.z + Math.sin(angle) * 1.25 };
});

/** Mimi's five little mice, who wandered off in five directions. */
export const MICE: readonly LittleOneSpec[] = [
  mouse("nibble", "Nibble", BIG_CRATER.x + 6.6, BIG_CRATER.z + 3.2),
  mouse("squeak", "Squeak", STATIONS.chimes.x + 7.4, STATIONS.chimes.z - 3),
  mouse("whisker", "Whisker", 47.5, 22),
  mouse("crumb", "Crumb", GARDEN.x + 3, GARDEN.z - 2),
  mouse("cheddar", "Cheddar", -12, 68),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon
// ---------------------------------------------------------------------------

/** Milo's house here is a little rocket, standing on its three legs. */
export const HOME: HomeSpec = {
  x: -6.5,
  z: 61,
  y: terrainHeight(-6.5, 61),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 61),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 54.6, y: terrainHeight(2.6, 54.6) };

/** The balloon lands on the left, a little way ahead of the rocket. */
export const BALLOON: BalloonSpec = { x: -7, z: 52, y: terrainHeight(-7, 52), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where rocks, spires and little craters must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: PICNIC.x, z: PICNIC.z, radius: PICNIC.radius + 1.6 },
    { x: POOL.x, z: POOL.z, radius: POOL.radius + POOL.bank + 1 },
    // Only the tall stones stand here, so the ring reads as a ring.
    { x: STONE_RING.x, z: STONE_RING.z, radius: STONE_RING.radius + 2.6 },
    { x: ROCKS_MIDDLE.x, z: ROCKS_MIDDLE.z, radius: 4.8 },
    { x: GARDEN.x, z: GARDEN.z, radius: GARDEN.radius + 1 },
    // The whole floor of the Big Crater stays bare, for Cosmo's game and for running about in.
    { x: BIG_CRATER.x, z: BIG_CRATER.z, radius: BIG_CRATER.floorRadius + 1 },
  ];
  // The gap in the Big Crater's wall stays open, from the plain outside to the floor inside.
  for (let out = BIG_CRATER.floorRadius; out <= BIG_CRATER.footRadius; out += 3) {
    zones.push({ x: BIG_CRATER.x, z: BIG_CRATER.z + out, radius: 4.6 });
  }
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
  for (const little of MICE) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  // Every toy rocket has open ground all round it, and open sky above.
  for (const p of LAUNCH_PADS) zones.push({ x: p.x, z: p.z, radius: 3.8 });
  // Open ground around everything Milo jumps on, so a child can see the way up.
  for (const t of TRAMPOLINES) zones.push({ x: t.x, z: t.z, radius: 4.6 });
  for (const [base] of TOWERS) zones.push({ x: base.x, z: base.z, radius: base.radius + 2.2 });
  for (const thing of [DISH, SPOON, BUGGY, TELESCOPE, FLAG]) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 1.5 });
  for (const b of MOON_ROCKS) zones.push({ x: b.x, z: b.z, radius: b.radius + 1.4 });
  for (const c of GIANT_CRYSTALS) zones.push({ x: c.x, z: c.z, radius: c.radius + 1.5 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  // The little craters stay as the terrain shaped them: nothing stands in one or on its rim.
  for (const c of CRATERS) zones.push({ x: c.x, z: c.z, radius: c.radius + 1 });
  return zones;
}
