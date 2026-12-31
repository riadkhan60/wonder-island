/**
 * Everything hand-placed in Storybook Castle, resolved against the terrain:
 * the castle's walls and towers, the bridges and stepping stones over the
 * moat, the maze, the jumps of the Gallop and of the park, the things of the
 * riding meadow, the stars, the gems, the cushions that sing, the sleepy
 * windows, the friends, and Esme's five dragonets.
 */
import { musicBox } from "../music";
import { hideGem, jobSpot, propHeightAt } from "../props";
import { poseAt } from "../track";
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
  BALLOON_SITE,
  BOOKS_SITE,
  BROOK,
  BROOKS,
  CASTLE,
  CORNER_TOWERS,
  COURSE_HALF,
  DEN_SITE,
  FORD,
  FRIEND_SITES,
  GATE_TOWERS,
  HALL_SITE,
  HAY_SITE,
  HILL,
  HOME_SITE,
  KITCHEN_GARDEN,
  LIBRARY_SITE,
  MAZE_SITE,
  MEADOW,
  MUSIC_SITE,
  NEST_SITE,
  NORTH_GATE,
  PATHS,
  PATH_HALF,
  PONY_SITE,
  POOL_SITE,
  POSTERN,
  SIGNPOST_SITE,
  SPAWN,
  STABLE_SITE,
  STAR_HEDGE_SITES,
  WELL_SITE,
} from "./sites";
import { COURSE, terrainHeight } from "./terrain";

function facing(from: Point2, to: Point2): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

// ---------------------------------------------------------------------------
// The castle and the buildings of the park
// ---------------------------------------------------------------------------

/** Something that stands on the land and takes up a round patch of ground. */
export interface LandmarkSpec extends Point3 {
  id: string;
  yaw: number;
  /** How far it reaches from its middle, on the ground. */
  radius: number;
}

function landmark(id: string, site: Point2 & { radius: number; yaw?: number }): LandmarkSpec {
  return { id, x: site.x, z: site.z, y: terrainHeight(site.x, site.z), yaw: site.yaw ?? 0, radius: site.radius };
}

/** The stables, their doors looking west over the grass. */
export const STABLES = landmark("stables", STABLE_SITE);
/** Esme's den: a round stone house with a round door. */
export const DEN = landmark("den", DEN_SITE);
/** The pool of soapsuds in front of it. */
export const BUBBLE_POOL = landmark("bubble-pool", POOL_SITE);
/** The well in the middle of the courtyard. */
export const WELL = landmark("well", WELL_SITE);
/** Percy's tower, half way along the west wall, where the banner to rhyme with hangs. */
export const BANNER_TOWER = landmark("banner-tower", { x: CASTLE.west, z: -8.5, radius: 2 });
/** The round towers at three corners of the castle; the library is the fourth. */
export const TOWERS: readonly LandmarkSpec[] = CORNER_TOWERS.map((site, i) => landmark(`tower-${i + 1}`, site));
/** The two towers of the gate. */
export const GATEHOUSE: readonly LandmarkSpec[] = GATE_TOWERS.map((site, i) => landmark(`gate-tower-${i + 1}`, site));
/** Suits of armour by the hall, each with a bunch of flowers in its hands. */
export const ARMOUR: readonly LandmarkSpec[] = [-1, 1].map((side) => landmark(`armour-${side < 0 ? "west" : "east"}`, { x: HALL_SITE.x + side * 7.4, z: HALL_SITE.z + HALL_SITE.halfZ + 1.2, radius: 0.45 }));

/** Every big round thing that stands on the ground and cannot be walked through. */
export const LANDMARKS: readonly LandmarkSpec[] = [STABLES, DEN, BUBBLE_POOL, WELL, BANNER_TOWER, ...TOWERS, ...GATEHOUSE, ...ARMOUR];

/** The castle's low walls, as the middle line of each: the south wall either side of the gate, the west wall either side of the postern, the north wall behind the hall and on to the library, and the east wall. */
export const WALLS: readonly FenceRun[] = [
  { ax: CASTLE.west, az: CASTLE.south, bx: GATE_TOWERS[0].x, bz: CASTLE.south },
  { ax: GATE_TOWERS[1].x, az: CASTLE.south, bx: CASTLE.east, bz: CASTLE.south },
  { ax: CASTLE.west, az: CASTLE.south, bx: CASTLE.west, bz: POSTERN.z + POSTERN.half },
  { ax: CASTLE.west, az: POSTERN.z - POSTERN.half, bx: CASTLE.west, bz: CASTLE.north },
  { ax: CASTLE.west, az: CASTLE.north, bx: NORTH_GATE.x - NORTH_GATE.half, bz: CASTLE.north },
  { ax: NORTH_GATE.x + NORTH_GATE.half, az: CASTLE.north, bx: 14, bz: CASTLE.north },
  { ax: CASTLE.east, az: -20.2, bx: CASTLE.east, bz: CASTLE.south },
];
/** The side walls of the great hall. Its back is the castle's north wall, and its front is open. */
export const HALL_WALLS: readonly FenceRun[] = [-1, 1].map((side) => {
  const x = HALL_SITE.x + side * HALL_SITE.halfX;
  return { ax: x, az: CASTLE.north, bx: x, bz: HALL_SITE.z + HALL_SITE.halfZ };
});
/** The two long tables of the hall, one along each side: the middle of each, and half its size each way. */
export const HALL_TABLES = [-1, 1].map((side) => ({ x: HALL_SITE.x + side * 7.3, z: HALL_SITE.z - 0.4, halfX: 0.65, halfZ: 2.5 }));

/** How far round the library its wall goes past its west and east sides before it is cut away: the rest is open to the south. */
export const LIBRARY_LAP = (15 * Math.PI) / 180;

/** Pumpkins in the kitchen garden, big enough to walk round. */
export const PUMPKINS: readonly (Point2 & { radius: number })[] = [
  { x: KITCHEN_GARDEN.x - 3.6, z: KITCHEN_GARDEN.z - 3.4, radius: 0.6 },
  { x: KITCHEN_GARDEN.x - 1.4, z: KITCHEN_GARDEN.z - 4.4, radius: 0.5 },
  { x: KITCHEN_GARDEN.x - 4, z: KITCHEN_GARDEN.z + 0.4, radius: 0.55 },
];

// ---------------------------------------------------------------------------
// The maze
// ---------------------------------------------------------------------------

/** How thick and how high the hedges of the maze are: low enough to see over, and to hop over. */
export const MAZE_HEDGE = { thick: 0.8, high: 1.05 } as const;

/** A line of hedge between two crossings of the maze's grid, counted from its north-west corner. */
function mazeRun(i0: number, j0: number, i1: number, j1: number): FenceRun {
  const at = (n: number, middle: number) => middle - MAZE_SITE.half + n * MAZE_SITE.cell;
  return { ax: at(i0, MAZE_SITE.x), az: at(j0, MAZE_SITE.z), bx: at(i1, MAZE_SITE.x), bz: at(j1, MAZE_SITE.z) };
}

/**
 * The hedges of the maze: three squares one inside the other. The way in is
 * in the west, through the second square in the east and into the middle from
 * the west again, and each of the two rings between them is closed at one
 * place, so there is one way round it that gets there and one that does not.
 */
export const MAZE_HEDGES: readonly FenceRun[] = [
  mazeRun(0, 0, 5, 0),
  mazeRun(5, 0, 5, 5),
  mazeRun(5, 5, 0, 5),
  mazeRun(0, 5, 0, 3),
  mazeRun(0, 2, 0, 0),
  mazeRun(1, 1, 4, 1),
  mazeRun(4, 1, 4, 2),
  mazeRun(4, 3, 4, 4),
  mazeRun(4, 4, 1, 4),
  mazeRun(1, 4, 1, 1),
  mazeRun(2, 2, 3, 2),
  mazeRun(3, 2, 3, 3),
  mazeRun(3, 3, 2, 3),
  // The two that close a ring.
  mazeRun(3, 0, 3, 1),
  mazeRun(3, 3, 3, 4),
];

/** The way in, from the end of one hedge to the end of the other. A ribbon is tied across it for as long as one of the games on Domino's back is on. */
export const MAZE_GATE: FenceRun = mazeRun(0, 2, 0, 3);

// ---------------------------------------------------------------------------
// Walls and hedges as things to bump into
// ---------------------------------------------------------------------------

/** A long thing as a row of rounds, so close that nothing slips between them. */
export function roundsAlong(run: FenceRun, reach: number): (Point2 & { reach: number })[] {
  const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
  const pieces = Math.max(1, Math.ceil(length / 0.5));
  return Array.from({ length: pieces + 1 }, (_, i) => ({ x: run.ax + ((run.bx - run.ax) * i) / pieces, z: run.az + ((run.bz - run.az) * i) / pieces, reach }));
}

/** The library's wall as rounds: from its west side round by the north to its east side, and a little further at both ends. */
function libraryRounds(reach: number): (Point2 & { reach: number })[] {
  const from = Math.PI - LIBRARY_LAP;
  const turn = Math.PI + 2 * LIBRARY_LAP;
  const pieces = Math.ceil((turn * LIBRARY_SITE.radius) / 0.5);
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = from + (turn * i) / pieces;
    return { x: LIBRARY_SITE.x + Math.cos(angle) * LIBRARY_SITE.radius, z: LIBRARY_SITE.z + Math.sin(angle) * LIBRARY_SITE.radius, reach };
  });
}

/** What stands higher than a pony and her rider, as rounds: towers, buildings and walls. A camera behind them keeps out of these. */
export function tallRounds(): (Point2 & { reach: number })[] {
  const half = CASTLE.thick / 2;
  return [
    ...LANDMARKS.filter((thing) => thing !== BUBBLE_POOL && !ARMOUR.includes(thing)).map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...[...WALLS, ...HALL_WALLS].flatMap((run) => roundsAlong(run, half)),
    ...libraryRounds(half),
  ];
}

/** Everything that cannot be walked or ridden through and is not a tree or a jump: walls, towers, tables, hedges of the maze, and the things of the meadow. */
export function standingRounds(): (Point2 & { reach: number })[] {
  return [
    ...tallRounds(),
    ...[BUBBLE_POOL, ...ARMOUR].map((thing) => ({ x: thing.x, z: thing.z, reach: thing.radius })),
    ...HALL_TABLES.flatMap((t) => roundsAlong({ ax: t.x, az: t.z - t.halfZ + t.halfX, bx: t.x, bz: t.z + t.halfZ - t.halfX }, t.halfX)),
    ...MAZE_HEDGES.flatMap((run) => roundsAlong(run, MAZE_HEDGE.thick / 2)),
    ...PUMPKINS.map((p) => ({ x: p.x, z: p.z, reach: p.radius })),
    ...Object.values(MEADOW_THINGS).map((t) => ({ x: t.x, z: t.z, reach: t.radius })),
    ...ORDER_POLES.map((pole) => ({ x: pole.x, z: pole.z, reach: 0.1 })),
    ...AVENUE.map((t) => ({ x: t.x, z: t.z, reach: AVENUE_REACH })),
    ...BUBBLE_STOPS.map((stop) => ({ x: stop.x, z: stop.z, reach: 0.45 })),
    ...ARCHES.flatMap((arch) => arch.posts.map((post) => ({ x: post.x, z: post.z, reach: ARCH.post }))),
  ];
}

/** Clipped bushes on both sides of the drive, and how far each reaches. */
export const AVENUE_REACH = 0.6;
export const AVENUE: readonly Point2[] = [62.4, 45.7, 39.4].flatMap((z) => [-3.6, 3.6].map((x) => ({ x, z })));

// ---------------------------------------------------------------------------
// Bridges and stepping stones
// ---------------------------------------------------------------------------

/** A deck from the bank outside the moat to the bank inside. */
function deck(id: string, from: Point2, to: Point2, width: number, arch: number): BridgeSpec {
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
    startHeight: terrainHeight(from.x, from.z),
    endHeight: terrainHeight(to.x, to.z),
    arch,
  };
}

/** The great bridge up to the gate, and the small one behind the castle on the way to the orchard. */
export const GREAT_BRIDGE = deck("castle-great-bridge", { x: 0, z: 29.7 }, { x: 0, z: 13.3 }, 4.6, 0.5);
export const NORTH_BRIDGE = deck("castle-north-bridge", { x: NORTH_GATE.x, z: -45.7 }, { x: NORTH_GATE.x, z: -29.3 }, 4.2, 0.35);
export const BRIDGES: readonly BridgeSpec[] = [GREAT_BRIDGE, NORTH_BRIDGE];

/** How the stepping stones lie across the ford: three rows of three, from the west bank to the castle's. */
export const STONE_ROWS = [-34, -31.5, -29] as const;
export const STONE_COLUMNS = [FORD.stones, FORD.stones + FORD.apart, FORD.stones + 2 * FORD.apart] as const;
/** How far each stone reaches, and how high its top stands out of the water. */
export const STONE = { reach: 0.85, top: 0.35 } as const;

/** The nine stepping stones, row by row, each row from north to south. */
export const STEPPING_STONES: readonly StepSpec[] = STONE_ROWS.flatMap((x, row) =>
  STONE_COLUMNS.map((z, column) => {
    const y = terrainHeight(x, z);
    return { id: `castle-stone-${row + 1}-${column + 1}`, x, z, y, radius: STONE.reach, height: STONE.top - y };
  }),
);

// ---------------------------------------------------------------------------
// Things to climb and bounce on
// ---------------------------------------------------------------------------

/** Five stacks of giant books against the east wall, each a hop up from the one before: a stair to look over the wall from. */
export const BOOK_STACKS: readonly StepSpec[] = [0, 1, 2, 3, 4].map((i) => {
  const z = BOOKS_SITE.z + i * BOOKS_SITE.step;
  return { id: `castle-books-${i + 1}`, x: BOOKS_SITE.x, z, y: terrainHeight(BOOKS_SITE.x, z), radius: 0.95, height: 0.6 * (i + 1) };
});

/** Everything to hop up on, the books first. */
export const STEPS: readonly StepSpec[] = [...BOOK_STACKS, ...STEPPING_STONES];

/** Height of a stack, a stone or a deck at a point, or -Infinity where there is only ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

/** A haystack behind the stables, springy enough to bounce on. */
export const HAYSTACKS: readonly BouncerSpec[] = [
  { id: "castle-haystack", x: HAY_SITE.x, z: HAY_SITE.z, y: terrainHeight(HAY_SITE.x, HAY_SITE.z), capRadius: 1.45, capHeight: 0.9, bounceSpeed: 12.5 },
];
const HAY_STAR_LIFT = 3.5;

// ---------------------------------------------------------------------------
// The jumps
// ---------------------------------------------------------------------------

/** Something the pony leaps: a hedge, a log, a brook or a low fence. */
export interface HurdleSpec {
  id: string;
  kind: "hedge" | "log" | "brook" | "fence";
  x: number;
  z: number;
  /** The way it is leapt: along (sin yaw, cos yaw), or straight back the other way. */
  yaw: number;
  /** Half its length, across the way it is leapt; how deep it is, along it; and how high. */
  half: number;
  deep: number;
  high: number;
}

/** A jump on the course of the Gallop: how far round the lap it is, and the first race that has it (0 for all three). */
export interface CourseHurdleSpec extends HurdleSpec {
  along: number;
  from: 0 | 1 | 2;
}

const HURDLE_SIZE = {
  hedge: { deep: 0.9, high: 0.85 },
  log: { deep: 0.8, high: 0.6 },
  brook: { deep: 2 * BROOK.half + BROOK.ease, high: 0 },
  fence: { deep: 0.3, high: 0.75 },
} as const;

/** Where the jumps of the course are: a distance round the lap, what it is, and the first race that has it. The brooks are where they run, in every race. */
const COURSE_JUMPS: readonly (readonly [number, HurdleSpec["kind"], 0 | 1 | 2])[] = [
  [66, "hedge", 0],
  [101.5, "log", 2],
  [167, "brook", 0],
  [201.5, "hedge", 1],
  [232.5, "log", 0],
  [271.5, "hedge", 2],
  [337, "brook", 0],
  [402, "hedge", 1],
];

export const COURSE_HURDLES: readonly CourseHurdleSpec[] = COURSE_JUMPS.map(([along, kind, from], i) => {
  const pose = poseAt(COURSE, along);
  return { id: `castle-jump-${i + 1}`, kind, x: pose.x, z: pose.z, yaw: Math.atan2(pose.dirX, pose.dirZ), half: COURSE_HALF + 0.2, ...HURDLE_SIZE[kind], along, from };
});

/** The jumps of one race of the Gallop, counted from 0: four a lap, then six, then all eight. */
export function hurdlesInRound(round: number): readonly CourseHurdleSpec[] {
  return COURSE_HURDLES.filter((h) => h.from <= round);
}

/** A light arch over the course. Its banner says the pace to take from there: to canter before a sharp bend, to gallop after it. The first is the start, and has a horseshoe instead of a word. */
export interface CourseArch extends Point2 {
  id: string;
  along: number;
  word: "canter" | "gallop" | null;
  /** Which way it is ridden through. */
  yaw: number;
  posts: readonly Point2[];
}

/** How far each post of an arch stands from the middle of the course, how thick it is, and how high the banner hangs. */
export const ARCH = { half: COURSE_HALF + 1.3, post: 0.16, high: 5.2 } as const;

const ARCH_WORDS = [
  [0, null],
  [19, "canter"],
  [57.6, "gallop"],
  [123, "canter"],
  [158, "gallop"],
  [225, "canter"],
  [263.6, "gallop"],
  [329.4, "canter"],
  [365, "gallop"],
] as const;

export const ARCHES: readonly CourseArch[] = ARCH_WORDS.map(([along, word], i) => {
  const { x, z, dirX, dirZ } = poseAt(COURSE, along);
  const post = (side: number) => ({ x: x - dirZ * side * ARCH.half, z: z + dirX * side * ARCH.half });
  return { id: `castle-arch-${i}`, along, word, x, z, yaw: Math.atan2(dirX, dirZ), posts: [post(-1), post(1)] };
});

/** Low hedges out in the park, each with a star high above it. */
export const STAR_HURDLES: readonly HurdleSpec[] = STAR_HEDGE_SITES.map((site) => ({ ...site, id: `castle-hedge-${site.id}`, kind: "hedge" as const, half: 2, ...HURDLE_SIZE.hedge }));

/** The three low fences of the riding meadow, each named by the sign on it. */
export type FenceSign = "star" | "moon" | "sun";
export const MEADOW_FENCES: readonly (HurdleSpec & { sign: FenceSign })[] = (
  [
    ["star", -28.6, 44.8],
    ["moon", -21, 36],
    ["sun", -14, 44.8],
  ] as const
).map(([sign, x, z]) => ({ id: `castle-meadow-${sign}`, sign, kind: "fence" as const, x, z, yaw: Math.PI / 2, half: 1.6, ...HURDLE_SIZE.fence }));

/** Every jump there is. */
export const HURDLES: readonly HurdleSpec[] = [...COURSE_HURDLES, ...STAR_HURDLES, ...MEADOW_FENCES];

/** The brooks all along their way, each stretch from one bend to the next, so that they can be leapt anywhere. */
const BROOK_STRETCHES: readonly HurdleSpec[] = BROOKS.flatMap(({ points }, brook) =>
  points.slice(1).map((b, i) => {
    const a = points[i];
    // Leapt square across the way it runs.
    const yaw = Math.atan2(a.z - b.z, b.x - a.x);
    return { id: `castle-brook-${brook + 1}-${i + 1}`, kind: "brook" as const, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw, half: Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.4, ...HURDLE_SIZE.brook };
  }),
);

/** What Domino can leap when she is ridden for fun: every hedge, log and fence, and the brooks wherever they run. */
export const FREE_HURDLES: readonly HurdleSpec[] = [...HURDLES.filter((h) => h.kind !== "brook"), ...BROOK_STRETCHES];

/** The other things of the riding meadow, that an order can name: the shed with its door and its back, the hay, the barrel, two trees and the two posts of the arch. */
export const MEADOW_THINGS = {
  shed: landmark("shed", { x: -32, z: 37.6, radius: 2, yaw: Math.PI / 2 }),
  barrel: landmark("barrel", { x: -25.6, z: 40.4, radius: 0.6 }),
  hay: landmark("hay", { x: -15.4, z: 40.4, radius: 1 }),
  treeWest: landmark("tree-west", { x: -13.6, z: 35.4, radius: 0.35 }),
  treeEast: landmark("tree-east", { x: -8.8, z: 35.4, radius: 0.35 }),
  archNorth: landmark("arch-north", { x: -21.3, z: 43.1, radius: 0.25 }),
  archSouth: landmark("arch-south", { x: -21.3, z: 46.5, radius: 0.25 }),
} as const;

/** Four poles over the road from the meadow: a flag goes up on one for each of Tabitha's orders that is done, and at other times they all fly. */
export const ORDER_POLES: readonly Point3[] = [-28.4, -25.2, -22, -18.8].map((x) => ({ x, y: terrainHeight(x, 29.1), z: 29.1 }));

// ---------------------------------------------------------------------------
// Esme's bubbles
// ---------------------------------------------------------------------------

/** A place the soap bubble goes from and comes down at: the hoop it is blown through, and where Milo stands. */
export interface BubbleStop extends Point3 {
  id: "den" | "courtyard" | "maze";
  /** What a child hears it called. */
  name: string;
  stand: Point3 & { yaw: number };
}

function bubbleStop(id: BubbleStop["id"], name: string, hoop: Point2, stand: Point2, yaw: number): BubbleStop {
  return { id, name, ...hoop, y: terrainHeight(hoop.x, hoop.z), stand: { ...stand, y: terrainHeight(stand.x, stand.z), yaw } };
}

export const BUBBLE_STOPS: readonly BubbleStop[] = [
  bubbleStop("den", "Esme's den", { x: -60.4, z: 9 }, { x: -59.2, z: 7.6 }, Math.PI / 2),
  bubbleStop("courtyard", "the courtyard", { x: 6.6, z: 9.6 }, { x: 5.4, z: 8 }, -1.7),
  bubbleStop("maze", "the middle of the maze", { x: 70.1, z: -15.1 }, { x: 68.8, z: -13.6 }, -Math.PI / 2),
];

// ---------------------------------------------------------------------------
// The cushions that sing
// ---------------------------------------------------------------------------

/** The arc the cushions lie on: open to the north, where the courtyard is. */
export const CUSHION_ARC = MUSIC_SITE;

/** Eight velvet cushions, from Milo's left round to his right as he faces them: lowest note first. */
export const CHIMES: readonly ChimeSpec[] = Array.from({ length: 8 }, (_, note) => {
  // Milo looks south, so his left is east.
  const angle = Math.PI / 2 - CUSHION_ARC.span / 2 + (note * CUSHION_ARC.span) / 7;
  const x = CUSHION_ARC.x + Math.cos(angle) * CUSHION_ARC.radius;
  const z = CUSHION_ARC.z + Math.sin(angle) * CUSHION_ARC.radius;
  return { id: `castle-cushion-${note + 1}`, x, z, y: terrainHeight(x, z), radius: 0.72, note, yaw: Math.atan2(Math.cos(angle), Math.sin(angle)) };
});

export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, CUSHION_ARC.x, CUSHION_ARC.z + 1, Math.PI, "By the singing cushions, inside the castle.");

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hint: string): StarSpec {
  return { id: `castle-star-${id}`, x, z, y: supportHeight(x, z) + 1.2, hint };
}

/** How high above the ground a star over a hedge hangs: out of reach from the top of the hedge, and just right for Milo on a leaping pony. */
const HEDGE_STAR = 4.6;
const hedgeStar = (n: 0 | 1 | 2, hint: string): StarSpec => {
  const { id, x, z } = STAR_HEDGE_SITES[n];
  return { id: `castle-star-hedge-${id}`, x, z, y: terrainHeight(x, z) + HEDGE_STAR, hint, ride: "riding" };
};

const hay = HAYSTACKS[0];
const lastStack = BOOK_STACKS[BOOK_STACKS.length - 1];

/** The twenty stars of the castle. The first waits a few steps up the drive from where Milo starts; three hang over hedges. */
export const STARS: readonly StarSpec[] = [
  star("drive", 0, 65, "Up the drive from Milo's house."),
  { id: "castle-star-haystack", x: hay.x, z: hay.z, y: hay.y + hay.capHeight + HAY_STAR_LIFT, hint: "High above the haystack behind the stables. Bounce!" },
  star("books", lastStack.x, lastStack.z, "On top of the giant books. Hop up!"),
  hedgeStar(0, "Over the hedge between the moat and Esme. Leap it on Domino!"),
  hedgeStar(1, "Over the hedge past Milo's book house. Leap it on Domino!"),
  hedgeStar(2, "Over the hedge past the balloon. Leap it on Domino!"),
  star("great-bridge", 0, 21.5, "In the middle of the great bridge."),
  star("well", 0, -11, "Behind the well in the courtyard."),
  // To one side, so that they do not stand before the tapestry and the shelf when those are played with.
  star("hall", HALL_SITE.x + 6.1, HALL_SITE.z + 1.2, "Inside the great hall."),
  star("library", LIBRARY_SITE.x + 4.5, LIBRARY_SITE.z - 0.5, "Inside the library tower."),
  star("cushions", CUSHION_ARC.x, CUSHION_ARC.z + 3.6, "In the middle of the singing cushions."),
  star("stones", -21.8, 15.9, "Over the stepping stones and round the corner tower."),
  star("north-bridge", NORTH_BRIDGE.x, NORTH_BRIDGE.z, "In the middle of the small bridge, behind the castle."),
  star("maze", MAZE_SITE.x, MAZE_SITE.z, "In the middle of the hedge maze."),
  star("orchard", HILL.x, HILL.z, "On top of Orchard Hill."),
  star("pool", -69.4, 13, "Behind the bubble pool, by Esme's den."),
  star("meadow", -24.6, 34.2, "At the castle end of the riding meadow."),
  star("sea-nw", -58, -54, "By the sea, far past Esme and her den."),
  star("sea-ne", 65, -44, "By the sea, behind the hedge maze."),
  star("sea-e", 76, 12, "By the sea, under the oak trees near the hedge maze."),
];

// ---------------------------------------------------------------------------
// Milo's house and the gems
// ---------------------------------------------------------------------------

/** Milo's house here is a big book stood open on its edges like a tent, its door towards where he starts. */
export const HOME: HomeSpec = {
  x: HOME_SITE.x,
  z: HOME_SITE.z,
  y: terrainHeight(HOME_SITE.x, HOME_SITE.z),
  yaw: facing(HOME_SITE, SPAWN),
  radius: HOME_SITE.radius,
};

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, `castle-gem-${id}`, x, z, hint);

/** Eight gems, each tucked away behind something a child can name. */
export const GEMS: readonly TreasureSpec[] = [
  gem("home", -13.2, 73.2, "Behind Milo's book house."),
  gem("den", -77, 2, "Behind Esme's den."),
  gem("stables", 37.4, 43.6, "Behind the stables."),
  gem("garden", 18.6, 5, "In a corner of the kitchen garden."),
  gem("maze", MAZE_SITE.x + 8, MAZE_SITE.z - 8, "In a corner of the hedge maze."),
  gem("orchard", -1, -83.6, "At the back of Orchard Hill."),
  gem("spring", 28.8, -47, "By the little spring, behind the castle."),
  gem("moat", -41.6, -13.6, "By the moat, close to the hedge that Domino can leap."),
];

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

function friend(id: keyof typeof FRIEND_SITES, name: string, species: NpcSpec["species"], lookAt: Point2): NpcSpec {
  const spot = FRIEND_SITES[id];
  return { id, name, species, x: spot.x, z: spot.z, y: terrainHeight(spot.x, spot.z), yaw: facing(spot, lookAt) };
}

/** The seven friends of the castle, each looking towards the way Milo comes along. */
export const NPCS: readonly NpcSpec[] = [
  friend("esme", "Esme the Dragon", "dragon", { x: -57, z: 2 }),
  friend("leo", "Leo the Lion", "lion", { x: 4, z: 40 }),
  friend("tabitha", "Tabitha the Tiger", "tiger", { x: 0, z: 42 }),
  friend("cordelia", "Cordelia the Swan", "swan", { x: -42, z: 3 }),
  friend("percy", "Percy the Peacock", "peacock", { x: -10, z: 2 }),
  friend("walter", "Walter the Wolf", "wolf", { x: -6, z: -10 }),
  friend("pandora", "Pandora the Panda", "panda", { x: 7, z: -10 }),
];

/** The friends' ids, for the games they all play in. */
export const CASTLE_FRIENDS = ["esme", "leo", "tabitha", "cordelia", "percy", "walter", "pandora"] as const;
export type CastleFriendId = (typeof CASTLE_FRIENDS)[number];

/** The dragonets' basket by the den's door, and a bed in it for each of them, in a ring. */
export const DRAGONET_NEST = NEST_SITE;
export const DRAGONET_BEDS: readonly Point2[] = Array.from({ length: 5 }, (_, i) => {
  const angle = 0.3 + (i * Math.PI * 2) / 5;
  return { x: DRAGONET_NEST.x + Math.cos(angle), z: DRAGONET_NEST.z + Math.sin(angle) };
});

function dragonet(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Esme's five dragonets, who wandered off in five directions to look at the castle. */
export const DRAGONETS: readonly LittleOneSpec[] = [
  dragonet("toasty", "Toasty", -19, -23.4),
  dragonet("dimple", "Dimple", 14, -7),
  dragonet("wisp", "Wisp", 20, 31),
  dragonet("cinder", "Cinder", MAZE_SITE.x - 2, MAZE_SITE.z - 8),
  dragonet("waffle", "Waffle", 4, -69),
];

// ---------------------------------------------------------------------------
// The sleepy windows
// ---------------------------------------------------------------------------

/** Two words that make one: half on each shutter, and the picture of the whole behind them. */
export interface JoinedWord {
  left: string;
  right: string;
}

const shutters = (word: JoinedWord, x: number, z: number, turn: number, hint: string): JobSpotSpec & { word: JoinedWord } => ({
  ...jobSpot(terrainHeight, `castle-shutters-${word.left}${word.right}`, x, z, hint),
  turn,
  word,
});

/** Milo's helping job here: six little sleepy towers, each with a pair of shutters for him to open. */
export const SHUTTERS: readonly (JobSpotSpec & { word: JoinedWord })[] = [
  shutters({ left: "rain", right: "bow" }, -16, 63.6, 1.6, "On the grass, not far from Milo's book house."),
  shutters({ left: "sun", right: "flower" }, 13.6, 9.5, Math.PI, "In the courtyard, beside the kitchen garden."),
  shutters({ left: "star", right: "fish" }, -45.4, -6, 0.45, "By the moat, near Cordelia the Swan."),
  shutters({ left: "snow", right: "man" }, 19, -50.4, -1.2, "Behind the castle, across the small bridge."),
  shutters({ left: "cup", right: "cake" }, 48.4, 21, -1.8, "On the way from the stables to the maze."),
  shutters({ left: "butter", right: "fly" }, -27, -70, 1.03, "Beside Orchard Hill, where the apple trees end."),
];

// ---------------------------------------------------------------------------
// Signpost, balloon, the pony's place
// ---------------------------------------------------------------------------

export const SIGNPOST: Point3 = { x: SIGNPOST_SITE.x, z: SIGNPOST_SITE.z, y: terrainHeight(SIGNPOST_SITE.x, SIGNPOST_SITE.z) };

/** The balloon comes down across the drive from Milo's house, a little way ahead. */
export const BALLOON: BalloonSpec = { x: BALLOON_SITE.x, z: BALLOON_SITE.z, y: terrainHeight(BALLOON_SITE.x, BALLOON_SITE.z), radius: 3.4 };

/** Where Domino waits. */
export const PONY_PLACE = { x: PONY_SITE.x, z: PONY_SITE.z, yaw: PONY_SITE.yaw } as const;

/** Fifteen apple trees round Orchard Hill, in two rings, leaving the way up from the south and the top of the hill open. */
export const ORCHARD: readonly Point2[] = [
  ...Array.from({ length: 6 }, (_, i) => ({ radius: 6.4, angle: Math.PI / 2 + 0.75 + (i * (2 * Math.PI - 1.5)) / 5 })),
  ...Array.from({ length: 9 }, (_, i) => ({ radius: 11.2, angle: Math.PI / 2 + 0.5 + (i * (2 * Math.PI - 1)) / 8 })),
]
  .map(({ radius, angle }) => ({ x: HILL.x + Math.cos(angle) * radius, z: HILL.z + Math.sin(angle) * radius }))
  .filter((tree) => tree.z > -84.5);

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles along a line, so nothing grows on it. */
function alongLine(points: readonly Point2[], radius: number): ClearZone[] {
  const zones: ClearZone[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
    for (let k = 0; k <= steps; k++) zones.push({ x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps, radius });
  }
  return zones;
}

/** Circles where trees, bushes and rocks must not be, so nothing important is hidden or blocked. The course, the brooks and the castle's own island are kept clear by their distances instead. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius + 2 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius + 1.8 },
    { x: DRAGONET_NEST.x, z: DRAGONET_NEST.z, radius: DRAGONET_NEST.radius + 1.4 },
    { x: PONY_PLACE.x, z: PONY_PLACE.z, radius: 5.5 },
    { x: MAZE_SITE.x, z: MAZE_SITE.z, radius: MAZE_SITE.half * 1.42 + 1.5 },
    { x: HILL.x, z: HILL.z, radius: HILL.radius },
  ];
  // The camera starts behind Milo, looking over his shoulder.
  for (const back of [5, 9, 13]) zones.push({ x: SPAWN.x, z: SPAWN.z + back, radius: 5.2 });
  for (const path of PATHS) zones.push(...alongLine(path, PATH_HALF + 1.6));
  for (const bridge of BRIDGES) {
    const reach = bridge.length / 2;
    const end = (s: number) => ({ x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s });
    zones.push(...alongLine([end(-reach - 3), end(reach + 3)], bridge.width / 2 + 2));
  }
  // The whole of the riding meadow, and a clear run at every hedge in the park.
  for (let x = MEADOW.x - MEADOW.halfX; x <= MEADOW.x + MEADOW.halfX; x += 4) {
    for (let z = MEADOW.z - MEADOW.halfZ; z <= MEADOW.z + MEADOW.halfZ; z += 4) zones.push({ x, z, radius: 4 });
  }
  for (const h of STAR_HURDLES) {
    const run = (d: number) => ({ x: h.x + Math.sin(h.yaw) * d, z: h.z + Math.cos(h.yaw) * d });
    zones.push(...alongLine([run(-14), run(14)], h.half + 2));
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const g of GEMS) zones.push({ x: g.x, z: g.z, radius: 2 });
  for (const little of DRAGONETS) zones.push({ x: little.x, z: little.z, radius: 2.6 });
  for (const s of SHUTTERS) zones.push({ x: s.x, z: s.z, radius: 4.8 });
  for (const h of HAYSTACKS) zones.push({ x: h.x, z: h.z, radius: h.capRadius + 3.3 });
  for (const stop of BUBBLE_STOPS) zones.push({ x: stop.x, z: stop.z, radius: 4 });
  for (const npc of NPCS) zones.push({ x: npc.x, z: npc.z, radius: 4.5 });
  for (const thing of LANDMARKS) zones.push({ x: thing.x, z: thing.z, radius: thing.radius + 2 });
  for (const arch of ARCHES) for (const post of arch.posts) zones.push({ x: post.x, z: post.z, radius: 2.7 });
  // The springs, each a small basin of stones.
  for (const brook of BROOKS) zones.push({ x: brook.points[0].x, z: brook.points[0].z, radius: 2.6 });
  return zones;
}
