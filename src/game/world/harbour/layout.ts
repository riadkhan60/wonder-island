/**
 * Everything hand-placed in Puffin Harbour, resolved against the terrain: the
 * buildings round the bay, the wharves, jetties and bridges, the landings
 * where the boat ties up, the life-ring to bounce on and the crates to climb,
 * the stars, the gems, the glass floats that sing, the torn nets, the
 * friends, and Marnie's five pufflings.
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
  BALLOON_SITE,
  BOATYARD_SITE,
  BURROW_SITE,
  CARGO_CRANE_SITE,
  CHART_ROOM_SITE,
  CLOCK_SITE,
  COTTAGE_RADIUS,
  COTTAGE_SITES,
  CRATES_SITE,
  FRIEND_SITES,
  HILL,
  HOME_SITE,
  LANDS,
  MARKET_SITE,
  MUSIC_SITE,
  NEST_SITE,
  OFFICE_SITE,
  PATHS,
  RING_SITE,
  ROAD_HALF,
  ROCK,
  SHOP_SITE,
  SIGNPOST_SITE,
  SPAWN,
} from "./sites";
import { BASE_HEIGHT, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

/** Something that stands on the land and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(site: Point2 & { radius: number; yaw: number }): LandmarkSpec {
  return { x: site.x, z: site.z, y: terrainHeight(site.x, site.z), yaw: site.yaw, radius: site.radius };
}

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** The clock tower at the top of the harbour lane, its face towards the water. */
export const CLOCK_TOWER = landmark(CLOCK_SITE);
/** Lottie's shop, its counter under a striped awning. */
export const SHOP = landmark(SHOP_SITE);
/** The fish market, where Flora keeps her tally board. */
export const MARKET = landmark(MARKET_SITE);
/** The harbour office with its weather vane. */
export const OFFICE = landmark(OFFICE_SITE);
/** The boatyard: a big open shed with a boat on the slip. */
export const BOATYARD = landmark(BOATYARD_SITE);
/** Sylvie's chart room, with a round window towards the bay. */
export const CHART_ROOM = landmark(CHART_ROOM_SITE);
/** Marnie's burrow: a green mound with a round door. */
export const BURROW = landmark(BURROW_SITE);
/** The little crane on the quay that lifts crates. */
export const CARGO_CRANE = landmark(CARGO_CRANE_SITE);

/** The five painted cottages: three on the hill and two at its foot. */
export const COTTAGES: readonly (LandmarkSpec & { id: string })[] = COTTAGE_SITES.map((site, i) => ({
  ...landmark({ ...site, radius: COTTAGE_RADIUS }),
  id: `harbour-cottage-${i + 1}`,
}));

/** The pufflings' nest by the burrow's door, and a bed in it for each of them, in a ring. */
export const PUFFLING_NEST = NEST_SITE;
export const PUFFLING_BEDS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: PUFFLING_NEST.x + Math.cos(angle), z: PUFFLING_NEST.z + Math.sin(angle) };
});

// ---------------------------------------------------------------------------
// Bridges, wharves and jetties
// ---------------------------------------------------------------------------

/** A level or sloping deck from one end to the other. */
function deck(id: string, from: Point2, to: Point2, width: number, endHeight?: number, arch = 0, startHeight?: number): BridgeSpec {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return {
    id,
    x: (from.x + to.x) / 2,
    z: (from.z + to.z) / 2,
    dirX: (to.x - from.x) / length,
    dirZ: (to.z - from.z) / length,
    yaw: facing(from, to),
    length,
    width,
    startHeight: startHeight ?? terrainHeight(from.x, from.z),
    endHeight: endHeight ?? terrainHeight(to.x, to.z),
    arch,
  };
}

/** The drawbridge over the harbour mouth: down, so the road goes right round the bay. */
export const DRAWBRIDGE = deck("harbour-drawbridge", { x: -14, z: -64 }, { x: 14, z: -64 }, 4);
/** The footbridge from the west shore to Puffin Rock. */
export const ROCK_BRIDGE = deck("harbour-rock-bridge", { x: -48, z: ROCK.z }, { x: -30, z: ROCK.z }, 2.2, undefined, 0.5);

/** The west wharf, where Winnie loads the boats, and the east wharf, where Hector measures them. */
export const WHARF_WEST = deck("harbour-wharf-west", { x: -36, z: 24.6 }, { x: -12, z: 24.6 }, 5, BASE_HEIGHT, 0, BASE_HEIGHT);
export const WHARF_EAST = deck("harbour-wharf-east", { x: 12, z: 24.6 }, { x: 40, z: 24.6 }, 5, BASE_HEIGHT, 0, BASE_HEIGHT);

/** How high a jetty stands at its far end: low enough to step down into a boat. */
const JETTY_END = 0.9;
const JETTY_WIDTH = 2.6;
const jetty = (id: string, from: Point2, to: Point2) => deck(`harbour-jetty-${id}`, from, to, JETTY_WIDTH, JETTY_END);

/** The five jetties round the bay, each from the level land out over the water. */
export const JETTIES: readonly BridgeSpec[] = [
  jetty("south", { x: 0, z: 27.6 }, { x: 0, z: 11 }),
  jetty("east", { x: 47.6, z: -13 }, { x: 33, z: -13 }),
  jetty("north", { x: -27, z: -57.6 }, { x: -27, z: -44 }),
  jetty("west", { x: -47.6, z: 4 }, { x: -33, z: 4 }),
  jetty("rock", { x: ROCK.x + 4, z: ROCK.z }, { x: -10, z: ROCK.z }),
];

/** Every deck there is to walk on. */
export const BRIDGES: readonly BridgeSpec[] = [DRAWBRIDGE, ROCK_BRIDGE, WHARF_WEST, WHARF_EAST, ...JETTIES];

/** A place for the boat to tie up: how it lies there, and where Milo steps out onto the jetty. */
export interface Landing {
  id: string;
  /** What a child hears it called. */
  name: string;
  boat: Point2 & { yaw: number };
  stand: Point3 & { yaw: number };
}

/** How far the middle of a boat that is tied up lies from the middle of its jetty, and how far in from the jetty's end. */
const BERTH_OUT = 2.75;
const BERTH_BACK = 2.6;
/** How far from the middle of the jetty, towards the boat, Milo stands. */
const STAND_OUT = 0.6;

const LANDING_NAMES = ["the harbor jetty", "the boatyard jetty", "the north jetty", "the chart room jetty", "Puffin Rock"];

/** The side of each jetty the boat ties up on: 1 is the right of someone walking out along it, -1 the left. */
const LANDING_SIDES = [1, 1, 1, -1, 1];

/** A landing beside the end of every jetty, the boat pointing out into the bay. */
export const LANDINGS: readonly Landing[] = JETTIES.map((j, i) => {
  const along = j.length / 2 - BERTH_BACK;
  // The right of someone walking along (dirX, dirZ) is (-dirZ, dirX).
  const rightX = -j.dirZ * LANDING_SIDES[i];
  const rightZ = j.dirX * LANDING_SIDES[i];
  const x = j.x + j.dirX * along;
  const z = j.z + j.dirZ * along;
  const stand = { x: x + rightX * STAND_OUT, z: z + rightZ * STAND_OUT };
  return {
    id: j.id.replace("harbour-jetty-", ""),
    name: LANDING_NAMES[i],
    boat: { x: x + rightX * BERTH_OUT, z: z + rightZ * BERTH_OUT, yaw: j.yaw },
    // Milo looks back along the jetty, towards the land.
    stand: { ...stand, y: supportHeight(stand.x, stand.z), yaw: Math.atan2(-j.dirX, -j.dirZ) },
  };
});

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

const CRATE_REACH = 0.95;

function crates(n: number, z: number, height: number): StepSpec {
  return { id: `harbour-crates-${n}`, x: CRATES_SITE.x, z, y: terrainHeight(CRATES_SITE.x, z), radius: CRATE_REACH, height };
}

/** Three stacks of crates side by side, each a hop up from the one before: the lowest is nearest the quay. */
export const STEPS: readonly StepSpec[] = [crates(1, CRATES_SITE.z - 2, 0.6), crates(2, CRATES_SITE.z, 1.2), crates(3, CRATES_SITE.z + 2, 1.8)];

/** Height of a crate or a deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  // The landings are worked out while this file is still being read, before there are any crates; none stands on a jetty.
  return Math.max(terrainHeight(x, z), propHeightAt([], BRIDGES, x, z), stepHeight(x, z));
}

function stepHeight(x: number, z: number): number {
  const near = Math.hypot(x - CRATES_SITE.x, z - CRATES_SITE.z) < 5;
  return near ? propHeightAt(STEPS, [], x, z) : -Infinity;
}

/** A big blown-up life-ring lying on the grass: springy enough to bounce on. */
export const LIFE_RINGS: readonly BouncerSpec[] = [
  { id: "harbour-ring", x: RING_SITE.x, z: RING_SITE.z, y: terrainHeight(RING_SITE.x, RING_SITE.z), capRadius: 1.3, capHeight: 0.55, bounceSpeed: 12.5 },
];
const RING_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing glass floats
// ---------------------------------------------------------------------------

/** The arc the floats lie on: open to the west, where the shore road is. */
export const FLOAT_ARC = MUSIC_SITE;

/** Eight glass floats, each sitting in a ring of rope, from Milo's left round to his right as he faces them: lowest note first. */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  // Milo looks east, so his left is north.
  const angle = -Math.PI / 2 + (note * Math.PI) / 7;
  const x = FLOAT_ARC.x + Math.cos(angle) * FLOAT_ARC.radius;
  const z = FLOAT_ARC.z + Math.sin(angle) * FLOAT_ARC.radius;
  return { id: `harbour-float-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, FLOAT_ARC.x - 1.5, FLOAT_ARC.z, -Math.PI / 2, "By the singing glass floats, past Gulliver.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `harbour-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** How high over the water a star that is caught from the boat hangs. */
const WATER_STAR = 1.2;
const waterStar = (id: string, x: number, z: number, hint: string): StarSpec => ({ id: `harbour-star-${id}`, x, z, y: WATER_STAR, hint, ride: "sailing" });

const ring = LIFE_RINGS[0];

/** The twenty stars of the harbour. The first waits a few steps up the lane from where Milo starts; three are out on the water. */
export const STARS: readonly StarSpec[] = [
  star("lane", ...ahead(LANDS, 9), "Up the harbor lane from Milo's house."),
  { id: "harbour-star-ring", x: ring.x, z: ring.z, y: ring.y + ring.capHeight + RING_STAR_LIFT, hint: "High above the big life-ring. Bounce!" },
  star("crates", STEPS[2].x, STEPS[2].z, "On top of the stacks of crates. Hop up!"),
  star("clock", 8, 43.5, "Behind the clock tower."),
  star("shop", 24, 45, "Behind Lottie's shop."),
  star("market", 44, 47.5, "Behind the fish market."),
  star("hill", HILL.x, HILL.z, "On top of Cottage Hill."),
  star("jetty", 0, 12.4, "At the far end of the harbor jetty."),
  star("drawbridge", 0, -64, "In the middle of the drawbridge."),
  star("rock", -26.5, -27, "On Puffin Rock. Take the footbridge."),
  star("floats", FLOAT_ARC.x, FLOAT_ARC.z, "In the middle of the singing glass floats."),
  star("boatyard", 66, -13, "Round the side of the boatyard, near Gulliver."),
  star("chart-room", -67.5, 4, "Behind Sylvie's chart room."),
  star("sea-nw", -52, -60, "By the sea, far past Marnie's burrow."),
  star("sea-ne", 37, -73, "By the sea, between the drawbridge and the glass floats."),
  star("sea-se", 58, 49, "By the sea, behind the stacks of crates."),
  star("west-jetty", -34.4, 4, "At the far end of the chart room jetty."),
  waterStar("bay", 10, -14, "Out in the middle of the bay. Take the boat!"),
  waterStar("bay-ne", 35, -42, "On the water, near the singing glass floats. Take the boat!"),
  waterStar("bay-nw", -37, -43, "Out on the water behind Puffin Rock. Take the boat!"),
];

// ---------------------------------------------------------------------------
// Milo's house and the gems
// ---------------------------------------------------------------------------

/** Milo's house here is an old boat turned upside down, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: HOME_SITE.x,
  z: HOME_SITE.z,
  y: terrainHeight(HOME_SITE.x, HOME_SITE.z),
  yaw: facing(HOME_SITE, SPAWN),
  radius: HOME_SITE.radius,
};

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `harbour-gem-${id}`, x, z, hint);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("home", -12.8, 61.7, "Behind Milo's upside-down boat house."),
  gem("market", 35.5, 45.5, "Round the side of the fish market, near Flora."),
  gem("office", 66.4, 21, "Behind the harbor office."),
  gem("boatyard", 68.4, -5, "Behind the boatyard."),
  gem("burrow", -66.4, -30, "Behind Marnie's burrow."),
  gem("hill", -56, 38, "At the foot of Cottage Hill."),
  gem("rock", -27.5, -20.2, "On Puffin Rock, by the water."),
  gem("bridge", 20, -72, "Across the drawbridge, near the sea."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SITES, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SITES[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends of the harbour, each looking towards the road Milo comes along. */
export const NPCS: readonly NpcSpec[] = [
  friend("marnie", "Marnie the Puffin", "puffin", { x: -51, z: -26 }),
  friend("gulliver", "Gulliver the Albatross", "albatross", { x: 51, z: -17 }),
  friend("sylvie", "Sylvie the Heron", "heron", { x: -51, z: 8 }),
  friend("lottie", "Lottie the Lobster", "lobster", { x: 15, z: 30 }),
  friend("winnie", "Winnie the Manatee", "manatee", { x: -23, z: 30 }),
  friend("hector", "Hector the Seal", "seal", { x: 45, z: 30 }),
  friend("flora", "Flora the Flamingo", "flamingo", { x: 32, z: 30 }),
];

function puffling(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Marnie's five pufflings, who wandered off in five directions to look at the boats. */
export const PUFFLINGS: readonly LittleOneSpec[] = [
  puffling("sprat", "Sprat", 66, 9),
  puffling("minnow", "Minnow", 48, -66),
  puffling("shrimp", "Shrimp", -65, 17),
  puffling("winkle", "Winkle", 30, 52),
  puffling("cockle", "Cockle", -14, -72),
];

// ---------------------------------------------------------------------------
// The torn nets
// ---------------------------------------------------------------------------

const net = (id: string, x: number, z: number, turn: number, hint: string): JobSpotSpec => ({
  ...jobSpot(terrainHeight, `harbour-net-${id}`, x, z, hint),
  // A rack is as long as its place is deep, so its net looks a quarter turn round from that.
  turn: turn + Math.PI / 2,
});

/** Milo's helping job here: six fishing nets hung up on racks, each with a hole for him to mend. */
export const NETS: readonly JobSpotSpec[] = [
  net("quay", -21, 39.5, 0.2, "By the wharf, near Winnie the Manatee."),
  net("clock", 14, 45.5, -0.45, "Between the clock tower and the balloon."),
  net("office", 57, 8, -1.3, "Near the harbor office."),
  net("floats", 56.5, -51, -0.43, "Just past the singing glass floats."),
  net("north-east", 26, -73, Math.PI, "On the grass, across the drawbridge."),
  net("north-west", -31, -73.5, 2.45, "By the sea, behind the jetty across from Puffin Rock."),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };

/** The balloon comes down across the lane from Milo's house, a little way ahead. */
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

/** Every building and other big thing that stands on the land. */
export const BUILDINGS: readonly LandmarkSpec[] = [CLOCK_TOWER, SHOP, MARKET, OFFICE, BOATYARD, CHART_ROOM, BURROW, CARGO_CRANE, ...COTTAGES];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees, bushes, rocks and the harbour's odds and ends must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: PUFFLING_NEST.x, z: PUFFLING_NEST.z, radius: PUFFLING_NEST.radius + 1.2 },
    { x: ROCK.x, z: ROCK.z, radius: ROCK.radius },
  ];
  // The camera starts behind Milo, looking over his shoulder.
  for (const back of [6, 10.5, 14]) zones.push({ x: SPAWN.x, z: SPAWN.z + back, radius: 5.2 });
  for (const path of PATHS) {
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let k = 0; k <= steps; k++) zones.push({ x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps, radius: ROAD_HALF + 1.6 });
    }
  }
  // The whole of the working quay in the south, between the wharves and the buildings: the games are played and watched there.
  for (let x = -40; x <= 44; x += 4) for (const z of [26, 30, 34]) zones.push({ x, z, radius: 3.4 });
  for (const bridge of BRIDGES) {
    const steps = Math.ceil(bridge.length / 2);
    for (let k = 0; k <= steps; k++) {
      const s = -bridge.length / 2 + (bridge.length * k) / steps;
      zones.push({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s, radius: bridge.width / 2 + 2 });
    }
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of PUFFLINGS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const n of NETS) zones.push({ x: n.x, z: n.z, radius: 4.5 });
  for (const r of LIFE_RINGS) zones.push({ x: r.x, z: r.z, radius: r.capRadius + 3.3 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of BUILDINGS) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  return zones;
}
