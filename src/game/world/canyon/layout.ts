/**
 * Everything hand-placed on Turbo Canyon, resolved against the terrain: the
 * post office and the eight houses its parcels go to, the garage, the start
 * gantry, the rock arch and the mesas, the tyres stacked round the bends,
 * the podium, the jump ramp, Milo's caravan, the stars, the gems, the race
 * flags, the singing barrels, the animal friends and the fennec kits.
 */
import { COMPASS, type CompassPoint } from "../compass";
import { ahead } from "../looking";
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
import { bendAt } from "../track";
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
import { CIRCUIT_TRACK, LAP_LENGTH, lapAlong, roadDistance, roadSpot } from "./circuit";
import {
  BARRELS,
  CANYON_BANKS,
  CAR_PARK,
  CIRCUIT,
  DUNES,
  FRIEND_SPOTS,
  GARAGE,
  HOUSES as HOUSE_SITES,
  HOUSE_RADIUS,
  LANDS,
  MAILBOX_ROOM,
  JUMP_STRIP,
  OASIS,
  PATHS,
  PAVED,
  PIT_LANE,
  PODIUM,
  POST_OFFICE,
  SKITTLE_LANE,
  SPAWN,
  TYRES,
  jumpPadX,
} from "./sites";
import { BASE_HEIGHT, coastRadius, pathDistance, terrainHeight } from "./terrain";

/** The road and the strip either side of it that is kept level and clear. */
const CLEAR = CIRCUIT.halfWidth + CIRCUIT.verge;

/** How far a spot is from the nearest paved site: 0 inside one. */
function pavedDistance(x: number, z: number): number {
  let best = Infinity;
  for (const r of PAVED) best = Math.min(best, Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south)));
  return best;
}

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

/** The post office in the middle of the island, its door to the south. */
export const POST: LandmarkSpec = landmark(POST_OFFICE.x, POST_OFFICE.z, POST_OFFICE.radius, 0);

/** One of the eight houses the parcels go to. */
export interface HouseSpec extends LandmarkSpec {
  id: string;
  /** Which way it lies from the post office. */
  point: CompassPoint;
}

/** The eight houses, clockwise from north, each with its door towards the post office. */
export const HOUSES: readonly HouseSpec[] = COMPASS.map((point) => {
  const site = HOUSE_SITES[point];
  return { ...landmark(site.x, site.z, HOUSE_RADIUS, facing(site, POST)), id: `canyon-house-${point}`, point };
});

/** A house's mailbox, where its parcel is handed over. */
export interface MailboxSpec extends LandmarkSpec {
  point: CompassPoint;
}

/** How far in front of its house's middle a mailbox stands, and how far to the right of the door. */
const MAILBOX_AHEAD = 3;
const MAILBOX_ASIDE = 1.8;

/** A mailbox on a post in front of every house, to the right of its door. */
export const MAILBOXES: readonly MailboxSpec[] = HOUSES.map((house) => {
  const aheadX = Math.sin(house.yaw);
  const aheadZ = Math.cos(house.yaw);
  // The right of the way the door faces is (-aheadZ, aheadX).
  const x = house.x + aheadX * MAILBOX_AHEAD - aheadZ * MAILBOX_ASIDE;
  const z = house.z + aheadZ * MAILBOX_AHEAD + aheadX * MAILBOX_ASIDE;
  return { ...landmark(x, z, 0.3, house.yaw), point: house.point };
});

/** The garage at the west end of the pit lane, its door open to the lane in the north. */
export const GARAGE_HOUSE: LandmarkSpec = landmark(GARAGE.x, GARAGE.z, GARAGE.radius, Math.PI);

/** How far from the middle of the road the north post of the start gantry stands, and how far past the pit lane the south one. */
const GANTRY_NORTH = CLEAR + 0.8;
const GANTRY_PAST_PITS = 0.8;

/**
 * The start gantry: a banner on two posts, right across the start line and
 * the pit lane beside it, so nothing stands where a kart drives.
 */
export const GANTRY_POSTS: readonly LandmarkSpec[] = (() => {
  const line = roadSpot(0, 0);
  const north = roadSpot(0, -GANTRY_NORTH);
  const south = roadSpot(0, PIT_LANE.south - line.z + GANTRY_PAST_PITS);
  return [landmark(north.x, north.z, 0.45, line.yaw), landmark(south.x, south.z, 0.45, line.yaw)];
})();

/** A rock arch over the road, standing on two feet. */
export interface RockArchSpec extends Point3 {
  yaw: number;
  /** How high the underside of the arch is over the road. */
  height: number;
  feet: readonly LandmarkSpec[];
}

/** How far from the middle of the road each foot of the arch stands. */
const ARCH_FOOT_OUT = 8.8;

/**
 * The rock arch at the mouth of the canyon, where the straight between the
 * banks begins: one foot on the end of each bank, and the road underneath.
 */
export const ROCK_ARCH: RockArchSpec = (() => {
  const eastEnd = Math.max(...CANYON_BANKS.flatMap((bank) => bank.ridge.map((p) => p.x)));
  const along = lapAlong(eastEnd, CIRCUIT.corners[3].z);
  const middle = roadSpot(along, 0);
  const feet = [-1, 1].map((side) => {
    const foot = roadSpot(along, side * ARCH_FOOT_OUT);
    return landmark(foot.x, foot.z, 1.6, middle.yaw);
  });
  return { x: middle.x, z: middle.z, y: terrainHeight(middle.x, middle.z), yaw: middle.yaw, height: 7.5, feet };
})();

/** A tall, flat-topped rock out at the rim of the island. */
export interface MesaSpec extends LandmarkSpec {
  id: string;
  height: number;
}

function mesa(id: string, x: number, z: number, radius: number, height: number): MesaSpec {
  return { ...landmark(x, z, radius, (x * 0.37 + z * 0.11) % (Math.PI * 2)), id: `mesa-${id}`, height };
}

/** Seven mesas ring the island, out on the shore and in the shallows, where they are in nobody's way. */
export const MESAS: readonly MesaSpec[] = [
  mesa("north-west", -58, -74, 9, 15),
  mesa("north", 6, -100, 11, 18),
  mesa("north-east", 74, -62, 8, 13),
  mesa("east", 96, 30, 9, 14),
  mesa("south-east", 74, 80, 8, 12),
  mesa("south-west", -84, 64, 10, 16),
  mesa("west", -97, -26, 9, 14),
];

/** One giant cactus, as tall as a house, on the sand inside the S-bend. */
export const GIANT_CACTUS: LandmarkSpec = landmark(29.6, -33, 0.9, 0.4);

/** A wall of round hay bales across the end of the skittle lane, to stop a kart softly. */
export const HAY_WALL: readonly LandmarkSpec[] = Array.from({ length: 6 }, (_, i) =>
  landmark(SKITTLE_LANE.east + 1.05, SKITTLE_LANE.z - SKITTLE_LANE.halfWidth + 1 + i * 2, 1.05, Math.PI / 2),
);

/** The sign behind a parking bay, with its number on. */
export interface BaySignSpec extends LandmarkSpec {
  /** The bay's number, from 1 in the west. */
  bay: number;
}

/** Where the middle of a parking bay is, east to west, counted from 0 in the west. */
export function bayX(index: number): number {
  return CAR_PARK.x + (index - (CAR_PARK.bays - 1) / 2) * CAR_PARK.bayWidth;
}

/** How far behind the bays their signs stand, and how far a sign's post reaches. */
const BAY_ROW = 0.7;
const BAY_POST = 0.3;

export const BAY_SIGNS: readonly BaySignSpec[] = Array.from({ length: CAR_PARK.bays }, (_, i) => ({
  ...landmark(bayX(i), CAR_PARK.back - BAY_ROW, BAY_POST, 0),
  bay: i + 1,
}));

/**
 * Short posts in the same row as the signs: one on every line between two
 * bays, and one at each end. A sign and a post are too close together for a
 * kart to pass between, so the back of every bay is closed: a kart driven in
 * is held there, and does not come out behind the car park.
 */
export const BAY_POSTS: readonly LandmarkSpec[] = Array.from({ length: CAR_PARK.bays + 1 }, (_, i) =>
  landmark(bayX(i - 0.5), CAR_PARK.back - BAY_ROW, BAY_POST, 0),
);

/** How far a stack of tyres stands from the middle of the road, how far it reaches, and about how far apart the stacks are. */
const WALL_OUT = CLEAR + 0.75;
const WALL_RADIUS = 0.7;
const WALL_GAP = 2.4;
/** A bend at least this tight has tyres round its outside. */
const WALL_BEND = 1 / 32;

/** True where a stack of tyres would be in the way of something else. */
function wallBlocked(x: number, z: number): boolean {
  if (pathDistance(x, z) < 3) return true;
  if (pavedDistance(x, z) < WALL_RADIUS + 1) return true;
  // Only on the level floor of the desert: not up a bank, on a dune or down the beach.
  if (Math.abs(terrainHeight(x, z) - BASE_HEIGHT) > 0.2) return true;
  // The nearest road is the bend it belongs to, not another stretch that comes close.
  if (roadDistance(x, z) < WALL_OUT - 0.02) return true;
  for (const box of MAILBOXES) if (Math.hypot(x - box.x, z - box.z) < MAILBOX_ROOM) return true;
  for (const house of HOUSES) if (Math.hypot(x - house.x, z - house.z) < house.radius + 2.5) return true;
  for (const post of [...GANTRY_POSTS, ...ROCK_ARCH.feet]) if (Math.hypot(x - post.x, z - post.z) < post.radius + 2) return true;
  return false;
}

/**
 * Stacks of old tyres round the outside of every bend, a little way in from
 * each end of it: soft to bump into, and they show a child where the bend
 * goes. Gaps are left for the trails, the mailboxes and the houses.
 */
export const TYRE_WALLS: readonly LandmarkSpec[] = (() => {
  const tight = (along: number) => Math.abs(bendAt(CIRCUIT_TRACK, (along + LAP_LENGTH) % LAP_LENGTH)) > WALL_BEND;
  const stacks: LandmarkSpec[] = [];
  let along = 0;
  while (along < LAP_LENGTH) {
    const bend = bendAt(CIRCUIT_TRACK, along);
    if (tight(along) && tight(along - 4) && tight(along + 4)) {
      // A bend to the right has its outside on the left.
      const spot = roadSpot(along, -Math.sign(bend) * WALL_OUT);
      if (!wallBlocked(spot.x, spot.z)) stacks.push(landmark(spot.x, spot.z, WALL_RADIUS, spot.yaw));
    }
    // Stacks are evenly spaced along the outside of the bend, which is longer than the middle of the road.
    along += WALL_GAP / (1 + WALL_OUT * Math.abs(bend));
  }
  // A stack left on its own between two gaps is no wall at all.
  return stacks.filter((stack) => stacks.some((other) => other !== stack && Math.hypot(other.x - stack.x, other.z - stack.z) < WALL_GAP * 1.8));
})();

// ---------------------------------------------------------------------------
// Things to climb, bounce on and jump off
// ---------------------------------------------------------------------------

/** How far each block of the podium reaches from its middle. */
const PODIUM_BLOCK = 0.95;

function podiumBlock(place: number, offset: number, height: number): StepSpec {
  const x = PODIUM.x + offset;
  return { id: `canyon-podium-${place}`, x, z: PODIUM.z, y: terrainHeight(x, PODIUM.z), radius: PODIUM_BLOCK, height };
}

/**
 * The winners' podium: three round blocks side by side, first place in the
 * middle and highest, second on its left and third on its right as seen from
 * the track. Lowest first, so each is a hop up from the one before.
 */
export const STEPS: readonly StepSpec[] = [
  podiumBlock(3, PODIUM_BLOCK * 2, 0.55),
  podiumBlock(2, -PODIUM_BLOCK * 2, 1.05),
  podiumBlock(1, 0, 1.55),
];

/** A deck sits this far above the heights it is given, so it never flickers against the ground. */
const DECK_LIFT = 0.06;

/**
 * The jump ramp: a wedge right across the jump strip, level with the ground
 * at its west end and as high as a kart's wheel at its lip. Milo can walk up
 * it too, and hop off the end.
 */
export const RAMP: BridgeSpec = {
  id: "canyon-ramp",
  x: JUMP_STRIP.lip - JUMP_STRIP.rampLength / 2,
  z: JUMP_STRIP.z,
  dirX: 1,
  dirZ: 0,
  yaw: Math.PI / 2,
  length: JUMP_STRIP.rampLength,
  width: JUMP_STRIP.halfWidth * 2,
  startHeight: BASE_HEIGHT - DECK_LIFT,
  endHeight: BASE_HEIGHT + JUMP_STRIP.rampHeight - DECK_LIFT,
  arch: 0,
};

export const BRIDGES: readonly BridgeSpec[] = [RAMP];

/** Height of a block of the podium or the ramp at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** Two big tractor tyres lying flat, with a springy skin stretched over each. */
export const TYRE_BOUNCERS: readonly BouncerSpec[] = TYRES.map((tyre) => ({
  id: `canyon-tyre-${tyre.id}`,
  x: tyre.x,
  z: tyre.z,
  y: terrainHeight(tyre.x, tyre.z),
  capRadius: 1.2,
  capHeight: 0.55,
  bounceSpeed: 12.5,
}));

/** How far above a tyre its star hangs: out of reach of a jump, right in the way of a bounce. */
const TYRE_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing barrels
// ---------------------------------------------------------------------------

/** The arc the barrels stand on: open to the east, towards the caravan, where Milo comes from. */
export const BARREL_ARC = BARRELS;

/**
 * Eight painted barrels sunk in the sand, from the south end of the arc
 * round through the west to its north end: lowest note on Milo's left as he
 * faces them. Stepping onto a barrel's lid makes it ring.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI / 2 + (note * Math.PI) / 7;
  const x = BARREL_ARC.x + Math.cos(angle) * BARREL_ARC.radius;
  const z = BARREL_ARC.z + Math.sin(angle) * BARREL_ARC.radius;
  return { id: `canyon-barrel-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

/** The music box stands on the open side of the arc, facing the caravan. */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, BARREL_ARC.x + 1.5, BARREL_ARC.z, Math.PI / 2, "By the barrels, near the caravan.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id: `canyon-star-${id}`, x, z, y: supportHeight(x, z) + hover, hint };
}

function tyreStar(id: string, index: number, hint: string): StarSpec {
  const t = TYRE_BOUNCERS[index];
  return { id: `canyon-star-${id}`, x: t.x, z: t.z, y: t.y + t.capHeight + TYRE_STAR_LIFT, hint };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.75;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, 1.2, hint);
}

/** A star over the middle of the road, low enough to drive through, at the point of the circuit nearest a spot. */
function roadStar(id: string, near: Point2, hint: string): StarSpec {
  const spot = roadSpot(lapAlong(near.x, near.z), 0);
  return star(id, spot.x, spot.z, 1.1, hint);
}

function dune(id: (typeof DUNES)[number]["id"]): Point2 {
  return DUNES.find((d) => d.id === id)!;
}

/**
 * How far past the lip of the ramp the jump star hangs, and how high above the
 * strip: too high for a jump from the ground beneath it, and right in the way
 * of a kart that flies off the ramp (or of a running jump off its lip).
 */
const JUMP_STAR = { ahead: 3.5, lift: 3.7 } as const;

const firstPlace = STEPS[STEPS.length - 1];
const innerRidge = CANYON_BANKS[0].ridge[0].z;
const outerRidge = CANYON_BANKS[1].ridge[0].z;

/** The twenty stars of Turbo Canyon. The first one is right in front of Milo's caravan. */
export const STARS: readonly StarSpec[] = [
  star("caravan", ...ahead(LANDS, 8), 1.2, "Right in front of Milo's caravan."),
  tyreStar("tyre-village", 0, "High above the big tire by the caravan."),
  star("podium", firstPlace.x, firstPlace.z, 1.2, "On top of the winners' podium. Hop up!"),
  star("dune-east", dune("dune-south-east").x, dune("dune-south-east").z, 1.2, "On top of the big dune, past the winners' podium."),
  star("dune-west", dune("dune-south-west").x, dune("dune-south-west").z, 1.2, "On top of the big dune, past the garage."),
  star("barrels", BARREL_ARC.x, BARREL_ARC.z, 1.2, "In the middle of the singing barrels."),
  star("oasis", OASIS.x, OASIS.z, 1.2, "Over the middle of the oasis pool. Splash!"),
  roadStar("east-straight", { x: 62, z: 8 }, "On the race track, right by Ozzie the Ostrich."),
  roadStar("s-bend", { x: 42, z: -32 }, "On the race track, in the middle of the S-bend."),
  roadStar("arch", ROCK_ARCH, "Under the rock arch, where the canyon begins."),
  roadStar("canyon", { x: 0, z: innerRidge - 14 }, "On the race track, deep in the canyon."),
  star("wall", 8, innerRidge, 1.2, "On top of the canyon wall. Climb up!"),
  star("cactus", 27, -31, 1.2, "By the giant cactus, inside the S-bend."),
  {
    id: "canyon-star-jump",
    x: JUMP_STRIP.lip + JUMP_STAR.ahead,
    z: JUMP_STRIP.z,
    y: BASE_HEIGHT + JUMP_STAR.lift,
    hint: "In the air past the jump ramp. Fly off it in the kart!",
    ride: "driving",
  },
  star("pads", jumpPadX(JUMP_STRIP.count), JUMP_STRIP.z, 1.2, "On the last landing pad of the jump strip."),
  star("hairpin", -33, 5, 1.2, "In the middle of the hairpin bend."),
  tyreStar("tyre-lane", 1, "High above the big tire by the skittle lane."),
  star("last-bend", dune("dune-last-bend").x, dune("dune-last-bend").z, 1.2, "On the dune inside the last bend of the track."),
  edgeStar("north-east", -35, "By the big dune, near the house with the blue-green roof."),
  edgeStar("west", 165, "By a tall cactus, near the house with the blue roof."),
];

// ---------------------------------------------------------------------------
// The gem hunt
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `canyon-gem-${id}`, x, z, hint);

/** Milo's house here is a little round caravan, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: 6.5,
  z: 77,
  y: terrainHeight(6.5, 77),
  yaw: facing({ x: 6.5, z: 77 }, SPAWN),
  radius: 2.8,
};

const westHouse = HOUSES[COMPASS.indexOf("west")];

/** Eight rainbow gems, each tucked away somewhere with a name a child can remember. */
export const GEMS: readonly TreasureSpec[] = [
  gem("caravan", 10.4, 79.6, "Behind Milo's caravan."),
  gem("garage", -28.8, 61, "Round the side of the garage."),
  gem("post", -2.5, -3.5, "Behind the post office."),
  gem("oasis", 48.5, 17.5, "Under the palm trees at the oasis."),
  gem("hay", 24.6, 28.6, "Behind the hay bales at the skittle lane."),
  gem("wall", 12, outerRidge, "On top of the far wall of the canyon."),
  gem("west", westHouse.x - 4.5, westHouse.z, "Behind the house with the blue roof."),
  gem("jump", JUMP_STRIP.west - 2.5, JUMP_STRIP.z, "Behind the start lines of the jump strip."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

/**
 * A flag that has slid down shows its flat side to where Milo comes from, out
 * of the south by the garage: seen from its edge it would be a bare pole.
 */
const MILO_COMES_FROM: Point2 = { x: 0, z: 72 };
const flag = (id: string, x: number, z: number, hint: string): JobSpotSpec => {
  const across = Math.atan2(MILO_COMES_FROM.x - x, MILO_COMES_FROM.z - z) + Math.PI / 2;
  return { ...jobSpot(terrainHeight, `canyon-flag-${id}`, x, z, hint), turn: across };
};

/**
 * The breeze over the canyon blows out of the south-west, towards the
 * north-east: every race flag flies that way from its pole, out over open
 * sand and never over the road.
 */
export const BREEZE = 2.3;

/**
 * Six race flags that have slid down to the foot of their poles, beside the
 * circuit. Milo runs each one up its pole, and it flies there for good.
 */
export const FLAGS: readonly JobSpotSpec[] = [
  flag("pits", 24.5, 58.5, "By the winners' podium, near the pit lane."),
  flag("oasis", 48.8, 32.8, "Inside the first bend, by the oasis."),
  flag("east", 71.5, 14, "Beside the race track, across from Ozzie."),
  flag("canyon", -28.5, -48, "Where the track comes out of the canyon."),
  flag("hairpin", -11, 5, "Outside the hairpin bend, by the post office."),
  flag("last-bend", -67, 31, "Past the tires, outside the last bend of the race track."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SPOTS, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SPOTS[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

const end = (path: readonly Point2[]) => path[path.length - 1];

/**
 * The seven friends of the canyon. None of them has a play mat: their games
 * are driven. Juno waits by the garage for her kits; Zola by the start line;
 * Ozzie beside the east straight; Roxy by the jump ramp; Humphrey at the door
 * of the post office; Daisy by the car park and Arlo by the skittle lane.
 * Each looks towards the trail Milo walks up.
 */
export const NPCS: readonly NpcSpec[] = [
  friend("juno", "Juno the Fennec Fox", "fennec", end(PATHS[1])),
  friend("zola", "Zola the Cheetah", "cheetah", PATHS[0][2]),
  friend("ozzie", "Ozzie the Ostrich", "ostrich", end(PATHS[5])),
  friend("roxy", "Roxy the Kangaroo", "kangaroo", end(PATHS[4])),
  friend("humphrey", "Humphrey the Camel", "camel", end(PATHS[0])),
  friend("daisy", "Daisy the Donkey", "donkey", PATHS[5][3]),
  friend("arlo", "Arlo the Armadillo", "armadillo", end(PATHS[3])),
];

const JUNO = NPCS[0];

/**
 * The kits' den: a low mound of sand with a burrow in it, on Juno's right, a
 * little behind her, where her kits curl up once they are all home.
 */
export const KIT_DEN = {
  x: JUNO.x - Math.cos(JUNO.yaw) * 2.7 - Math.sin(JUNO.yaw) * 0.6,
  z: JUNO.z + Math.sin(JUNO.yaw) * 2.7 - Math.cos(JUNO.yaw) * 0.6,
  radius: 1.7,
} as const;

/** A place on the den for each kit, in a ring. */
export const KIT_PLACES: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: KIT_DEN.x + Math.cos(angle) * 0.95, z: KIT_DEN.z + Math.sin(angle) * 0.95 };
});

function kit(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Juno's five kits, who ran off in five directions to watch the karts. */
export const KITS: readonly LittleOneSpec[] = [
  kit("dash", "Dash", 36.5, 31.5),
  kit("scoot", "Scoot", 78.5, 3.5),
  kit("rally", "Rally", -61.5, 55.5),
  kit("bolt", "Bolt", -0.5, -36),
  kit("whizz", "Whizz", -19.5, 35.5),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: -3, z: 67, y: terrainHeight(-3, 67) };

/** The balloon comes down on the right, a little way ahead of the caravan. */
export const BALLOON: BalloonSpec = { x: 11, z: 67, y: terrainHeight(11, 67), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where cacti, rocks and tufts must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: KIT_DEN.x, z: KIT_DEN.z, radius: KIT_DEN.radius + 1.2 },
    // The pool of the oasis and its shore: its palms are planted by hand.
    { x: OASIS.x, z: OASIS.z, radius: OASIS.radius + OASIS.shore + 1 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5, 14]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  // The whole circuit, with its verges and a little more.
  for (let along = 0; along < LAP_LENGTH; along += 2) {
    const spot = roadSpot(along, 0);
    zones.push({ x: spot.x, z: spot.z, radius: CLEAR + 1.5 });
  }
  // Every game's ground, and the pit lane.
  for (const rect of PAVED) {
    const across = Math.ceil((rect.east - rect.west) / 3);
    const down = Math.ceil((rect.south - rect.north) / 3);
    for (let i = 0; i <= across; i++) {
      for (let j = 0; j <= down; j++) {
        zones.push({ x: rect.west + ((rect.east - rect.west) * i) / across, z: rect.north + ((rect.south - rect.north) * j) / down, radius: 4.5 });
      }
    }
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of KITS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const f of FLAGS) zones.push({ x: f.x, z: f.z, radius: 4.5 });
  for (const t of TYRE_BOUNCERS) zones.push({ x: t.x, z: t.z, radius: 4.6 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of [POST, GARAGE_HOUSE, GIANT_CACTUS, ...HOUSES, ...GANTRY_POSTS, ...ROCK_ARCH.feet, ...MESAS, ...HAY_WALL, ...BAY_SIGNS, ...BAY_POSTS, ...TYRE_WALLS]) {
    zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  }
  // Room to pull up at every mailbox with a parcel.
  for (const box of MAILBOXES) zones.push({ x: box.x, z: box.z, radius: MAILBOX_ROOM });
  // Open sand in front of the post office door: behind the waiting kart for the camera that follows it, and ahead of it to set off across with the first parcel.
  for (let ahead = 1; ahead <= POST_OFFICE.door + POST_OFFICE.run; ahead += 2) {
    const out = POST.radius + ahead;
    zones.push({ x: POST.x + Math.sin(POST.yaw) * out, z: POST.z + Math.cos(POST.yaw) * out, radius: 3.2 });
  }
  return zones;
}
