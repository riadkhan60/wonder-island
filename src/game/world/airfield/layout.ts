/**
 * Everything hand-placed at Skylark Airfield, resolved against the terrain:
 * the tower, the terminal with its terrace, the windmill, the lighthouse, the
 * pine with the nest-house, the big cargo plane on its trestle, the hangars'
 * walls, the tents, the hedge that goes round and round, the World Garden's
 * lawns and hedge animals, a parked plane for every friend, the pier and the
 * footbridge, the Big Fan with its clouds and its landing cushion, the hat
 * boxes to climb, the six pinwheels, the stars, the gems, the singing
 * propellers, the friends and Suki's five gliders.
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
  CloudSpec,
  FanSpec,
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
import { CONTINENTS, continent, nearestContinent, type ContinentId, type HedgeAnimal } from "./continents";
import {
  APRON,
  BALLOON_SITE,
  BAYS,
  CARGO_SITE,
  CAUSEWAY,
  CUSHION_SITE,
  FAN_SITE,
  FRIEND_SITES,
  HANGAR,
  HANGARS,
  HAT_BOX_SITES,
  HEART_BED,
  HOME_SITE,
  LAGOON,
  LANDS,
  LIGHTHOUSE_SITE,
  MAST_SITE,
  MUSIC_SITE,
  NEST_TREE_SITE,
  PARKING,
  PATCHWORK,
  PATCHWORKS,
  PIER,
  ROCK,
  RUNWAY,
  SIGNPOST_SITE,
  SPAWN,
  SPIRAL,
  STAR_BED,
  TENTS,
  TENT_RADIUS,
  TERMINAL_SITE,
  TOWER_SITE,
  WINDMILL_SITE,
  WINDSOCK_SITE,
} from "./sites";
import { terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// What is laid on the ground: the World Garden's lawns, and the fan's grille
// ---------------------------------------------------------------------------

/** How high the continents' lawns lie: a step up from the bed of the lagoon that Milo takes without a hop. */
export const SLAB_TOP = 0.12;

/** How far the kerb of pale stone round each of them reaches out over the water: less than the narrowest strait. */
export const KERB = 0.2;

/** The Big Fan: its blades lie under a grille in the grass. */
export const BIG_FAN: FanSpec = { id: "airfield-fan", x: FAN_SITE.x, z: FAN_SITE.z, y: terrainHeight(FAN_SITE.x, FAN_SITE.z), radius: FAN_SITE.radius, top: FAN_SITE.top };
/** The grille with the frame round it: a low step up from the grass, for the blades to have room under it. */
export const FAN_GRILLE = { radius: BIG_FAN.radius + 0.36, top: BIG_FAN.y + 0.12 } as const;

/** The height of a continent's lawn or its kerb, or of the fan's grille, at a point; or -Infinity off all of them. */
export function laidGround(x: number, z: number): number {
  if (Math.hypot(x - BIG_FAN.x, z - BIG_FAN.z) <= FAN_GRILLE.radius) return FAN_GRILLE.top;
  return nearestContinent(x, z, KERB) ? SLAB_TOP : -Infinity;
}

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands at the airfield and takes up a round patch of ground. */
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

/** The control tower, its door to the south. */
export const TOWER: LandmarkSpec = landmark(TOWER_SITE, 0, 13);
/** The terminal and its terrace, looking south over the path. */
export const TERMINAL: LandmarkSpec = landmark(TERMINAL_SITE, 0, 5.4);
/** The windmill on its hill, its sails turned towards the airfield. */
export const WINDMILL: LandmarkSpec = landmark(WINDMILL_SITE, facing(WINDMILL_SITE, SPAWN), 8.6);
/** The lighthouse on its rock, its door to the footbridge. */
export const LIGHTHOUSE: LandmarkSpec = landmark(LIGHTHOUSE_SITE, facing(LIGHTHOUSE_SITE, CAUSEWAY.to), 12);
/** The tallest pine, with the gliders' round nest-house in it, its door to the south-west where Suki stands. */
export const NEST_TREE: LandmarkSpec = landmark(NEST_TREE_SITE, facing(NEST_TREE_SITE, FRIEND_SITES.suki), 14);
/** The big cargo plane on its trestle, its nose to the west. */
export const CARGO_PLANE: LandmarkSpec = landmark({ ...CARGO_SITE, radius: 8.3 }, -Math.PI / 2, 6.1);
/** The tall numbered mast beside the tower. */
export const MAST: LandmarkSpec = landmark({ ...MAST_SITE, radius: 0.4 }, 0, 22.5);
/** The striped windsock on its pole. */
export const WINDSOCK: LandmarkSpec = landmark({ ...WINDSOCK_SITE, radius: 0.16 }, 0, 5.2);

/** The three tents, as wide and as high as each other: only from above can a child tell which is which. */
export interface TentSpec extends LandmarkSpec {
  id: (typeof TENTS)[number]["id"];
}
export const STRIPED_TENTS: readonly TentSpec[] = TENTS.map((t) => ({ ...landmark({ x: t.x, z: t.z, radius: TENT_RADIUS }, t.yaw, 3.6), id: t.id }));

/** Every friend's own plane, parked near its friend. In the Ring Race they are all in the air. */
export interface ParkedPlaneSpec extends LandmarkSpec {
  id: AirfieldFriendId;
}
export const PARKED_PLANES: readonly ParkedPlaneSpec[] = (Object.keys(FRIEND_SITES) as (keyof typeof FRIEND_SITES)[]).map((id) => ({
  ...landmark({ x: PARKING[id].x, z: PARKING[id].z, radius: 2.1 }, PARKING[id].yaw, 2.1),
  id,
}));

/** Everything big and solid that is not climbed on, each alone on its own ground. */
export const LANDMARKS: readonly LandmarkSpec[] = [TOWER, TERMINAL, WINDMILL, LIGHTHOUSE, NEST_TREE, CARGO_PLANE, MAST, WINDSOCK, ...STRIPED_TENTS, ...PARKED_PLANES];

// ---------------------------------------------------------------------------
// What Milo and the plane go round
// ---------------------------------------------------------------------------

/** Something round that stands: a post, a parasol, a piece of a wall or of a hedge. */
export interface PostSpec extends Point3 {
  radius: number;
  height: number;
}

function post(x: number, z: number, radius: number, height: number): PostSpec {
  return { x, z, y: terrainHeight(x, z), radius, height };
}

/** A straight row of posts from one point to another, each touching the next. */
function row(ax: number, az: number, bx: number, bz: number, radius: number, height: number): PostSpec[] {
  const pieces = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (radius * 1.6)));
  return Array.from({ length: pieces + 1 }, (_, i) => post(ax + ((bx - ax) * i) / pieces, az + ((bz - az) * i) / pieces, radius, height));
}

/** The two long sides of each hangar, as posts: its roof comes down to the ground there. */
export const HANGAR_WALLS: readonly PostSpec[] = HANGARS.flatMap((h) =>
  [-1, 1].flatMap((side) => row(h.x - HANGAR.halfLength, h.z + side * HANGAR.radius, h.x + HANGAR.halfLength, h.z + side * HANGAR.radius, HANGAR.thick, 2)),
);

/** The terminal's walls, from corner to corner: half as wide as it is long, and further in than its terrace. */
export const TERMINAL_HOUSE = { x: TERMINAL_SITE.x, z: TERMINAL_SITE.z - 1, halfLength: 6, halfWidth: 3 } as const;
const terminalWalls: readonly PostSpec[] = [-1.4, 1.4].flatMap((aside) =>
  row(TERMINAL_HOUSE.x - 4.4, TERMINAL_HOUSE.z + aside, TERMINAL_HOUSE.x + 4.4, TERMINAL_HOUSE.z + aside, 1.6, TERMINAL.height),
);
/** The two tables under their parasols on the terrace. */
export const PARASOLS: readonly PostSpec[] = [post(-19.6, 42, 0.9, 2.6), post(-10.4, 42, 0.9, 2.6)];

/** The cargo plane's body, lengthways from west to east. */
const cargoBody: readonly PostSpec[] = row(CARGO_SITE.x - 6.6, CARGO_SITE.z, CARGO_SITE.x + 6.6, CARGO_SITE.z, 1.4, CARGO_PLANE.height);

/** How the hedge winds: from the outside in, so many times round, and how thick and how high it is. */
const WINDING = { turns: 1.6, inner: 2.25, thick: 0.3, height: 0.9, from: 0.4 } as const;
/** The hedge that goes round and round, as posts from its outer end to its inner one. */
export const SPIRAL_HEDGE: readonly PostSpec[] = Array.from({ length: 101 }, (_, i) => {
  const t = i / 100;
  // Evenly along the hedge, not evenly round: the outer turn is much longer than the inner one.
  const reach = Math.sqrt(SPIRAL.radius ** 2 + (WINDING.inner ** 2 - SPIRAL.radius ** 2) * t);
  const angle = WINDING.from + (WINDING.turns * Math.PI * 2 * (SPIRAL.radius - reach)) / (SPIRAL.radius - WINDING.inner);
  return post(SPIRAL.x + Math.cos(angle) * reach, SPIRAL.z + Math.sin(angle) * reach, WINDING.thick, WINDING.height);
});

/** How tall each hedge animal is: as big as its place lets it be, and the giraffe the tallest. */
const HEDGE_HEIGHT: Readonly<Record<HedgeAnimal, number>> = { raccoon: 2.35, llama: 2.9, stork: 2.9, giraffe: 3.6, panda: 2.6, kangaroo: 2.8, penguin: 2.2 };

/** In World Post each of them lies down on a plate and fills it: from the middle of its lawn it reaches so far to either side, and all of them so far to the north and to the south. */
export const HEDGE_LYING: { long: number; half: Readonly<Record<HedgeAnimal, number>> } = {
  long: 3.9,
  half: { raccoon: 2.75, llama: 1, stork: 1.4, giraffe: 1, panda: 2.55, kangaroo: 1.8, penguin: 3.45 },
};

/** The animals clipped out of a hedge, one in the middle of each continent. */
export interface HedgeAnimalSpec extends PostSpec {
  continent: ContinentId;
  animal: HedgeAnimal;
  yaw: number;
}
export const HEDGE_ANIMALS: readonly HedgeAnimalSpec[] = CONTINENTS.map((c) => ({
  continent: c.id,
  animal: c.animal,
  x: c.middle.x,
  z: c.middle.z,
  y: SLAB_TOP,
  // They look south, to whoever wades over from the airfield.
  yaw: 0,
  radius: 1.15,
  height: HEDGE_HEIGHT[c.animal],
}));

/** Everything hard that stands, big and slim. */
export const STANDING: readonly PostSpec[] = [
  TOWER,
  WINDMILL,
  LIGHTHOUSE,
  NEST_TREE,
  MAST,
  WINDSOCK,
  ...STRIPED_TENTS,
  ...PARKED_PLANES,
  ...HANGAR_WALLS,
  ...terminalWalls,
  ...PARASOLS,
  ...cargoBody,
  ...SPIRAL_HEDGE,
  ...HEDGE_ANIMALS,
];

// ---------------------------------------------------------------------------
// Things to climb, walk out on, bounce on and be blown up to
// ---------------------------------------------------------------------------

/** The three hat boxes beside the terminal, lowest first. */
export const HAT_BOXES: readonly StepSpec[] = HAT_BOX_SITES.map((b, i) => {
  const y = terrainHeight(b.x, b.z);
  return { id: `airfield-hat-box-${i + 1}`, x: b.x, z: b.z, y, radius: b.radius, height: terrainHeight(HAT_BOX_SITES[0].x, HAT_BOX_SITES[0].z) + b.top - y };
});

function footbridge(id: string, from: Point2, to: Point2, width: number, endHeight: number, arch: number): BridgeSpec {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const dirX = (to.x - from.x) / length;
  const dirZ = (to.z - from.z) / length;
  return { id, x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, dirX, dirZ, yaw: Math.atan2(dirX, dirZ), length, width, startHeight: terrainHeight(from.x, from.z), endHeight, arch };
}

/** The pier in the south-west, and the long footbridge to the lighthouse. */
export const BRIDGES: readonly BridgeSpec[] = [
  footbridge("airfield-pier", { x: PIER.x, z: PIER.from }, { x: PIER.x, z: PIER.to }, PIER.width, 1.2, 0),
  footbridge("airfield-footbridge", CAUSEWAY.from, CAUSEWAY.to, CAUSEWAY.width, terrainHeight(CAUSEWAY.to.x, CAUSEWAY.to.z), 0.5),
];

/** Height of a hat box, a deck, a continent's lawn or the fan's grille at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return Math.max(propHeightAt(HAT_BOXES, BRIDGES, x, z), laidGround(x, z));
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A cloud beside the fan's wind, in a direction in degrees (0 = east, 90 = south). */
function cloud(n: number, degrees: number, y: number): CloudSpec {
  const radius = 3.2;
  const out = BIG_FAN.radius + radius + 0.45;
  const angle = (degrees * Math.PI) / 180;
  return { id: `airfield-cloud-${n}`, x: BIG_FAN.x + Math.cos(angle) * out, z: BIG_FAN.z + Math.sin(angle) * out, y, radius };
}

/** Three clouds beside the wind, each higher than the one before and to another side of it. */
export const CLOUDS: readonly CloudSpec[] = [cloud(1, -20, 9.5), cloud(2, 100, 16), cloud(3, 215, 22.5)];

/** The landing cushion, with its target. */
export const CUSHIONS: readonly BouncerSpec[] = [
  { id: "airfield-cushion", x: CUSHION_SITE.x, z: CUSHION_SITE.z, y: terrainHeight(CUSHION_SITE.x, CUSHION_SITE.z), capRadius: CUSHION_SITE.radius, capHeight: 0.8, bounceSpeed: 12.5 },
];
/** How far above the cushion its star hangs: out of reach of a jump, right in the way of a bounce. */
const CUSHION_STAR_LIFT = 3.5;

/** A pinwheel with its face to where Milo comes from. */
const pinwheel = (n: number, x: number, z: number, hint: string): JobSpotSpec => ({ ...jobSpot(terrainHeight, `airfield-pinwheel-${n}`, x, z, hint), turn: facing({ x, z }, SPAWN) });

/** The six pinwheels that are stuck until Milo gives them a spin: his helping job here. The second and the fifth keep well to the side of the way into the hangars, for planes rise over them. */
export const PINWHEELS: readonly JobSpotSpec[] = [
  pinwheel(1, -7, 51, "Beside the path, before the terminal."),
  pinwheel(2, -45, 30.6, "Between the windmill and the blue hangar."),
  pinwheel(3, -47.4, 69, "On the grass above the pier."),
  pinwheel(4, -59, -21, "Between the Big Fan and the fields."),
  pinwheel(5, 58, 7.6, "Between the runway and the pine wood."),
  pinwheel(6, 63.4, -29.4, "Between the heart of flowers and the tents."),
];

// ---------------------------------------------------------------------------
// The singing propellers
// ---------------------------------------------------------------------------

/**
 * Eight propellers lying in the grass on an arc open to the south, where Milo
 * comes from: lowest note on his left as he faces them. Each whirrs on its
 * note when he steps on its hub.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI + (note * Math.PI) / 7;
  const x = MUSIC_SITE.x + Math.cos(angle) * MUSIC_SITE.radius;
  const z = MUSIC_SITE.z + Math.sin(angle) * MUSIC_SITE.radius;
  return { id: `airfield-propeller-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, MUSIC_SITE.x, MUSIC_SITE.z + 1.5, 0, "By the propellers that sing, not far from the cargo plane.");

// ---------------------------------------------------------------------------
// Milo's cabin, the signpost and the balloon
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = { x: HOME_SITE.x, z: HOME_SITE.z, y: terrainHeight(HOME_SITE.x, HOME_SITE.z), yaw: facing(HOME_SITE, SPAWN), radius: HOME_SITE.radius };
export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `airfield-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** A star up in the open air, at a height on the map: for whoever flies there, and it comes to meet him. */
function skyStar(id: string, x: number, z: number, y: number, hint: string): StarSpec {
  return { id: `airfield-star-${id}`, x, z, y, hint, ride: "flying", wide: 3.5 };
}

const cushion = CUSHIONS[0];
const topBox = HAT_BOXES[HAT_BOXES.length - 1];
const topCloud = CLOUDS[CLOUDS.length - 1];
const africa = continent("africa").middle;
const australia = continent("australia").middle;

/** The twenty stars of the airfield: fourteen for whoever goes on foot, one on a cloud and five for the plane. The first waits up the path from where Milo starts. */
export const STARS: readonly StarSpec[] = [
  star("path", ...ahead(LANDS, 5.8), "Up the path, straight ahead."),
  {
    id: "airfield-star-cushion",
    x: cushion.x,
    z: cushion.z,
    y: cushion.y + cushion.capHeight + CUSHION_STAR_LIFT,
    hint: "High above the big landing cushion. Bounce!",
  },
  star("boxes", topBox.x, topBox.z, "On top of the three hat boxes. Hop up!"),
  star("pier", PIER.x, PIER.to - 1.6, "At the end of the long pier, over the sea."),
  star("lighthouse", LIGHTHOUSE_SITE.x + 3, LIGHTHOUSE_SITE.z + 3, "By the lighthouse, over the long footbridge."),
  star("windmill", WINDMILL_SITE.x - 3.6, WINDMILL_SITE.z - 4.6, "Behind the old windmill, up on its hill."),
  star("hangar", HANGARS[0].x - 3, HANGARS[0].z, "Inside the blue hangar."),
  star("africa", africa.x + 2.7, africa.z + 0.6, "On Africa, beside the giraffe hedge."),
  star("australia", australia.x - 2.8, australia.z, "On Australia, beside the kangaroo hedge."),
  star("runway", RUNWAY.x - RUNWAY.halfLength + 3, RUNWAY.z, "At the end of the runway, near the big landing cushion."),
  star("spiral", SPIRAL.x, SPIRAL.z, "In the middle of the hedge that goes round and round."),
  star("propellers", MUSIC_SITE.x, MUSIC_SITE.z - 0.6, "In the middle of the propellers that sing."),
  star("wood", NEST_TREE_SITE.x + 5, NEST_TREE_SITE.z - 8, "In the pine wood, behind the tallest tree."),
  star("heart", HEART_BED.x, HEART_BED.z, "In the middle of the big heart of flowers."),
  { id: "airfield-star-cloud", x: topCloud.x, z: topCloud.z, y: topCloud.y + 1.2, hint: "On the highest cloud, over the Big Fan.", ride: "fan" },
  // This one is inside, and not to be had by flying over the roof.
  { ...skyStar("through", HANGARS[1].x, HANGARS[1].z, 7, "High up inside the red hangar. Fly through!"), wide: undefined },
  skyStar("light", LIGHTHOUSE_SITE.x + 10, LIGHTHOUSE_SITE.z + 11, 12, "High up beside the lighthouse. Fly there!"),
  skyStar("sea", PIER.x, PIER.to + 13, 7, "Far out over the sea, past the pier. Fly there!"),
  skyStar("garden", -28, LAGOON.z + 2, 14, "High over the World Garden. Fly there!"),
  skyStar("hill", WINDMILL_SITE.x + 7, WINDMILL_SITE.z + 9, 19, "High over the windmill's hill. Fly there!"),
];

// ---------------------------------------------------------------------------
// Gems
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `airfield-gem-${id}`, x, z, hint);

/** A spot straight out from the back of something with a front, `gap` beyond it. */
function behind(thing: Point2 & { yaw: number; radius: number }, gap: number): Point2 {
  const out = thing.radius + gap;
  return { x: thing.x - Math.sin(thing.yaw) * out, z: thing.z - Math.cos(thing.yaw) * out };
}

const cabinBack = behind(HOME, 1.6);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("cabin", cabinBack.x, cabinBack.z, "Behind Milo's cabin."),
  gem("terminal", TERMINAL_HOUSE.x, TERMINAL_HOUSE.z - 5, "Behind the terminal, next to the apron."),
  gem("mast", 19.4, 33.4, "Between the control tower and the tall mast."),
  gem("greenland", -13.1, -81.4, "On Greenland, in the World Garden."),
  gem("tents", 80.4, -28, "Behind the three striped tents."),
  gem("fields", -72, -20.8, "Between the fields of flowers."),
  gem("beach", -45.6, 82, "On the beach, beside the pier."),
  gem("cargo", CARGO_SITE.x + 6, CARGO_SITE.z + 7.4, "Behind the big cargo plane."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SITES, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SITES[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends by name, in the order they are met in the book of helpers. */
export const AIRFIELD_FRIENDS = ["suki", "amelia", "marco", "stefan", "quinn", "yasmin", "rufus"] as const;
export type AirfieldFriendId = (typeof AIRFIELD_FRIENDS)[number];

/** The seven friends of the airfield, each looking at where Milo walks up. Suki waits under the tallest pine; the others by their games. */
export const NPCS: readonly NpcSpec[] = [
  friend("suki", "Suki the Sugar Glider", "sugarglider", { x: 60, z: 36.4 }),
  friend("amelia", "Amelia the Goose", "goose", { x: 0, z: 34 }),
  friend("marco", "Marco the Macaw", "macaw", { x: -37, z: 66 }),
  friend("stefan", "Stefan the Stork", "stork", { x: 10, z: -15 }),
  friend("quinn", "Quinn the Quokka", "quokka", { x: -18, z: 45.6 }),
  friend("yasmin", "Yasmin the Yak", "yak", { x: 14, z: 46.6 }),
  friend("rufus", "Rufus the Rhino", "rhino", { x: 18, z: 57 }),
];

/** How far from the trunk the little nests lie, and how far apart round it. */
const NESTS = { out: 3.5, apart: 0.36 } as const;
/** Where the gliders sleep when they are home: five little nests round the foot of the tallest pine, on Suki's side. */
export const GLIDER_NESTS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = NEST_TREE.yaw + (i - 2) * NESTS.apart;
  return { x: NEST_TREE.x + Math.sin(angle) * NESTS.out, z: NEST_TREE.z + Math.cos(angle) * NESTS.out };
});

function glider(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Suki's five little gliders, who sailed off on the wind in five directions. */
export const GLIDERS: readonly LittleOneSpec[] = [
  glider("puff", "Puff", -78, 24),
  glider("gust", "Gust", 66, 3),
  glider("breeze", "Breeze", -50.4, 28.6),
  glider("flit", "Flit", -72, -61),
  glider("drift", "Drift", 47, 71),
];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles along a straight line, a few steps apart. */
function along(from: Point2, to: Point2, radius: number, step = 5): ClearZone[] {
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step));
  return Array.from({ length: count + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / count, z: from.z + ((to.z - from.z) * i) / count, radius }));
}

/** Circles where trees, bushes and stones must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_SITE.x, z: MUSIC_SITE.z, radius: MUSIC_SITE.radius + 2.5 },
    { x: SPIRAL.x, z: SPIRAL.z, radius: SPIRAL.radius + 2.6 },
    { x: HEART_BED.x, z: HEART_BED.z, radius: HEART_BED.radius + 2 },
    { x: STAR_BED.x, z: STAR_BED.z, radius: STAR_BED.radius + 1.5 },
    { x: ROCK.x, z: ROCK.z, radius: ROCK.top + 1 },
    { x: BIG_FAN.x, z: BIG_FAN.z, radius: BIG_FAN.radius + 5 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5]) zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  // The view up the path to the apron, and to the tower beside it, stays open.
  zones.push(...along(SPAWN, { x: 0, z: APRON.z }, 5.5), ...along(SPAWN, TOWER, 4.4));
  // Nothing stands on the airfield, nor where a plane comes in low over the grass at either end of it.
  zones.push(...along({ x: -RUNWAY.halfLength - 26, z: RUNWAY.z }, { x: RUNWAY.halfLength + 26, z: RUNWAY.z }, 13, 6));
  zones.push(...along({ x: -62, z: HANGARS[0].z }, { x: 60, z: HANGARS[0].z }, 14, 6));
  // Every bay has a clear run, and the grass round the planes that wait in the air by the mast is for looking on from.
  for (const bay of BAYS) zones.push(...along(bay, { x: bay.x + Math.sin(bay.yaw) * 20, z: bay.z + Math.cos(bay.yaw) * 20 }, 5, 4));
  zones.push(...along({ x: 24, z: 38 }, { x: 48, z: 38 }, 7, 6));
  // Room to look on from the south at the big cargo plane.
  zones.push(...along({ x: CARGO_SITE.x - 6, z: CARGO_SITE.z + 7 }, { x: CARGO_SITE.x + 6, z: CARGO_SITE.z + 7 }, 6, 6));
  for (const patch of PATCHWORKS) zones.push({ x: patch.x, z: patch.z, radius: PATCHWORK.half * 1.42 + 1 });
  for (const bridge of BRIDGES) {
    const foot = { x: bridge.x - (bridge.dirX * bridge.length) / 2, z: bridge.z - (bridge.dirZ * bridge.length) / 2 };
    zones.push(...along(foot, { x: bridge.x + (bridge.dirX * bridge.length) / 2, z: bridge.z + (bridge.dirZ * bridge.length) / 2 }, bridge.width / 2 + 2, 3));
  }
  for (const s of STARS) if (!s.ride) zones.push({ x: s.x, z: s.z, radius: 2.6 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of GLIDERS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const s of PINWHEELS) zones.push({ x: s.x, z: s.z, radius: 4 });
  for (const c of CUSHIONS) zones.push({ x: c.x, z: c.z, radius: c.capRadius + 4 });
  for (const b of HAT_BOXES) zones.push({ x: b.x, z: b.z, radius: b.radius + 2.6 });
  for (const nest of GLIDER_NESTS) zones.push({ x: nest.x, z: nest.z, radius: 2.4 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 6.2 });
  for (const thing of LANDMARKS) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2.6 });
  return zones;
}
