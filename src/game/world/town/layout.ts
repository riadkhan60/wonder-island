/**
 * Everything hand-placed in Builder's Town, resolved against the terrain: the
 * six half-built houses and the doors to paint, the digger shed, Bea's lodge
 * and the kits' nest, the fountain, the tower crane, the weighbridge, the
 * barrel ramp, the truck and the sand pile in the quarry, the two bridges
 * over the stream, the brick stacks to climb and the cushion to bounce on,
 * Milo's site hut, the stars, the gems, the singing pipes, the friends and
 * Bea's five kits.
 */
import { ahead } from "../looking";
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
import type {
  BalloonSpec,
  BouncerSpec,
  BridgeSpec,
  ChimeSpec,
  ClearZone,
  FenceRun,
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
  BALLOON as BALLOON_SITE,
  BRICK_STACKS,
  CRANE_PLOT,
  CUSHION,
  DIGGER_BAY,
  DIGGER_BAY_GROUND,
  DIGGER_SHED as SHED_SITE,
  FOUNTAIN as FOUNTAIN_SITE,
  FRIEND_SPOTS,
  HOUSE_PLOTS,
  HOUSE_RADIUS,
  HUT,
  KIT_NEST as NEST_SITE,
  LODGE as LODGE_SITE,
  LANDS,
  MUSIC_CORNER,
  NEW_ROAD,
  PATHS,
  PAVED,
  PIPE_YARD,
  POND,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SIGNPOST as SIGNPOST_SITE,
  SPAWN,
  SQUARE,
  STREET,
  STREETS,
} from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

/** A street and the level verge either side of it, kept clear of everything that stands. */
const CLEAR = STREET.halfWidth + STREET.verge;

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands on the island and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(x: number, z: number, radius: number, yaw: number): LandmarkSpec {
  return { x, z, y: terrainHeight(x, z), yaw, radius };
}

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** One of the six half-built houses. */
export interface HouseSpec extends LandmarkSpec {
  id: string;
}

/** The six houses, from the west end of the row: each faces the cross street, the way its door opens. */
export const HOUSES: readonly HouseSpec[] = HOUSE_PLOTS.map((plot, i) => ({
  ...landmark(plot.x, plot.z, HOUSE_RADIUS, plot.yaw),
  id: `town-house-${i + 1}`,
}));

/**
 * How far each door to paint stands in front of the middle of its house:
 * on the porch, a step out from the front wall, so Milo can walk right up to
 * it without bumping into the house.
 */
const DOOR_OUT = 5;

const DOOR_HINTS = [
  "At the last house of the row, past Digby.",
  "At the house by the main street, near Digby.",
  "At the house by the main street, near Wilf.",
  "At the middle house of three, near Nell the Pelican.",
  "At the house beside the brick stacks.",
  "At the house that stands alone, near Hazel.",
];

/**
 * Milo's helping job here: a new front door for each house, still bare wood,
 * waiting on its porch for its paint. It lies along the porch, pointing at
 * the house and the hole it will be hung in.
 */
export const DOORS: readonly JobSpotSpec[] = HOUSES.map((house, i) => ({
  ...jobSpot(
    terrainHeight,
    `town-door-${i + 1}`,
    house.x + Math.sin(house.yaw) * DOOR_OUT,
    house.z + Math.cos(house.yaw) * DOOR_OUT,
    DOOR_HINTS[i],
  ),
  turn: house.yaw,
}));

/** The digger's shed, its big door open onto the bay where the digger waits. */
export const DIGGER_SHED: LandmarkSpec = landmark(SHED_SITE.x, SHED_SITE.z, SHED_SITE.radius, facing(SHED_SITE, { x: DIGGER_BAY.x, z: SHED_SITE.z }));

/** Bea's lodge of sticks and mud on the bank of her pond, its door towards the kits' nest. */
export const LODGE: LandmarkSpec = landmark(LODGE_SITE.x, LODGE_SITE.z, LODGE_SITE.radius, facing(LODGE_SITE, NEST_SITE));

/** The kits' nest of reeds by the lodge's door, where Bea's kits curl up once they are all home. */
export const KIT_NEST = NEST_SITE;

/** A bed in the nest for each kit, in a ring. */
export const KIT_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: KIT_NEST.x + Math.cos(angle) * 1, z: KIT_NEST.z + Math.sin(angle) * 1 };
});

/** The fountain at the north end of the square. */
export const FOUNTAIN: LandmarkSpec = landmark(FOUNTAIN_SITE.x, FOUNTAIN_SITE.z, FOUNTAIN_SITE.radius, 0);

/** The tower crane's mast on the building plot, its jib pointing over the line its hook stops along. */
export interface CraneSpec extends LandmarkSpec {
  /** How tall the mast stands. */
  height: number;
}

export const CRANE: CraneSpec = {
  ...landmark(CRANE_PLOT.mast.x, CRANE_PLOT.mast.z, 1.1, facing(CRANE_PLOT.mast, CRANE_PLOT.line)),
  height: 9,
};

/** The weighbridge's big balance in the middle of its yard. */
export const SCALE: LandmarkSpec = landmark(SCALE_YARD.scale.x, SCALE_YARD.scale.z, 2.5, 0);

/** The barrel ramp: it runs down from where the barrel waits, the way the barrel rolls. */
export const RAMP: LandmarkSpec = landmark(
  RAMP_RUN.x + (Math.sin(RAMP_RUN.yaw) * RAMP_RUN.foot) / 2,
  RAMP_RUN.z + (Math.cos(RAMP_RUN.yaw) * RAMP_RUN.foot) / 2,
  1.6,
  RAMP_RUN.yaw,
);

/** The truck in the quarry, waiting for the digger to fill it. */
export const TRUCK: LandmarkSpec = landmark(QUARRY.truck.x, QUARRY.truck.z, 2.2, QUARRY.truck.yaw);

/** The heap of sand in the quarry that the digger scoops from. */
export const SAND_PILE: LandmarkSpec = landmark(QUARRY.pile.x, QUARRY.pile.z, 2.5, 0);

/**
 * The pipes that lie in Wilf's yard between games: the first round's yard,
 * three tiles by two about the yard's middle, with its tap off its west edge
 * and its outlet off its east edge. Milo walks over them; the digger keeps
 * off them.
 */
export const YARD_PIPES: LandmarkSpec = landmark(PIPE_YARD.x, PIPE_YARD.z, 3, 0);

/** Where the new road ends, far up it to the north. */
const ROAD_END = NEW_ROAD.z - NEW_ROAD.length;

/**
 * Fences down both sides of the new road, half a metre out from its paving,
 * from ten metres up it to its far end. Past the first ditch the digger can
 * only go on along the road, so it crosses each ditch on a plank, and never
 * round it.
 */
export const ROAD_FENCES: readonly FenceRun[] = [-1, 1].map((side) => {
  const x = NEW_ROAD.x + side * (NEW_ROAD.halfWidth + 0.5);
  return { ax: x, az: NEW_ROAD.z - 10, bx: x, bz: ROAD_END };
});

/**
 * Bollards across the far end of the new road, from fence to fence: the
 * digger cannot get through them to come round to the ditches from beyond,
 * but Milo walks out between them, to the star at the end of the road.
 */
export const ROAD_BOLLARDS: readonly { x: number; z: number; radius: number }[] = [-1.5, -0.5, 0.5, 1.5].map((place) => ({
  x: NEW_ROAD.x + place * 1.6,
  z: ROAD_END,
  radius: 0.2,
}));

// ---------------------------------------------------------------------------
// Things to climb, bounce on and walk over
// ---------------------------------------------------------------------------

/** How far each brick stack reaches from its middle. */
const BRICK_STACK = 0.95;

function brickStack(n: number, z: number, height: number): StepSpec {
  return { id: `town-bricks-${n}`, x: BRICK_STACKS.x, z, y: terrainHeight(BRICK_STACKS.x, z), radius: BRICK_STACK, height };
}

/**
 * Three stacks of bricks side by side, beside the last house on the row:
 * the lowest nearest the street, where Milo comes from, so each is a hop up
 * from the one before.
 */
export const STEPS: readonly StepSpec[] = [
  brickStack(1, BRICK_STACKS.z + 2, 0.6),
  brickStack(2, BRICK_STACKS.z, 1.2),
  brickStack(3, BRICK_STACKS.z - 2, 1.8),
];

/**
 * A bridge straight across the stream, north to south. Its deck starts and
 * ends at the height of the bank (the shared bridge code lifts every deck a
 * hair above what it is given, so it never flickers against the ground).
 */
function streamBridge(id: string, x: number, z: number, length: number, width: number, arch: number): BridgeSpec {
  return {
    id,
    x,
    z,
    dirX: 0,
    dirZ: 1,
    yaw: 0,
    length,
    width,
    startHeight: terrainHeight(x, z - length / 2),
    endHeight: terrainHeight(x, z + length / 2),
    arch,
  };
}

/**
 * The two ways over the stream: a humped wooden footbridge carrying the path
 * from the square to the music corner, and a flat road bridge carrying the
 * street, wide enough for the digger.
 */
export const BRIDGES: readonly BridgeSpec[] = [
  streamBridge("town-footbridge", 12, -41, 16, 2.2, 0.6),
  streamBridge("town-road-bridge", 34, -47, 18, 2 * STREET.halfWidth, 0.3),
];

/** Height of a brick stack or a bridge deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A big soft cushion of the kind the builders lay down under their work, springy enough to bounce on. */
export const CUSHIONS: readonly BouncerSpec[] = [
  {
    id: "town-cushion",
    x: CUSHION.x,
    z: CUSHION.z,
    y: terrainHeight(CUSHION.x, CUSHION.z),
    capRadius: 1.3,
    capHeight: 0.55,
    bounceSpeed: 12.5,
  },
];

/** How far above the cushion its star hangs: out of reach of a jump, right in the way of a bounce. */
const CUSHION_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing pipes
// ---------------------------------------------------------------------------

/** The arc the pipe tops stand on: open to the south, towards the bridges, where Milo comes from. */
export const PIPE_ARC = MUSIC_CORNER;

/**
 * Eight pipe tops poking up out of the grass, from the west end of the arc
 * round through the north to its east end: lowest note on Milo's left as he
 * faces them. Stepping onto a pipe's cap makes it sing.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI + (note * Math.PI) / 7;
  const x = PIPE_ARC.x + Math.cos(angle) * PIPE_ARC.radius;
  const z = PIPE_ARC.z + Math.sin(angle) * PIPE_ARC.radius;
  return { id: `town-pipe-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

/** The music box stands on the open side of the arc, facing the bridges. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, PIPE_ARC.x, PIPE_ARC.z + 1.5, 0, "By the singing pipes, over the stream.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id: `town-star-${id}`, x, z, y: supportHeight(x, z) + hover, hint };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.75;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, 1.2, hint);
}

const cushion = CUSHIONS[0];
const topStack = STEPS[STEPS.length - 1];

/** The twenty stars of the town. The first waits a few steps up the main street from where Milo starts. */
export const STARS: readonly StarSpec[] = [
  star("street", ...ahead(LANDS, 8), 1.2, "Up the main street from Milo's hut."),
  {
    id: "town-star-cushion",
    x: cushion.x,
    z: cushion.z,
    y: cushion.y + cushion.capHeight + CUSHION_STAR_LIFT,
    hint: "High above the bouncy cushion. Bounce!",
  },
  star("bricks", topStack.x, topStack.z, 1.2, "On top of the brick stacks. Hop up!"),
  star("fountain", -5.5, -13, 1.2, "Beside the fountain in the town square."),
  star("pipes", PIPE_ARC.x, PIPE_ARC.z, 1.2, "In the middle of the singing pipes."),
  star("footbridge", 12, -45, 1.2, "On the footbridge over the stream."),
  star("road-bridge", 34, -42.5, 1.2, "On the road bridge over the stream."),
  star("pond", -10, -49, 1.2, "On the far side of Bea's pond."),
  star("hill", QUARRY.hill.x, QUARRY.hill.z, 1.2, "On top of the sand hill by the quarry."),
  star("crane", 44, -17.5, 1.2, "Behind the tall crane."),
  star("new-road", 56, -38, 1.2, "At the far end of the new road."),
  star("ramp", -54, 44, 1.2, "Behind the barrel ramp."),
  star("cross-west", -48, 26, 1.2, "At the end of the cross street, near the barrel ramp."),
  star("weighbridge", 27, 58, 1.2, "Near the weighbridge, on the grass."),
  star("stream", 64, -50, 1.2, "By the stream, close to the sea."),
  star("meadow", -5, -62, 1.2, "In the far meadow, past Bea's pond."),
  edgeStar("sea-nw", 225, "By the sea, behind the big sand hill."),
  edgeStar("sea-se", 45, "By the sea, near Mabel and Hazel."),
  edgeStar("sea-e", 0, "By the sea, past the tall crane."),
  star("shed", -18, 61, 1.2, "Beside the digger shed, near Milo's hut."),
];

// ---------------------------------------------------------------------------
// Milo's hut and the gems
// ---------------------------------------------------------------------------

/** Milo's house here is the builders' site hut, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: HUT.x,
  z: HUT.z,
  y: terrainHeight(HUT.x, HUT.z),
  yaw: facing(HUT, SPAWN),
  radius: HUT.radius,
};

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `town-gem-${id}`, x, z, hint);

/** A spot straight out from a building's back wall, `gap` beyond it. */
function behind(thing: LandmarkSpec, gap: number): Point2 {
  const out = thing.radius + gap;
  return { x: thing.x - Math.sin(thing.yaw) * out, z: thing.z - Math.cos(thing.yaw) * out };
}

const hutBack = behind(HOME, 1.6);
const shedBack = behind(DIGGER_SHED, 1.6);
const lodgeBack = behind(LODGE, 1.45);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("hut", hutBack.x, hutBack.z, "Behind Milo's hut."),
  gem("shed", shedBack.x, shedBack.z, "Round the back of the digger shed."),
  gem("fountain", 2.5, -16.5, "Behind the fountain on the square."),
  gem("lodge", lodgeBack.x, lodgeBack.z, "Behind Bea's lodge by the pond."),
  gem("footbridge", 8.5, -49.5, "Over the footbridge, on the far bank."),
  gem("weighbridge", 38.5, 51, "Behind the weighbridge."),
  gem("hill", -36, -42, "At the foot of the sand hill."),
  gem("bricks", topStack.x, topStack.z - 4.5, "Behind the brick stacks."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SPOTS, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SPOTS[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** Where a friend beside the cross street looks: straight at the street. */
const crossStreet = (x: number): Point2 => ({ x, z: STREETS[1][0].z });

/**
 * The seven friends of the town. None of them has a play mat: their games
 * are played out in the town, with the digger, the crane, planks, the
 * weighbridge, barrels and pipes. Bea waits by her lodge for her kits, at the
 * end of the path from the square; each of the others stands beside the
 * ground of their game, looking at the street Milo walks up.
 */
export const NPCS: readonly NpcSpec[] = [
  friend("bea", "Bea the Beaver", "beaver", PATHS[0][0]),
  friend("digby", "Digby the Badger", "badger", crossStreet(FRIEND_SPOTS.digby.x)),
  friend("nell", "Nell the Pelican", "pelican", crossStreet(FRIEND_SPOTS.nell.x)),
  friend("hazel", "Hazel the Woodpecker", "woodpecker", crossStreet(45)),
  friend("mabel", "Mabel the Pig", "pig", STREETS[3][1]),
  friend("sprout", "Sprout the Hamster", "hamster", STREETS[3][0]),
  friend("wilf", "Wilf the Mole", "mole", STREETS[0][1]),
];

function kit(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Bea's five kits, who wandered off in five directions to watch the builders. */
export const KITS: readonly LittleOneSpec[] = [
  kit("birch", "Birch", -29, 61),
  kit("willow", "Willow", -58, -8),
  kit("rowan", "Rowan", 44, -66),
  kit("alder", "Alder", 66, -20),
  kit("acorn", "Acorn", 40, 58),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };

/** The balloon comes down across the main street from the hut, a little way ahead. */
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees, bushes, rocks and the builders' clutter must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: KIT_NEST.x, z: KIT_NEST.z, radius: KIT_NEST.radius + 1.2 },
    // Bea's pond and its shore, and the sand hill: nothing grows on sand or in water.
    { x: POND.x, z: POND.z, radius: POND.radius + POND.shore + 1 },
    { x: QUARRY.hill.x, z: QUARRY.hill.z, radius: QUARRY.hill.radius },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  // Every street, with its verges and a little more.
  for (const street of STREETS) {
    for (let i = 0; i + 1 < street.length; i++) {
      const a = street[i];
      const b = street[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.ceil(length / 2);
      for (let k = 0; k <= steps; k++) zones.push({ x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps, radius: CLEAR + 1.5 });
    }
  }
  // The square, every game's ground, the digger's bay and the pipe yard.
  for (const rect of [...PAVED, PIPE_YARD.ground]) {
    const across = Math.ceil((rect.east - rect.west) / 3);
    const down = Math.ceil((rect.south - rect.north) / 3);
    for (let i = 0; i <= across; i++) {
      for (let j = 0; j <= down; j++) {
        zones.push({ x: rect.west + ((rect.east - rect.west) * i) / across, z: rect.north + ((rect.south - rect.north) * j) / down, radius: 4.5 });
      }
    }
  }
  // The digger's way out of its bay, straight on up to the square.
  for (let z = DIGGER_BAY_GROUND.north; z >= SQUARE.south; z -= 2) zones.push({ x: DIGGER_BAY.x, z, radius: 2.6 });
  // Both bridges, from end to end, and the banks either side of them.
  for (const bridge of BRIDGES) {
    const steps = Math.ceil(bridge.length / 2);
    for (let k = 0; k <= steps; k++) {
      const s = -bridge.length / 2 + (bridge.length * k) / steps;
      zones.push({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s, radius: bridge.width / 2 + 2 });
    }
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of KITS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const d of DOORS) zones.push({ x: d.x, z: d.z, radius: 4.5 });
  for (const c of CUSHIONS) zones.push({ x: c.x, z: c.z, radius: c.capRadius + 3.3 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of [...HOUSES, DIGGER_SHED, LODGE, FOUNTAIN, CRANE, SCALE, RAMP, TRUCK, SAND_PILE, YARD_PIPES]) {
    zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  }
  return zones;
}
