/**
 * Everything hand-placed in Cogwheel City, resolved against the terrain: the
 * works, the tower and the little houses, the walk over the roofs, the bridge
 * over the canal, the coil to bounce on and the big gear to ride round on,
 * the stars, the gems, the singing cogs, the clockwork robots that have run
 * down, the friends, and Kora's five joeys.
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
  MoverSpec,
  MusicSpec,
  NpcSpec,
  Point2,
  Point3,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { CIRCUIT_TRACK, roadSpot } from "./circuit";
import {
  AVENUE,
  BALLOON_SITE,
  BAY,
  CANAL,
  CIRCUIT,
  COIL_SITE,
  ENGINE_SITE,
  FLOWER_BOX_SITE,
  FOOTBRIDGE_X,
  FRIEND_SITES,
  GAME_ROOMS,
  GEAR_HOUSE_SITES,
  GEAR_WORKS_SITE,
  GLASS_GARDEN_SITE,
  HANGAR_SITE,
  HELPER_SITES,
  HILL,
  HOME_SITE,
  HOUSE_HALF,
  LAMP_SITES,
  LANDS,
  LETTER_HOUSE_SITE,
  MUSIC_SITE,
  OTHER_HOUSE_SITES,
  SAUCER_SITE,
  PARK_GEAR_SITE,
  PATHS,
  PAVEMENT,
  REEL_SITES,
  ROOF_HOUSE_SITES,
  SIGNPOST_SITE,
  SORTING_SITE,
  SPAWN,
  TOWER_SITE,
  TUBE_POSTS,
  WHEEL_SITE,
  WHEELHOUSE_SITE,
  WIND_ENGINE_SITE,
  WORKSHOP_SITE,
  type HouseSite,
} from "./sites";
import { BASE_HEIGHT, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Buildings and everything else that stands
// ---------------------------------------------------------------------------

/** Something that stands on the ground and takes up a round patch of it. */
export interface LandmarkSpec extends Point3 {
  id: string;
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

const NORTH = Math.PI;
const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;

function landmark(id: string, site: Point2 & { radius: number }, yaw = 0): LandmarkSpec {
  return { id: `city-${id}`, x: site.x, z: site.z, y: terrainHeight(site.x, site.z), yaw, radius: site.radius };
}

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** The Gear Works, its board of pegs on the front of it, towards the street. */
export const GEAR_WORKS = landmark("gear-works", GEAR_WORKS_SITE);
/** The Sorting House, its belt along the front of it. */
export const SORTING_HOUSE = landmark("sorting-house", SORTING_SITE);
/** Ada's workshop, its doors towards the Robot Yard. */
export const WORKSHOP = landmark("workshop", WORKSHOP_SITE, EAST);
/** The Tower of Mirrors. */
export const TOWER = landmark("tower", TOWER_SITE);
/** The Letter House, its door towards the avenue. */
export const LETTER_HOUSE = landmark("letter-house", LETTER_HOUSE_SITE, EAST);
/** Jett's hangar, its big door towards the pit lane. */
export const HANGAR = landmark("hangar", HANGAR_SITE, NORTH);
/** The wheelhouse, which the shaft of the water wheel runs through. */
export const WHEELHOUSE = landmark("wheelhouse", WHEELHOUSE_SITE);
/** The flower box in front of the lowest gear, so that nobody walks up to it. */
export const FLOWER_BOX = landmark("flower-box", FLOWER_BOX_SITE);
/** The copper drum that turns the moving pavement. */
export const ENGINE = landmark("engine", ENGINE_SITE);
/** The little round house of the wheel in the wind that turns the big gear in the park, towards which it faces. */
export const WIND_ENGINE = landmark("wind-engine", WIND_ENGINE_SITE, facing(WIND_ENGINE_SITE, PARK_GEAR_SITE));
/** The Glass Garden: a glass dome on copper legs, open all round. It is the legs that are solid. */
export const GLASS_GARDEN = landmark("glass-garden", GLASS_GARDEN_SITE);
export const GARDEN_LEGS: readonly LandmarkSpec[] = Array.from({ length: 8 }, (_, i) => {
  const angle = ((i + 0.5) * Math.PI) / 4;
  const reach = GLASS_GARDEN.radius - 0.4;
  return landmark(`garden-leg-${i + 1}`, { x: GLASS_GARDEN.x + Math.cos(angle) * reach, z: GLASS_GARDEN.z + Math.sin(angle) * reach, radius: 0.35 }, facing(GLASS_GARDEN, { x: GLASS_GARDEN.x + Math.cos(angle), z: GLASS_GARDEN.z + Math.sin(angle) }));
});
/** The copper tubs under the glass, with a plant in each. */
export const GARDEN_TUBS: readonly LandmarkSpec[] = [
  [-4.4, -3.4, 0.95],
  [4.6, -2.8, 0.95],
  [-3.8, 3.8, 1.05],
  [4.2, 3.6, 0.95],
].map(([x, z, radius], i) => landmark(`garden-tub-${i + 1}`, { x: GLASS_GARDEN.x + x, z: GLASS_GARDEN.z + z, radius }));

/** The water wheel is long and narrow, so it stands as three rounds in a row along the canal. */
export const WHEEL_ROUNDS: readonly LandmarkSpec[] = [-1, 0, 1].map((k) =>
  landmark(`water-wheel-${k + 2}`, { x: WHEEL_SITE.x + k * 2.5, z: WHEEL_SITE.z, radius: WHEEL_SITE.halfWidth }),
);

/** A little square house: how high its walls are, and whether its roof is flat, to walk on, or stands up in a point. */
export interface HouseSpec extends LandmarkSpec {
  height: number;
  roof: HouseSite["roof"];
}

/** How far a square house reaches as a round thing: to just inside its corners. */
const HOUSE_RADIUS = 2.9;
const house = (site: HouseSite, id: string, yaw: number): HouseSpec => ({ ...landmark(id, { ...site, radius: HOUSE_RADIUS }, yaw), height: site.height, roof: site.roof });

/** Which way the door of each of the other houses is: towards the nearest street, or a park. */
const DOORS = [0, NORTH, EAST, 0, NORTH, 0, EAST, WEST];

/** The houses under the gears, their doors to the back street; the three with the walk over their roofs; and all the others. */
export const HOUSES: readonly HouseSpec[] = [
  ...GEAR_HOUSE_SITES.map((site, i) => house(site, `gear-house-${i + 1}`, 0)),
  ...ROOF_HOUSE_SITES.map((site, i) => house(site, `roof-house-${i + 1}`, NORTH)),
  ...OTHER_HOUSE_SITES.map((site, i) => house(site, `house-${i + 1}`, DOORS[i])),
];

/** The lamps along the streets; the first four stand where the avenue crosses the race road and hold the start banner up between them. */
export const LAMPS: readonly LandmarkSpec[] = LAMP_SITES.map((site, i) => landmark(`lamp-${i + 1}`, { ...site, radius: 0.28 }));
/** The posts that carry the letter tube. */
export const POSTS: readonly LandmarkSpec[] = TUBE_POSTS.map((site, i) => landmark(`tube-post-${i + 1}`, { ...site, radius: 0.35 }));

/** What a helper robot does all day: sweeps, waters the plants, holds the letters ready, or waves a flag for the racers. */
export type HelperTask = keyof typeof HELPER_SITES;
export interface HelperSpec extends LandmarkSpec {
  task: HelperTask;
}
const helper = (task: HelperTask, lookAt: Point2): HelperSpec => ({ ...landmark(`helper-${task}`, { ...HELPER_SITES[task], radius: 0.42 }, facing(HELPER_SITES[task], lookAt)), task });
/** The four helper robots of the city, each at its work. They stay where they are. */
export const HELPERS: readonly HelperSpec[] = [
  // Towards the corner where the street of the Gear Works leaves the square, on to the stones.
  helper("sweep", { x: -10.5, z: 5 }),
  helper("water", GARDEN_TUBS[1]),
  helper("post", { x: 0, z: HELPER_SITES.post.z }),
  helper("flag", { x: -4, z: 45 }),
];

/** Everything that stands in the city and cannot be walked through, but for Milo's own house and the things to climb on. */
export const STANDING: readonly LandmarkSpec[] = [
  GEAR_WORKS,
  SORTING_HOUSE,
  WORKSHOP,
  TOWER,
  LETTER_HOUSE,
  HANGAR,
  WHEELHOUSE,
  FLOWER_BOX,
  ENGINE,
  WIND_ENGINE,
  ...WHEEL_ROUNDS,
  ...HOUSES,
  ...GARDEN_LEGS,
  ...GARDEN_TUBS,
  ...LAMPS,
  ...POSTS,
  ...HELPERS,
];

// ---------------------------------------------------------------------------
// Bridges and roofs
// ---------------------------------------------------------------------------

function deck(id: string, from: Point2, to: Point2, width: number, startHeight: number, endHeight: number, arch: number): BridgeSpec {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { id: `city-${id}`, x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, dirX: (to.x - from.x) / length, dirZ: (to.z - from.z) / length, yaw: facing(from, to), length, width, startHeight, endHeight, arch };
}

/** The little arched bridge over the canal, beside the water wheel. */
export const FOOTBRIDGE = (() => {
  const reach = CANAL.halfWidth + CANAL.bank + 0.6;
  return deck("footbridge", { x: FOOTBRIDGE_X, z: CANAL.z + reach }, { x: FOOTBRIDGE_X, z: CANAL.z - reach }, 2.2, BASE_HEIGHT, BASE_HEIGHT, 0.8);
})();

/** The three flat roofs to walk on: as far as standing on one goes, a flat roof is a square deck with no arch to it. */
export const ROOFS: readonly BridgeSpec[] = ROOF_HOUSE_SITES.map((site, i) => {
  const height = terrainHeight(site.x, site.z) + site.height;
  return deck(`roof-${i + 1}`, { x: site.x - HOUSE_HALF, z: site.z }, { x: site.x + HOUSE_HALF, z: site.z }, HOUSE_HALF * 2, height, height, 0);
});

/** How far onto each roof a little bridge between two of them reaches. */
const ROOF_REST = 0.5;
/** The little bridges from the first roof to the second, and from the second to the third. */
export const ROOF_BRIDGES: readonly BridgeSpec[] = [0, 1].map((i) => {
  const from = ROOFS[i];
  const to = ROOFS[i + 1];
  // From the east wall of one house to the west wall of the next.
  const start = { x: from.x + HOUSE_HALF - ROOF_REST, z: from.z };
  const end = { x: to.x - HOUSE_HALF + ROOF_REST, z: to.z };
  return deck(`roof-bridge-${i + 1}`, start, end, 1.7, from.startHeight, to.startHeight, 0.25);
});

/** Every deck there is to walk on. */
export const BRIDGES: readonly BridgeSpec[] = [FOOTBRIDGE, ...ROOFS, ...ROOF_BRIDGES];

// ---------------------------------------------------------------------------
// Things to climb, ride and bounce on
// ---------------------------------------------------------------------------

/** The big gear that lies flat in the east park, so low that Milo steps up onto it without a hop. */
export const PARK_GEAR: StepSpec = {
  id: "city-park-gear",
  x: PARK_GEAR_SITE.x,
  z: PARK_GEAR_SITE.z,
  y: terrainHeight(PARK_GEAR_SITE.x, PARK_GEAR_SITE.z),
  radius: PARK_GEAR_SITE.radius,
  height: 0.24,
};

const pavement = (id: string, x: number, yaw: number): MoverSpec => {
  const z = (PAVEMENT.from + PAVEMENT.to) / 2;
  return { id: `city-pavement-${id}`, kind: "belt", x, z, y: terrainHeight(x, z), yaw, halfWidth: PAVEMENT.halfWidth, halfLength: (PAVEMENT.from - PAVEMENT.to) / 2, speed: PAVEMENT.speed };
};
/** The ground that moves: a pavement up the avenue and one down it, and the big gear in the park. */
export const MOVERS: readonly MoverSpec[] = [
  pavement("east", PAVEMENT.x, NORTH),
  pavement("west", -PAVEMENT.x, 0),
  { id: PARK_GEAR.id, kind: "wheel", x: PARK_GEAR.x, z: PARK_GEAR.z, y: PARK_GEAR.y + PARK_GEAR.height, radius: PARK_GEAR.radius, spin: PARK_GEAR_SITE.spin },
];

/** The four wooden reels of copper wire that go up to the roofs like stairs, the lowest first. */
export const REELS: readonly StepSpec[] = REEL_SITES.map((site, i) => ({
  id: `city-reel-${i + 1}`,
  x: site.x,
  z: site.z,
  y: terrainHeight(site.x, site.z),
  radius: 1,
  height: site.height,
}));

/** The balcony of the tower: the top of its wide drum. Far too high to jump to; the letter tube goes there. */
export const TOWER_BALCONY: StepSpec = { id: "city-tower-balcony", x: TOWER.x, z: TOWER.z, y: TOWER.y, radius: TOWER.radius, height: TOWER_SITE.balcony, ride: "tube" };

export const STEPS: readonly StepSpec[] = [PARK_GEAR, ...REELS, TOWER_BALCONY];

/** Height of a step, a deck or a roof at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A big copper spring with a cushion on it, to bounce on. */
export const COILS: readonly BouncerSpec[] = [
  { id: "city-coil", x: COIL_SITE.x, z: COIL_SITE.z, y: terrainHeight(COIL_SITE.x, COIL_SITE.z), capRadius: 1.3, capHeight: 0.75, bounceSpeed: 12.5 },
];
const COIL_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The singing cogs
// ---------------------------------------------------------------------------

/** The point the cogs stand round. Not given out: the music box and the cogs have rooms of their own. */
const COG_ARC = MUSIC_SITE;

/** Eight cogs lying flat on an arc open to the south, from Milo's left round to his right as he faces them: lowest note first. */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  // Milo looks north, so his left is west.
  const angle = -Math.PI + (note * Math.PI) / 7;
  const x = COG_ARC.x + Math.cos(angle) * COG_ARC.radius;
  const z = COG_ARC.z + Math.sin(angle) * COG_ARC.radius;
  return { id: `city-cog-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, COG_ARC.x, COG_ARC.z + 1.5, 0, "By the singing cogs, past Iris.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `city-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** How high over the ground a star hangs that Milo catches by hopping in his racer: out of reach of a jump. */
export const HOP_STAR = 3.7;

/** A star over the road, a street or the canal. Over the canal it hangs as high above the banks as the others do above the road. */
function hopStar(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `city-star-${id}`, x, z, y: Math.max(terrainHeight(x, z), BASE_HEIGHT) + HOP_STAR, hint, ride: "driving" };
}

const coil = COILS[0];
/** Behind the tower, in the middle of the race road. */
const northRoad = roadSpot(CIRCUIT_TRACK.length * 0.49, 0);
/** On the road where it crosses the canal, to the side away from the footbridge. */
const canalRoad = { x: CIRCUIT.corners[CIRCUIT.corners.length - 1].x - 0.8, z: CANAL.z };

/** The twenty stars of the city. The first waits a few steps up the avenue from where Milo starts; three are for hopping to in the racer, and one is up on the tower. */
export const STARS: readonly StarSpec[] = [
  star("start", ...ahead(LANDS, 6.8), "Straight up the avenue from the Copper Pot."),
  hopStar("avenue", AVENUE.x, 29, "High over the avenue. Hop there in the racer!"),
  star("pavement", 3.6, 15, "Where the moving sidewalk comes to an end."),
  star("square", -9.6, 8.4, "At the edge of Switch Square, across from Greta."),
  star("footbridge", FOOTBRIDGE.x + 0.2, FOOTBRIDGE.z, "On the little bridge by the water wheel."),
  hopStar("canal", canalRoad.x, canalRoad.z, "Over the canal on the race road. Hop, racer!"),
  star("hill", HILL.x, HILL.z, "On top of the round green hill."),
  { id: "city-star-coil", x: coil.x, z: coil.z, y: coil.y + coil.capHeight + COIL_STAR_LIFT, hint: "High above the big copper spring. Bounce!" },
  star("roofs", ROOFS[1].x, ROOFS[1].z, "Up on the roofs. Hop up the reels of wire!"),
  { ...star("tower", TOWER.x, TOWER.z + 3.8, "On the tower's balcony. Ride the letter tube!"), ride: "tube" },
  star("cogs", COG_ARC.x, COG_ARC.z, "In the middle of the singing cogs."),
  star("garden", GLASS_GARDEN.x, GLASS_GARDEN.z, "In the middle of the Glass Garden."),
  star("hangar", 44.5, 69.5, "Behind Jett's hangar."),
  star("workshop", -48, -45.6, "Round the side of Ada's workshop."),
  star("north-street", 38.6, -28, "At the end of the street, past Iris the Lemur."),
  star("park-gear", PARK_GEAR.x, PARK_GEAR.z, "On the big flat gear that turns in the park."),
  star("gear-works", -43.6, -9.4, "Round the side of the Gear Works."),
  star("east-shore", 76, 4, "By the sea, across the race road from Pascal."),
  star("west-shore", -72, -40, "By the sea, across the race road from Ada's workshop."),
  hopStar("north-road", northRoad.x, northRoad.z, "Over the road behind the tower. Hop, racer!"),
];

// ---------------------------------------------------------------------------
// Milo's house and the gems
// ---------------------------------------------------------------------------

/** Milo's house here is the Copper Pot: a gum tree in a giant flowerpot, with a round door in the pot towards where he starts. */
export const HOME: HomeSpec = {
  x: HOME_SITE.x,
  z: HOME_SITE.z,
  y: terrainHeight(HOME_SITE.x, HOME_SITE.z),
  yaw: facing(HOME_SITE, { x: SPAWN.x - 2, z: SPAWN.z - 5 }),
  radius: HOME_SITE.radius,
};

/** The pot's saucer, which lies beside it, and a cushion in it for each of the joeys, in a ring. */
export const SAUCER = SAUCER_SITE;
export const JOEY_BEDS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: SAUCER.x + Math.cos(angle) * 1.1, z: SAUCER.z + Math.sin(angle) * 1.1 };
});

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `city-gem-${id}`, x, z, hint);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("roof", ROOFS[2].x + 0.6, ROOFS[2].z, "Up on the roofs, on the last one of all."),
  gem("tower", TOWER.x, TOWER.z - 3.8, "Round the back of the tower's balcony."),
  gem("gear-works", -34.5, -16.2, "Behind the Gear Works, by the houses."),
  gem("sorting", 40.6, -9.6, "Round the side of the Sorting House, by the road."),
  gem("hangar", 30.6, 72.4, "Round the back of Jett's hangar."),
  gem("garden", -48, 65.4, "Behind the Glass Garden, near the sea."),
  gem("north-shore", -36, -76.5, "By the sea, far behind Ada the Crow."),
  gem("east-shore", 69, 45, "On the shore, past the first bend of the race."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SITES, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SITES[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends of the city, each looking towards the way Milo comes. */
export const NPCS: readonly NpcSpec[] = [
  friend("kora", "Kora the Koala", "koala", { x: 0, z: 60 }),
  friend("jett", "Jett the Lynx", "lynx", { x: 12, z: 52 }),
  friend("ada", "Ada the Crow", "crow", { x: -14, z: -28 }),
  friend("gordon", "Gordon the Gorilla", "gorilla", { x: -22, z: 5 }),
  friend("greta", "Greta the Gecko", "gecko", { x: 1, z: 12 }),
  friend("iris", "Iris the Lemur", "lemur", { x: 3, z: -28 }),
  friend("pascal", "Pascal the Platypus", "platypus", { x: 17, z: 5 }),
];

function joey(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Kora's five joeys, who wandered off in five directions to look at the inventions. */
export const JOEYS: readonly LittleOneSpec[] = [
  joey("widget", "Widget", -40.2, 58.4),
  joey("gadget", "Gadget", 27.4, 66.4),
  joey("gizmo", "Gizmo", 50.6, 26.4),
  joey("sprocket", "Sprocket", -53, -30),
  joey("rivet", "Rivet", 9.4, -65.4),
];

// ---------------------------------------------------------------------------
// The clockwork robots that have run down
// ---------------------------------------------------------------------------

const robot = (id: string, x: number, z: number, turn: number, hint: string): JobSpotSpec => ({ ...jobSpot(terrainHeight, `city-robot-${id}`, x, z, hint), turn });

/** Milo's helping job here: six little clockwork robots, each stopped in the middle of what it was doing, with a key in its back to wind. */
export const ROBOTS: readonly JobSpotSpec[] = [
  robot("avenue", 10.6, 37.4, -1.33, "By the avenue, next to the race road."),
  robot("spring", -26, 26.6, 3.1, "On the back street, near the copper spring."),
  robot("west", -54, -13.4, 1.4, "By the race road, not far from the water wheels."),
  robot("tower", -12.4, -58, 0.7, "On the grass, beside the Tower of Mirrors."),
  robot("cogs", 41.6, -39.6, -0.7, "Near the singing cogs, by the race road."),
  robot("east", 47.6, 9.4, -2.1, "At the end of the street, past Pascal the Platypus."),
];

// ---------------------------------------------------------------------------
// Signpost, balloon
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };

/** The balloon comes down across the avenue from the Copper Pot, a little way ahead. */
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles along a line, close enough together that nothing gets in between them. */
function along(from: Point2, to: Point2, radius: number): ClearZone[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 2));
  return Array.from({ length: steps + 1 }, (_, k) => ({ x: from.x + ((to.x - from.x) * k) / steps, z: from.z + ((to.z - from.z) * k) / steps, radius }));
}

/** Circles where trees, bushes and the city's odds and ends must not be, so nothing important is hidden or blocked. The road and the canal are kept clear by their own distances. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SAUCER.x, z: SAUCER.z, radius: SAUCER.radius + 1.6 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, radius: 5.5 },
    { x: GLASS_GARDEN.x, z: GLASS_GARDEN.z, radius: GLASS_GARDEN.radius + 2 },
    { x: HILL.x, z: HILL.z, radius: HILL.radius },
    // The racer's bay, and the lane it leaves by.
    ...along({ x: BAY.x - 3, z: BAY.z }, { x: BAY.x + 38, z: BAY.z }, 2.6),
  ];
  // The camera starts behind Milo, looking over his shoulder.
  for (const back of [6, 10.5, 14]) zones.push({ x: SPAWN.x, z: SPAWN.z + back, radius: 5.2 });
  for (const { points, half } of PATHS) for (let i = 0; i + 1 < points.length; i++) zones.push(...along(points[i], points[i + 1], half + 1.6));
  for (const room of GAME_ROOMS) {
    const reach = Math.min(room.halfX, room.halfZ);
    // A row of circles as wide as the narrow way of the room, and one in each corner.
    zones.push(...along({ x: room.x - (room.halfX - reach), z: room.z - (room.halfZ - reach) }, { x: room.x + (room.halfX - reach), z: room.z + (room.halfZ - reach) }, reach + 1));
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) zones.push({ x: room.x + dx * room.halfX * 0.72, z: room.z + dz * room.halfZ * 0.72, radius: reach * 0.44 + 1 });
  }
  for (const bridge of BRIDGES) {
    const half = { x: (bridge.dirX * bridge.length) / 2, z: (bridge.dirZ * bridge.length) / 2 };
    zones.push(...along({ x: bridge.x - half.x, z: bridge.z - half.z }, { x: bridge.x + half.x, z: bridge.z + half.z }, bridge.width / 2 + 2));
  }
  for (const s of STARS) if (s.ride !== "tube") zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of JOEYS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const r of ROBOTS) zones.push({ x: r.x, z: r.z, radius: 4 });
  for (const c of COILS) zones.push({ x: c.x, z: c.z, radius: c.capRadius + 3.3 });
  for (const s of STEPS) zones.push({ x: s.x, z: s.z, radius: s.radius + 2.2 });
  for (const c of CHIMES) zones.push({ x: c.x, z: c.z, radius: 2.2 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of STANDING) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  return zones;
}
