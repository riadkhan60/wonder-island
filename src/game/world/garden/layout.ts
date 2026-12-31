/**
 * Everything hand-placed in Dewdrop Garden, resolved against the terrain:
 * Milo's teapot, Lacey's leaf house and the fluff nest, the flowerpot
 * village, the pots to climb and to land on, the watering can, the fallen
 * apple, the lily pads and the silk bridge, the landing leaves, the giant
 * dewdrop, the six drooping seedlings, the stars, the gems, the singing
 * toadstools, the friends and Lacey's five buglets.
 */
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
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
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import {
  APPLE as APPLE_SITE,
  BALLOON as BALLOON_SITE,
  CAKE_TABLE,
  DEWDROP,
  DEW_LEAVES,
  DRUM,
  FLUFF_NEST as NEST_SITE,
  FRIEND_SPOTS,
  GAME_GROUNDS,
  HILL,
  ISLET,
  LEAF_HOUSE as LEAF_HOUSE_SITE,
  LEAF_RADIUS,
  LEAF_SPOTS,
  PAD_LINE,
  PAINTING,
  PATCH,
  PATHS,
  POND,
  POT_HOUSES as POT_HOUSE_SITES,
  POT_HOUSE_RADIUS,
  POT_STAIR,
  SIGNPOST as SIGNPOST_SITE,
  SILK_BRIDGE,
  SPAWN,
  TALL_POTS,
  TEAPOT,
  TOADSTOOLS,
  WATERING_CAN as CAN_SITE,
} from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands in the garden and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
  /** How tall it stands. */
  height: number;
}

function landmark(site: Point2 & { radius: number }, yaw: number, height: number): LandmarkSpec {
  return { x: site.x, z: site.z, y: terrainHeight(site.x, site.z), yaw, radius: site.radius, height };
}

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** Lacey's house, folded out of one big leaf, its door towards the nest. */
export const LEAF_HOUSE: LandmarkSpec = landmark(LEAF_HOUSE_SITE, facing(LEAF_HOUSE_SITE, NEST_SITE), 4.6);

/** The nest of dandelion fluff where the buglets sleep, and a bed in it for each. */
export const FLUFF_NEST = NEST_SITE;
export const BUGLET_BEDS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: FLUFF_NEST.x + Math.cos(angle), z: FLUFF_NEST.z + Math.sin(angle) };
});

/** The three pot houses of the village: flowerpots upside down, with a door in the side. */
export const POT_HOUSES: readonly LandmarkSpec[] = POT_HOUSE_SITES.map((p) => landmark({ ...p, radius: POT_HOUSE_RADIUS }, p.yaw, 4.8));

/** The watering can, its spout towards the village, and the fallen apple with its leaf still on. */
export const WATERING_CAN: LandmarkSpec = landmark(CAN_SITE, -0.9, 5.6);
export const APPLE: LandmarkSpec = landmark(APPLE_SITE, 0.6, 5.4);

/** Everything big and solid that is not climbed on. */
export const LANDMARKS: readonly LandmarkSpec[] = [LEAF_HOUSE, ...POT_HOUSES, WATERING_CAN, APPLE];

/** The leaves marked for landing, lying flat on the grass, turned each its own way. */
export interface LandingLeaf extends Point3 {
  id: string;
  yaw: number;
  radius: number;
}

export const LANDING_LEAVES: readonly LandingLeaf[] = LEAF_SPOTS.map((spot, i) => ({
  id: `garden-leaf-${spot.id}`,
  x: spot.x,
  z: spot.z,
  y: terrainHeight(spot.x, spot.z),
  yaw: i * 2.1 + 0.4,
  radius: LEAF_RADIUS,
}));

// ---------------------------------------------------------------------------
// Things to climb, hop across, bounce on and walk over
// ---------------------------------------------------------------------------

/** How far a lily pad reaches, and how high its top lies over the water. */
export const PAD_RADIUS = 1.35;
export const PAD_TOP = 0.16;
const PAD_COUNT = 6;

/** A point a share `t` of the way along a line. */
function pointAlong(line: readonly Point2[], t: number): Point2 {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.z - line[i].z));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const share = Math.min(1, left / lengths[i]);
      return { x: line[i].x + (line[i + 1].x - line[i].x) * share, z: line[i].z + (line[i + 1].z - line[i].z) * share };
    }
    left -= lengths[i];
  }
  return line[line.length - 1];
}

/** Six lily pads from the south shore towards the islet, each a hop from the one before. */
export const LILY_PADS: readonly StepSpec[] = Array.from({ length: PAD_COUNT }, (_, i) => {
  const spot = pointAlong(PAD_LINE.points, 0.12 + (0.86 * i) / (PAD_COUNT - 1));
  const y = terrainHeight(spot.x, spot.z);
  return { id: `garden-pad-${i + 1}`, x: spot.x, z: spot.z, y, radius: PAD_RADIUS, height: PAD_TOP - y };
});

/** The four pots of the stair by the village, lowest first. */
export const STAIR_POTS: readonly StepSpec[] = POT_STAIR.map((p, i) => ({
  id: `garden-pot-${i + 1}`,
  x: p.x,
  z: p.z,
  y: terrainHeight(p.x, p.z),
  radius: p.radius,
  height: p.height,
}));

/** The three tall pots standing alone. Shimmer is the way up; hopping off them is the way down. */
export const LANDING_POTS: readonly StepSpec[] = TALL_POTS.map((p) => ({
  id: `garden-tall-pot-${p.id}`,
  x: p.x,
  z: p.z,
  y: terrainHeight(p.x, p.z),
  radius: p.radius,
  height: p.height,
  ride: "flying",
}));

export const STEPS: readonly StepSpec[] = [...STAIR_POTS, ...LILY_PADS, ...LANDING_POTS];

/** The spider-silk bridge, hung with dew, over the stream: only a bridge, and it carries everyone. */
export const BRIDGES: readonly BridgeSpec[] = [
  {
    id: "garden-silk-bridge",
    x: SILK_BRIDGE.x,
    z: SILK_BRIDGE.z,
    dirX: 0,
    dirZ: 1,
    yaw: 0,
    length: SILK_BRIDGE.length,
    width: SILK_BRIDGE.width,
    startHeight: terrainHeight(SILK_BRIDGE.x, SILK_BRIDGE.z - SILK_BRIDGE.length / 2),
    endHeight: terrainHeight(SILK_BRIDGE.x, SILK_BRIDGE.z + SILK_BRIDGE.length / 2),
    arch: 0.7,
  },
];

/** Height of a pad, a pot or the bridge's deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A giant dewdrop resting on a leaf, that wobbles and sends Milo up. */
export const DEWDROPS: readonly BouncerSpec[] = [
  { id: "garden-dewdrop", x: DEWDROP.x, z: DEWDROP.z, y: terrainHeight(DEWDROP.x, DEWDROP.z), capRadius: 1.4, capHeight: 0.8, bounceSpeed: 12.5 },
];
/** How far above the dewdrop its star hangs: out of reach of a jump, right in the way of a bounce. */
const DEWDROP_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing toadstools
// ---------------------------------------------------------------------------

/**
 * Eight little toadstools on an arc open to the south, where Milo comes
 * from: lowest note on his left as he faces them. Their caps are flat enough
 * to step onto.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI + (note * Math.PI) / 7;
  const x = TOADSTOOLS.x + Math.cos(angle) * TOADSTOOLS.radius;
  const z = TOADSTOOLS.z + Math.sin(angle) * TOADSTOOLS.radius;
  return { id: `garden-toadstool-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, TOADSTOOLS.x, TOADSTOOLS.z + 1.5, 0, "In the ring of toadstools, under the mossy hill.");

// ---------------------------------------------------------------------------
// Milo's teapot, the signpost and the balloon
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = { x: TEAPOT.x, z: TEAPOT.z, y: terrainHeight(TEAPOT.x, TEAPOT.z), yaw: facing(TEAPOT, SPAWN), radius: TEAPOT.radius };
export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `garden-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** A star on top of a tall pot, out of reach of any jump: Shimmer is the way up to it. */
function potStar(id: string, hint: string): StarSpec {
  const pot = LANDING_POTS.find((p) => p.id === `garden-tall-pot-${id}`)!;
  return { ...star(`pot-${id}`, pot.x, pot.z, hint), ride: "flying" };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.75;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, hint);
}

const dewdrop = DEWDROPS[0];
const topPot = STAIR_POTS[STAIR_POTS.length - 1];
const middlePad = LILY_PADS[2];

/** The twenty stars of the garden. The first waits a few steps up the paving stones from where Milo starts. */
export const STARS: readonly StarSpec[] = [
  star("path", 0, 52, "Along the paving stones from Milo's teapot."),
  {
    id: "garden-star-dewdrop",
    x: dewdrop.x,
    z: dewdrop.z,
    y: dewdrop.y + dewdrop.capHeight + DEWDROP_STAR_LIFT,
    hint: "High above the giant dewdrop. Bounce!",
  },
  star("pot-stair", topPot.x, topPot.z, "On the top pot of the four. Hop up!"),
  star("pads", middlePad.x, middlePad.z, "On a lily pad, out on the pond."),
  star("islet", ISLET.x - 2, ISLET.z, "On the mossy islet in the pond."),
  star("patch", -57, 26, "Behind Anton's vegetable patch."),
  star("hill", HILL.x, HILL.z, "On top of the mossy hill."),
  star("toadstools", TOADSTOOLS.x, TOADSTOOLS.z, "In the middle of the toadstool ring."),
  star("silk-bridge", SILK_BRIDGE.x, SILK_BRIDGE.z + 4, "On the silk bridge over the stream."),
  star("apple", 59, -20, "Behind the fallen apple."),
  star("watering-can", 61, -1, "Near the giant watering can."),
  star("village", 57, 34, "Behind the flowerpot village."),
  potStar("east", "On the tall pot by the giant watering can. Fly with Shimmer!"),
  potStar("west", "On the tall pot past the vegetable patch. Fly with Shimmer!"),
  potStar("north", "On the tall pot past the pond. Fly with Shimmer!"),
  star("far-bank", -26, -66, "Over the pond, on the far bank."),
  star("drum", 25, -64, "Behind Griff's leaf drum."),
  edgeStar("sea-w", 206, "By the sea, behind Ember the Firefly."),
  edgeStar("sea-se", 45, "By the sea, near the flowerpot village."),
  edgeStar("sea-sw", 130, "By the sea, far past Milo's teapot."),
];

// ---------------------------------------------------------------------------
// Gems and the helping job
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `garden-gem-${id}`, x, z, hint);

/** A spot straight out from the back of something with a front, `gap` beyond it. */
function behind(thing: Point2 & { yaw: number; radius: number }, gap: number): Point2 {
  const out = thing.radius + gap;
  return { x: thing.x - Math.sin(thing.yaw) * out, z: thing.z - Math.cos(thing.yaw) * out };
}

const teapotBack = behind(HOME, 1.6);
const leafBack = behind(LEAF_HOUSE, 1.6);
const potBack = behind(POT_HOUSES[0], 1.6);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("teapot", teapotBack.x, teapotBack.z, "Behind Milo's teapot."),
  gem("leaf-house", leafBack.x, leafBack.z, "Behind Lacey's leaf house."),
  gem("pot-house", potBack.x, potBack.z + 2, "Behind a flowerpot house in the village."),
  gem("watering-can", 57, 13.5, "Behind the giant watering can."),
  gem("apple", 47.5, -18, "Beside the fallen apple."),
  gem("patch", -53.5, 15, "At the corner of the vegetable patch."),
  gem("toadstools", -51, -17, "Behind the toadstool ring."),
  gem("islet", ISLET.x + 2.2, ISLET.z - 0.6, "On the mossy islet, beside the star."),
];

/** The six seedlings that droop and want a twig to lean on: Milo's helping job here. */
export const SEEDLINGS: readonly JobSpotSpec[] = [
  jobSpot(terrainHeight, "garden-seedling-1", -18.5, 57, "Past Milo's teapot."),
  jobSpot(terrainHeight, "garden-seedling-2", -28, 44, "Between the vegetable patch and Milo's teapot."),
  jobSpot(terrainHeight, "garden-seedling-3", 45, 14, "Between the pots and the watering can."),
  jobSpot(terrainHeight, "garden-seedling-4", 44, -13, "Near the fallen apple."),
  jobSpot(terrainHeight, "garden-seedling-5", -52, -23, "Behind the toadstools, in the shade."),
  jobSpot(terrainHeight, "garden-seedling-6", 25, -49, "Between the pond and Griff's drum."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SPOTS, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SPOTS[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends of the garden, each looking at where Milo walks up. Lacey waits by her nest; the others by their games. */
export const NPCS: readonly NpcSpec[] = [
  friend("lacey", "Lacey the Ladybug", "ladybird", PATHS[0][2]),
  friend("darcy", "Darcy the Dragonfly", "dragonfly", PATHS[0][2]),
  friend("anton", "Anton the Ant", "ant", { x: -14, z: 28 }),
  friend("ember", "Ember the Firefly", "firefly", PATHS[4][2]),
  friend("bert", "Bert the Beetle", "beetle", PATHS[2][2]),
  friend("barnaby", "Barnaby the Bee", "bee", PATHS[5][1]),
  friend("griff", "Griff the Grasshopper", "grasshopper", PATHS[7][0]),
];

function buglet(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Lacey's five buglets, who wandered off among the stems in five directions. */
export const BUGLETS: readonly LittleOneSpec[] = [
  buglet("fleck", "Fleck", -30, 55),
  buglet("freckle", "Freckle", -66, -18),
  buglet("smudge", "Smudge", 65, -30),
  buglet("pippin", "Pippin", 3, -73),
  buglet("polka", "Polka", 39, 53),
];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where stems, blades and pebbles must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: TOADSTOOLS.x, z: TOADSTOOLS.z, radius: TOADSTOOLS.radius + 2.5 },
    { x: FLUFF_NEST.x, z: FLUFF_NEST.z, radius: FLUFF_NEST.radius + 1.6 },
    // Nothing but reeds grows in the pond, and only moss on the hill's top.
    { x: POND.x, z: POND.z, radius: POND.radius + POND.shore },
    { x: HILL.x, z: HILL.z, radius: HILL.radius * 0.6 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  // The vegetable patch, and the ground of every other game with room for a camera to look on from the south.
  const { west, east, north, south } = PATCH.ground;
  for (let i = 0; i <= 7; i++) for (let j = 0; j <= 7; j++) zones.push({ x: west + ((east - west) * i) / 7, z: north + ((south - north) * j) / 7, radius: 3.4 });
  for (const g of GAME_GROUNDS) zones.push({ x: g.x, z: g.z, radius: g.radius + 1 }, { x: g.x, z: g.z + g.radius + 2, radius: g.radius * 0.8 });
  for (const bridge of BRIDGES) {
    for (let s = -bridge.length / 2; s <= bridge.length / 2; s += 2) zones.push({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s, radius: bridge.width / 2 + 2 });
  }
  for (const leaf of LANDING_LEAVES) zones.push({ x: leaf.x, z: leaf.z, radius: leaf.radius + 2.6 });
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.6 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of BUGLETS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const s of SEEDLINGS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const d of DEWDROPS) zones.push({ x: d.x, z: d.z, radius: d.capRadius + 3.3 });
  for (const s of [...STAIR_POTS, ...LANDING_POTS]) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.4 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of LANDMARKS) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  return zones;
}

/** Where the games' own things stand when nobody plays: the painting board, the cake table, the dew leaves' stalk and the drum. */
export const GAME_THINGS = {
  board: { x: PAINTING.x, z: PAINTING.z, radius: 0.6 },
  table: { x: CAKE_TABLE.x, z: CAKE_TABLE.z, radius: 2 },
  dew: { x: DEW_LEAVES.x, z: DEW_LEAVES.z, radius: 0.8 },
  drum: { x: DRUM.x, z: DRUM.z, radius: 1.5 },
} as const;

/** The tight skin of Griff's leaf drum sends Milo up as well, only half as high as the dewdrop, and booms. */
export const LEAF_DRUM: BouncerSpec = {
  id: "garden-leaf-drum",
  x: DRUM.x,
  z: DRUM.z,
  y: terrainHeight(DRUM.x, DRUM.z),
  capRadius: GAME_THINGS.drum.radius,
  capHeight: 0.95,
  bounceSpeed: 9.5,
};
