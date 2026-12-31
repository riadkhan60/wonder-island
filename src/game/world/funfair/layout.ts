/**
 * Everything hand-placed at Lantern Fair, resolved against the terrain: the
 * big wheel, the helter-skelter, the carousel, the stage, the hoop stall, the
 * windmill of the golf green, the coaster's legs, the Hanging House and the
 * rail the batlings sleep from, the stalls, the painted wagons, Milo's tent,
 * the poles and strings of lanterns, the jetty, the drums to climb, the
 * jumping cloth, the six soft animals, the stars, the gems, the singing
 * lanterns, the friends and Vera's five batlings.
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
  BALL_STAND,
  CAROUSEL_SITE,
  COASTER_SITE,
  DISH,
  DRUMS,
  FRIEND_SITES,
  GOLF_SITE,
  HANGING_HOUSE_SITE,
  HELTER_SITE,
  HOME_SITE,
  HOOPS_SITE,
  JETTY,
  JUMPING_CLOTH,
  LAKE,
  LANDS,
  LANTERN_TREE_SITE,
  MUSIC_SITE,
  RAIL,
  RUN_BOWL,
  SIGNPOST_SITE,
  SPAWN,
  STAGE_SITE,
  STALL_SPOTS,
  START_ARCH,
  WAGON_SPOTS,
  WHEEL_SITE,
} from "./sites";
import { coastRadius, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

/** Something that stands at the fair and takes up a round patch of ground. */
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

/** The big wheel on the north shore, looking south over the lake. */
export const WHEEL: LandmarkSpec = landmark(WHEEL_SITE, 0, 15);
/** The helter-skelter, its slide coming down towards the path. */
export const HELTER: LandmarkSpec = landmark(HELTER_SITE, facing(HELTER_SITE, { x: -31, z: -33.5 }), 10);
/** The carousel, with its round striped roof. */
export const CAROUSEL: LandmarkSpec = landmark(CAROUSEL_SITE, facing(CAROUSEL_SITE, LAKE), 5.6);
/** The Hanging House, where the bat family lives, its porch to the south. */
export const HANGING_HOUSE: LandmarkSpec = landmark(HANGING_HOUSE_SITE, 0, 6.4);
/** The round hoop stall: a counter all the way round, a striped roof, and the pegs in the middle. */
export const HOOP_STALL: LandmarkSpec = landmark({ ...HOOPS_SITE, radius: 3.9 }, 0, 5);
/** The windmill in the middle of the golf green. */
export const WINDMILL: LandmarkSpec = landmark({ ...GOLF_SITE, radius: 1.1 }, 0, 3.6);
/** The old tree on the north hill, hung with lanterns. */
export const LANTERN_TREE: LandmarkSpec = landmark(LANTERN_TREE_SITE, 0, 9);
/** The three painted wagons the fair came in. */
export const WAGONS: readonly LandmarkSpec[] = WAGON_SPOTS.map((w) => landmark({ x: w.x, z: w.z, radius: 2.2 }, w.yaw, 3.4));

/** A stall by the way round the lake, and what is laid out on it. */
export interface StallSpec extends LandmarkSpec {
  id: string;
}
export const STALLS: readonly StallSpec[] = STALL_SPOTS.map((s) => ({ ...landmark({ x: s.x, z: s.z, radius: 1.5 }, facing(s, LAKE), 3.4), id: s.id }));

/** Everything big and solid that is not climbed on, each alone on its own ground. */
export const LANDMARKS: readonly LandmarkSpec[] = [WHEEL, HELTER, CAROUSEL, HANGING_HOUSE, HOOP_STALL, WINDMILL, LANTERN_TREE, ...WAGONS, ...STALLS];

/** The shell behind the stage, in five pieces side by side round its back. */
const SHELL = { radius: 1.15, back: 6.3, spread: 0.35 } as const;
export const STAGE_SHELL: readonly LandmarkSpec[] = Array.from({ length: 5 }, (_, i) => {
  const angle = (i - 2) * SHELL.spread;
  return landmark({ x: STAGE_SITE.x + Math.sin(angle) * SHELL.back, z: STAGE_SITE.z - Math.cos(angle) * SHELL.back, radius: SHELL.radius }, -angle, 4.6);
});

/** Something slim that stands: a pole, or a leg of the coaster. */
export interface PostSpec extends Point3 {
  radius: number;
  height: number;
}

/** The legs the coaster's track lies on, in pairs, kept out of the valley the run goes down. The first are its station's. */
export const COASTER_LEGS: readonly PostSpec[] = [27.4, 31.4, 35.4, 39.4, 42.2, 56.2, 60.8].map((x) => ({
  x,
  z: COASTER_SITE.z,
  y: terrainHeight(x, COASTER_SITE.z),
  radius: 0.75,
  height: COASTER_SITE.deck - terrainHeight(x, COASTER_SITE.z),
}));

/** The low end of the coaster is boarded up to its deck: from where to where, eastward. */
export const COASTER_BOARDED = { from: COASTER_SITE.from - 1.4, to: COASTER_SITE.from + 14.76 } as const;
/** The same boards and the steps before them as a row of posts, close enough together that not even a ball slips in between. */
const coasterBoards: readonly PostSpec[] = Array.from({ length: 14 }, (_, i) => {
  const x = COASTER_BOARDED.from - 0.5 + i * 1.25;
  return { x, z: COASTER_SITE.z, y: terrainHeight(x, COASTER_SITE.z), radius: 0.95, height: COASTER_SITE.deck - terrainHeight(x, COASTER_SITE.z) };
});

// ---------------------------------------------------------------------------
// Poles and strings of lanterns
// ---------------------------------------------------------------------------

function pole(x: number, z: number, height: number): PostSpec {
  return { x, z, y: terrainHeight(x, z), radius: 0.14, height };
}

/**
 * How high the poles of the fair are, and the two that carry the arch over the
 * run's starting line. The strings hang about as high as the camera is that
 * follows Milo, so that the near ones are seen along the top of the picture
 * and not across whoever he walks up to.
 */
const POLE_HEIGHT = 5.6;
const ARCH_HEIGHT = 6.6;
/** Pairs of poles down both sides of the promenade: how far apart, and where. */
const PROMENADE = { aside: 2.5, at: [70.6, 63.2, 48, 43.6] } as const;
/** The ring of poles between the lake and the way round it. The jetty comes through where the first would stand. */
const LAKE_POLES = { count: 14, radius: 19.4 } as const;

const promenadePoles = PROMENADE.at.flatMap((z) => {
  // Past the run the promenade bends towards the middle of the lake.
  const x = z > 46 ? -4 : -4 + ((46 - z) / 8) * 4;
  return [pole(x - PROMENADE.aside, z, POLE_HEIGHT), pole(x + PROMENADE.aside, z, POLE_HEIGHT)];
});
const lakePoles = Array.from({ length: LAKE_POLES.count }, (_, i) => {
  const a = ((i + 0.5) / LAKE_POLES.count) * Math.PI * 2;
  return pole(LAKE.x + Math.sin(a) * LAKE_POLES.radius, LAKE.z + Math.cos(a) * LAKE_POLES.radius, POLE_HEIGHT);
});

/** Every pole that carries lanterns: down the promenade, round the lake, and over the starting line of the run. */
export const LANTERN_POLES: readonly PostSpec[] = [
  ...promenadePoles,
  ...lakePoles,
  pole(START_ARCH.x, START_ARCH.north, ARCH_HEIGHT),
  pole(START_ARCH.x, START_ARCH.south, ARCH_HEIGHT),
];

/** A string of lanterns between two of the poles, and how far it hangs down in its middle. */
export interface StringSpec {
  from: number;
  to: number;
  sag: number;
}

const ARCH_AT = promenadePoles.length + lakePoles.length;
/** The two poles of the arch over the run's starting line. */
export const START_ARCH_POLES = [ARCH_AT, ARCH_AT + 1] as const;
export const LANTERN_STRINGS: readonly StringSpec[] = [
  // Across the promenade from side to side, and along it.
  ...PROMENADE.at.map((_, i) => ({ from: i * 2, to: i * 2 + 1, sag: 0.35 })),
  { from: 0, to: 2, sag: 0.5 },
  { from: 1, to: 3, sag: 0.5 },
  { from: 4, to: 6, sag: 0.4 },
  { from: 5, to: 7, sag: 0.4 },
  // All round the lake, but for the gap the jetty comes through and the one across from it, before the big wheel.
  ...lakePoles
    .slice(1)
    .map((_, i) => ({ from: promenadePoles.length + i, to: promenadePoles.length + i + 1, sag: 0.75 }))
    .filter((_, i) => i !== LAKE_POLES.count / 2 - 1),
  { from: START_ARCH_POLES[0], to: START_ARCH_POLES[1], sag: 0.9 },
];

/** Everything hard that stands, big and slim: what Milo and the ball go round. */
export const STANDING: readonly (Point3 & { radius: number; height: number })[] = [...LANDMARKS, ...STAGE_SHELL, ...COASTER_LEGS, ...coasterBoards, ...LANTERN_POLES];

// ---------------------------------------------------------------------------
// Things to climb, walk out on and bounce on
// ---------------------------------------------------------------------------

/** The three show drums between the stage and the carousel, lowest first. */
export const SHOW_DRUMS: readonly StepSpec[] = DRUMS.map((d, i) => {
  const y = terrainHeight(d.x, d.z);
  return { id: `funfair-drum-${i + 1}`, x: d.x, z: d.z, y, radius: d.radius, height: terrainHeight(DRUMS[0].x, DRUMS[0].z) + d.top - y };
});

/** The jetty at the end of the promenade, out over the lake. */
export const BRIDGES: readonly BridgeSpec[] = [
  {
    id: "funfair-jetty",
    x: JETTY.x,
    z: (JETTY.from + JETTY.to) / 2,
    dirX: 0,
    dirZ: -1,
    yaw: 0,
    length: JETTY.from - JETTY.to,
    width: JETTY.width,
    startHeight: terrainHeight(JETTY.x, JETTY.from),
    endHeight: 1.1,
    arch: 0,
  },
];

/** Height of a drum or the jetty's deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(SHOW_DRUMS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** The jumping cloth, stretched on its ring. */
export const JUMPING_CLOTHS: readonly BouncerSpec[] = [
  { id: "funfair-cloth", x: JUMPING_CLOTH.x, z: JUMPING_CLOTH.z, y: terrainHeight(JUMPING_CLOTH.x, JUMPING_CLOTH.z), capRadius: JUMPING_CLOTH.radius, capHeight: 0.6, bounceSpeed: 12.5 },
];
/** How far above the cloth its star hangs: out of reach of a jump, right in the way of a bounce. */
const CLOTH_STAR_LIFT = 3.5;

/** The six soft animals that lie flat until Milo pumps them up: his helping job here. */
export const SOFT_ANIMALS: readonly JobSpotSpec[] = [
  jobSpot(terrainHeight, "funfair-animal-1", -12.5, 40.5, "Beside the lantern path, before the lake."),
  jobSpot(terrainHeight, "funfair-animal-2", 15.6, 41.6, "Between the lantern path and the coaster."),
  jobSpot(terrainHeight, "funfair-animal-3", -15, -32.5, "Between the big wheel and the big slide."),
  jobSpot(terrainHeight, "funfair-animal-4", 33.4, 23.2, "Between the golf green and the coaster."),
  jobSpot(terrainHeight, "funfair-animal-5", -73, -8, "Across the marble run, far past Nina's stage."),
  jobSpot(terrainHeight, "funfair-animal-6", 73, 33, "Across the marble run, past the end of the coaster."),
];

/** How a pumped-up animal bounces: its round back, how high it is, and how gently it sends Milo up. */
export const ANIMAL_BOUNCE = { capRadius: 1.25, capHeight: 1.15, bounceSpeed: 10.5 } as const;

// ---------------------------------------------------------------------------
// The singing lanterns
// ---------------------------------------------------------------------------

/**
 * Eight lanterns set in the grass on an arc open to the south, where Milo
 * comes from: lowest note on his left as he faces them. Their tops are flat
 * enough to step onto.
 */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  const angle = Math.PI + (note * Math.PI) / 7;
  const x = MUSIC_SITE.x + Math.cos(angle) * MUSIC_SITE.radius;
  const z = MUSIC_SITE.z + Math.sin(angle) * MUSIC_SITE.radius;
  return { id: `funfair-lantern-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.75, note };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, MUSIC_SITE.x, MUSIC_SITE.z + 1.5, 0, "By the lanterns that sing, near Posy.");

// ---------------------------------------------------------------------------
// Milo's tent, the signpost and the balloon
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = { x: HOME_SITE.x, z: HOME_SITE.z, y: terrainHeight(HOME_SITE.x, HOME_SITE.z), yaw: facing(HOME_SITE, SPAWN), radius: HOME_SITE.radius };
export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `funfair-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** A star on the ground near the edge of the island, in a direction given in degrees (0 = east, 90 = south). */
function edgeStar(id: string, degrees: number, hint: string): StarSpec {
  const angle = (degrees * Math.PI) / 180;
  const reach = coastRadius(angle) * 0.9;
  return star(id, Math.cos(angle) * reach, Math.sin(angle) * reach, hint);
}

const cloth = JUMPING_CLOTHS[0];
const topDrum = SHOW_DRUMS[SHOW_DRUMS.length - 1];

/** The twenty stars of the fair. The first waits a few steps up the lantern path from where Milo starts. */
export const STARS: readonly StarSpec[] = [
  star("promenade", ...ahead(LANDS, 8.6), "Up the lantern path, straight ahead."),
  {
    id: "funfair-star-cloth",
    x: cloth.x,
    z: cloth.z,
    y: cloth.y + cloth.capHeight + CLOTH_STAR_LIFT,
    hint: "High above the jumping cloth. Bounce!",
  },
  star("drums", topDrum.x, topDrum.z, "On top of the three show drums. Hop up!"),
  star("jetty", JETTY.x, JETTY.to + 1.2, "At the end of the jetty, out over the lake."),
  star("dish", DISH.x, DISH.z, "In the middle of the big grassy dish."),
  star("bowl", RUN_BOWL.x + 1, 68.6, "High up the side of the marble run's bowl."),
  star("hilltop", 49.2, -9, "On the grassy hilltop, along the short way."),
  star("long-way", 70.4, -3, "In the marble run, on the big bend near the sea."),
  // Behind the coaster and not under it, where its light would stand before the hills that are played with.
  star("valley", 53.2, 26.9, "In the marble run, in the valley behind the coaster."),
  star("north-run", -8, -51.4, "In the marble run, far behind the big wheel."),
  star("west-run", -48.6, 8, "In the marble run, behind the carousel."),
  star("stage", -31, -26.4, "Behind the stage."),
  star("carousel", -36.6, 18.6, "Behind the carousel."),
  star("lanterns", MUSIC_SITE.x, MUSIC_SITE.z - 0.6, "In the middle of the lanterns that sing."),
  star("wheel", 0, -36.4, "Behind the big wheel."),
  star("hoops", 33.4, -19.4, "Behind the hoop stall."),
  star("tree", LANTERN_TREE_SITE.x + 3, LANTERN_TREE_SITE.z + 5, "By the old tree that is hung with lanterns."),
  star("wagons", -39, 77.6, "Behind the painted wagons."),
  edgeStar("sea-w", 168, "By the sea, far past the carousel."),
  edgeStar("sea-ne", -38, "By the sea, far past Vera the Bat."),
];

// ---------------------------------------------------------------------------
// Gems
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `funfair-gem-${id}`, x, z, hint);

/** A spot straight out from the back of something with a front, `gap` beyond it. */
function behind(thing: Point2 & { yaw: number; radius: number }, gap: number): Point2 {
  const out = thing.radius + gap;
  return { x: thing.x - Math.sin(thing.yaw) * out, z: thing.z - Math.cos(thing.yaw) * out };
}

const tentBack = behind(HOME, 1.6);
const houseBack = behind(HANGING_HOUSE, 1.6);
const helterBack = behind(HELTER, 1.5);
const cocoaBack = behind(STALLS[1], 1.5);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("tent", tentBack.x, tentBack.z, "Behind Milo's tent."),
  gem("house", houseBack.x, houseBack.z, "Behind the Hanging House."),
  gem("helter", helterBack.x, helterBack.z, "Behind the big slide."),
  gem("cocoa", cocoaBack.x, cocoaBack.z, "Behind the cocoa stall."),
  gem("coaster", 62.6, 37.6, "Beside the far end of the coaster."),
  gem("green", 39, 17.4, "Up the bank behind the golf green."),
  gem("dish", -38.6, 41.6, "Between the grassy dish and the marble run."),
  gem("north", 30, -74, "By a pink tree, across the marble run from Vera."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SITES, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SITES[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends of the fair, each looking at where Milo walks up. Vera waits by the Hanging House; the others by their games. */
export const NPCS: readonly NpcSpec[] = [
  friend("vera", "Vera the Bat", "bat", { x: 24, z: -28 }),
  friend("paco", "Paco the Pangolin", "pangolin", { x: -4, z: 66 }),
  friend("posy", "Posy the Possum", "possum", { x: 22, z: 30 }),
  friend("kiri", "Kiri the Kiwi", "kiwi", { x: 17, z: 14 }),
  friend("tulip", "Tulip the Tapir", "tapir", { x: 16, z: -14 }),
  friend("wallace", "Wallace the Wombat", "wombat", { x: 5, z: -18 }),
  friend("nina", "Nina the Nightingale", "nightingale", { x: -17, z: -9 }),
];

/** Where the batlings hang when they are home: side by side along the rail in front of the Hanging House. */
export const BATLING_BEDS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => ({ x: RAIL.x + (i - 2) * RAIL.gap, z: RAIL.z }));
/** How high that rail is on the map: high enough for the smallest of them to hang well clear of the grass. */
export const BATLING_RAIL = Math.max(...BATLING_BEDS.map((bed) => terrainHeight(bed.x, bed.z))) + 1.95;

function batling(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Vera's five batlings, who fluttered off to see the lights in five directions. */
export const BATLINGS: readonly LittleOneSpec[] = [
  batling("dusky", "Dusky", -18.6, 48),
  batling("velvet", "Velvet", -43.6, -28),
  batling("echo", "Echo", 78, -18),
  batling("inky", "Inky", -66, 41),
  batling("tinsel", "Tinsel", 36, 42.4),
];

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees, bushes and stones must not be, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: MUSIC_SITE.x, z: MUSIC_SITE.z, radius: MUSIC_SITE.radius + 2.5 },
    { x: RAIL.x, z: RAIL.z, radius: 4 },
    { x: BALL_STAND.x, z: BALL_STAND.z, radius: 4.5 },
    // Nothing grows in the lake or round its edge, in the dish or on its rim.
    { x: LAKE.x, z: LAKE.z, radius: LAKE.radius + 9 },
    { x: DISH.x, z: DISH.z, radius: DISH.radius + 2.5 },
    { x: STAGE_SITE.x, z: STAGE_SITE.z, radius: STAGE_SITE.radius + 1.5 },
    { x: GOLF_SITE.x, z: GOLF_SITE.z, radius: GOLF_SITE.radius + 1.5 },
    // The bowl of the run, which the coaster is looked at over.
    { x: RUN_BOWL.x, z: RUN_BOWL.z - 2, radius: 13 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way, nor right behind it.
  for (const back of [6, 10.5]) zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  // The view from where Milo lands to the big wheel stays open: wider the further it goes, as the wheel fills more of it.
  for (let t = 0.12; t < 0.9; t += 0.045) zones.push({ x: SPAWN.x + (WHEEL_SITE.x - SPAWN.x) * t, z: SPAWN.z + (WHEEL_SITE.z - SPAWN.z) * t, radius: 3.4 + 7.4 * t });
  // Room to look on from the south at every game that is played standing, and at the two rides.
  for (const site of [STAGE_SITE, HOOPS_SITE, GOLF_SITE, CAROUSEL_SITE]) zones.push({ x: site.x, z: site.z + site.radius + 4, radius: 5.5 });
  zones.push({ x: HELTER_SITE.x + 8, z: HELTER_SITE.z + 4, radius: 6 });
  for (let x = COASTER_SITE.from - 2; x <= COASTER_SITE.to + 1; x += 4) for (const out of [0, 6, 12]) zones.push({ x, z: COASTER_SITE.z + out, radius: 4.4 });
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.6 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of BATLINGS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const s of SOFT_ANIMALS) zones.push({ x: s.x, z: s.z, radius: 4 });
  for (const c of JUMPING_CLOTHS) zones.push({ x: c.x, z: c.z, radius: c.capRadius + 3.3 });
  for (const d of SHOW_DRUMS) zones.push({ x: d.x, z: d.z, radius: d.radius + 2.6 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 6.2 });
  for (const thing of [...LANDMARKS, ...STAGE_SHELL]) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2.6 });
  for (const thing of [...LANTERN_POLES, ...COASTER_LEGS]) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2.9 });
  return zones;
}
