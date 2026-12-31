/**
 * Hand-placed landmarks of Turbo Canyon. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 *
 * The island is a flat red desert with a kart circuit laid round it. Milo's
 * caravan and the garage are in the south, just below the start line. The
 * circuit runs east along the south, sweeps north round an oasis, wriggles
 * through an S-bend, races west through the canyon in the north, and comes
 * back down the west side through a hairpin. Inside it are the post office,
 * the jump strip, the car park and the skittle lane; eight little houses
 * stand round the island at the eight points of the compass.
 */
import { COMPASS, type CompassPoint } from "../compass";
import { looking } from "../looking";
import type { Point2, Spawn } from "../types";

export const SPAWN: Spawn = { x: 0, z: 72, yaw: Math.PI };
/** And how: his first look is towards Zola. */
export const LANDS = looking(SPAWN, 8);

/**
 * The kart circuit: straights joined by round bends, driven anticlockwise as
 * seen on a map, so east along the start straight first. Each corner is where
 * two straights would meet, and the radius of the bend that rounds it off.
 * The middle of the straight from the last corner to the first is the start
 * line.
 */
export const CIRCUIT = {
  corners: [
    // Turn one: a long sweep left round the oasis.
    { x: 62, z: 46, radius: 22 },
    // The S-bend in the north-east: left, right, and left again into the canyon.
    { x: 62, z: -18, radius: 14 },
    { x: 40, z: -30, radius: 14 },
    { x: 36, z: -60, radius: 14 },
    // Out of the canyon and down the west side, in two wide sweeps.
    { x: -34, z: -60, radius: 30 },
    { x: -65, z: -34, radius: 24 },
    // Left into the middle of the island, and the hairpin back out of it.
    { x: -65, z: -6, radius: 13 },
    { x: -22, z: -6, radius: 11 },
    { x: -22, z: 16, radius: 11 },
    // The last corner: all the way round to the left, onto the start straight.
    { x: -56, z: 16, radius: 15 },
    { x: -56, z: 46, radius: 15 },
  ],
  /** Half the width of the road. */
  halfWidth: 5,
  /** How far past the edge of the road the ground is kept level and clear. */
  verge: 2,
} as const;

/**
 * The canyon: the banks either side of the circuit's north straight. Each is
 * a long mound along a ridge line, level for `crest` either side of the line
 * and down to the desert floor at `foot`; rocks stand along the top of it.
 */
export const CANYON_BANKS = [
  {
    id: "inner",
    ridge: [
      { x: -20, z: -45.4 },
      { x: 20, z: -45.4 },
    ] as readonly Point2[],
    height: 3.3,
    crest: 0.5,
    foot: 7.5,
  },
  {
    id: "outer",
    ridge: [
      { x: -21, z: -76 },
      { x: 21, z: -76 },
    ] as readonly Point2[],
    height: 3.6,
    crest: 1,
    foot: 8.5,
  },
] as const;

/** The oasis: a shallow pool inside turn one, with palms round it. Shallow enough to wade, and to splash a kart through. */
export const OASIS = { x: 42, z: 24, radius: 5.5, shore: 3.5, bed: -0.5 } as const;

/**
 * Soft dunes of sand, each a low round hill. Most lie in the hollow of a bend
 * of the circuit, where a kart sweeps round them; the rest are out of the way
 * in the south.
 */
export const DUNES = [
  { id: "dune-s-bend-in", x: 48, z: -9.3, radius: 5, height: 1.1 },
  { id: "dune-s-bend-out", x: 53, z: -39, radius: 6.5, height: 1.5 },
  { id: "dune-last-bend", x: -41, z: 31, radius: 7, height: 1.6 },
  { id: "dune-middle", x: 8, z: -8, radius: 6, height: 1.3 },
  { id: "dune-south-east", x: 33, z: 64, radius: 9, height: 2 },
  { id: "dune-south-west", x: -40, z: 66, radius: 8.5, height: 2.1 },
] as const;

/**
 * The post office in the middle of the island, where Humphrey sorts the
 * parcels. Its door faces south. A kart waits for its parcel `door` in front
 * of it, far enough out for the camera behind the kart to clear the post
 * office, and has `run` of open sand ahead of it there to set off across.
 */
export const POST_OFFICE = { x: -6, z: 0, radius: 3, door: 6, run: 14 } as const;


/**
 * The eight houses the parcels go to: each stands exactly in its direction
 * from the post office, as far out as the circuit and the canyon leave room.
 */
export const HOUSES: Readonly<Record<CompassPoint, Point2>> = {
  north: { x: -6, z: -32 },
  "north-east": { x: 48, z: -54 },
  east: { x: 74, z: 0 },
  "south-east": { x: 50, z: 56 },
  south: { x: -6, z: 60 },
  "south-west": { x: -58, z: 52 },
  west: { x: -72, z: 0 },
  "north-west": { x: -36, z: -30 },
};

/** How far a house reaches from its middle. */
export const HOUSE_RADIUS = 2.5;

/** How far round a mailbox the ground is kept clear of tyres, cacti and boulders, so that a kart has room to pull up beside it. */
export const MAILBOX_ROOM = 6;

/**
 * The jump strip, north of the post office: a straight run west to east, up a
 * ramp and through the air onto ten numbered landing pads. The start lines
 * are numbered back from the ramp, so the further back a kart starts, the
 * faster it is going at the ramp and the further it flies: the lines and the
 * pads are set out so that a kart picking up speed steadily from line 7
 * comes down in the middle of pad 7.
 */
export const JUMP_STRIP = {
  /** The middle line of the strip, and half its width. */
  z: -20,
  halfWidth: 3,
  /** Where the strip begins, behind the last start line, and where the run-out ends. */
  west: -48,
  east: 24,
  /** The top edge of the ramp, where a kart takes off, and how long and high the ramp is. */
  lip: -14,
  rampLength: 2.5,
  rampHeight: 1.1,
  /** The first start line is this far back from the lip, and each of the others this much further back than the one before. */
  lineStart: 7.2,
  lineGap: 2.05,
  /** The first landing pad begins this far past the lip; each pad is this long, and they lie end to end. */
  padStart: 8.5,
  padLength: 2.2,
  /** How many start lines there are, and as many landing pads. */
  count: 10,
} as const;

/** Where a start line of the jump strip is painted: line 1 is the nearest the ramp. */
export function jumpLineX(line: number): number {
  return JUMP_STRIP.lip - JUMP_STRIP.lineStart - (line - 1) * JUMP_STRIP.lineGap;
}

/** Where the middle of a landing pad of the jump strip is: pad 1 is the nearest the ramp. */
export function jumpPadX(pad: number): number {
  return JUMP_STRIP.lip + JUMP_STRIP.padStart + (pad - 0.5) * JUMP_STRIP.padLength;
}

/**
 * The car park, east of the post office: five numbered bays in a row along
 * its north side, open to the south, with a wide apron in front of them to
 * turn and reverse on.
 */
export const CAR_PARK = {
  /** The middle of the row of bays. */
  x: 28,
  /** The back of the bays, their open front, and the south edge of the apron. */
  back: -9,
  front: -3.4,
  south: 11,
  bayWidth: 3.4,
  bays: 5,
  /** How far the apron reaches east and west of the middle of the row. */
  halfWidth: 11,
} as const;

/**
 * The skittle lane, south of the post office: a straight run west to east at
 * ten big soft skittles, with a wall of hay bales behind them.
 */
export const SKITTLE_LANE = {
  z: 28,
  halfWidth: 6,
  /** Where a kart starts, where the front skittle stands, and where the hay bales are. */
  west: -10,
  head: 14,
  east: 21,
  /** How far apart skittles stand in a row, and from row to row. */
  gap: 1.3,
} as const;

/**
 * The pit lane: a paved strip along the south side of the start straight,
 * with the garage at its west end. It is kept clear from end to end, so a
 * first drive out of the garage has a long straight run.
 */
export const PIT_LANE = { west: -27, east: 24, north: 51, south: 56.5 } as const;

/** The winners' podium, on the sand south of the pit lane's east end. */
export const PODIUM = { x: 17, z: 60.5 } as const;

/** Two big tyres to bounce on: one in the village, and one in the hollow between the skittle lane and the last bend. */
export const TYRES = [
  { id: "village", x: 17, z: 72.5 },
  { id: "lane", x: -24, z: 30 },
] as const;

/** The singing barrels stand on an arc round this point, west of the caravan. */
export const BARRELS = { x: -13, z: 76, radius: 4.5 } as const;

/** The garage in the village, its door open to the pit lane, and where the kart waits in front of it, pointing east. */
export const GARAGE = { x: -24, z: 60, radius: 3.2 } as const;
export const KART_BAY = { x: -17, z: 54.2, yaw: Math.PI / 2 } as const;

/** Where each friend waits. */
export const FRIEND_SPOTS = {
  juno: { x: -20, z: 65 },
  zola: { x: 7.5, z: 58.6 },
  ozzie: { x: 52, z: 8 },
  roxy: { x: -14, z: -12 },
  humphrey: { x: -2, z: 4 },
  daisy: { x: 40, z: 4 },
  arlo: { x: -13, z: 33 },
} as const;

/**
 * Trails of packed sand. They lead from the caravan across the start line to
 * the post office and on to every friend, so a child who follows a trail on
 * foot always arrives somewhere.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  // North from the caravan, over the track a little east of the start line and its gantry, to the post office.
  [
    { x: 0, z: 72 },
    { x: 0, z: 63 },
    { x: 6, z: 56.5 },
    { x: 6, z: 40 },
    { x: 3, z: 34 },
    { x: -2, z: 22 },
    { x: -4, z: 6 },
  ],
  // West along the pit lane to the garage and Juno.
  [
    { x: 0, z: 63 },
    { x: -9, z: 65.5 },
    { x: -16.5, z: 65.5 },
  ],
  // From the caravan west to the barrels.
  [
    { x: -1, z: 72.5 },
    { x: -8, z: 75.5 },
  ],
  // From the trail to the post office, west to Arlo and his skittles.
  [
    { x: 3, z: 34 },
    { x: -9, z: 34.5 },
  ],
  // From the post office north to Roxy and the jump strip.
  [
    { x: -4, z: 6 },
    { x: -9, z: -4 },
    { x: -12, z: -9 },
  ],
  // From the post office east, past the car park to Daisy, and on to Ozzie beside the circuit.
  [
    { x: -4, z: 6 },
    { x: 8, z: 13.5 },
    { x: 24, z: 14 },
    { x: 37, z: 7 },
    { x: 49, z: 9 },
  ],
];

/** A round patch of ground kept level: fully level inside `inner`, back to the rippled sand by `outer`. */
export interface LevelDisc extends Point2 {
  inner: number;
  outer: number;
}

/** A square-cornered patch of ground kept level, and paved or painted for a game. */
export interface LevelRect {
  west: number;
  east: number;
  north: number;
  south: number;
}

/** The paved places a kart drives on as fast as on the circuit: the three game sites and the pit lane. */
export const PAVED: readonly LevelRect[] = [
  { west: JUMP_STRIP.west, east: JUMP_STRIP.east, north: JUMP_STRIP.z - JUMP_STRIP.halfWidth, south: JUMP_STRIP.z + JUMP_STRIP.halfWidth },
  { west: CAR_PARK.x - CAR_PARK.halfWidth, east: CAR_PARK.x + CAR_PARK.halfWidth, north: CAR_PARK.back, south: CAR_PARK.south },
  { west: SKITTLE_LANE.west - 2.5, east: SKITTLE_LANE.east, north: SKITTLE_LANE.z - SKITTLE_LANE.halfWidth, south: SKITTLE_LANE.z + SKITTLE_LANE.halfWidth },
  PIT_LANE,
];

/** Level ground round the village, the barrels, the post office, every house and every friend. */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  // The village: the caravan, the balloon and the south house; and the garage at the end of the pit lane.
  { x: -4, z: 64, inner: 19, outer: 24 },
  { x: GARAGE.x, z: GARAGE.z, inner: 5, outer: 8 },
  { x: BARRELS.x, z: BARRELS.z, inner: BARRELS.radius + 2.5, outer: BARRELS.radius + 5.5 },
  { x: PODIUM.x, z: PODIUM.z, inner: 4, outer: 6.5 },
  ...TYRES.map((tyre) => ({ x: tyre.x, z: tyre.z, inner: 3, outer: 5.5 })),
  // Out past where a kart waits at the door, so it waits on level ground.
  { x: POST_OFFICE.x, z: POST_OFFICE.z, inner: 10.5, outer: 13.5 },
  ...COMPASS.map((point) => ({ x: HOUSES[point].x, z: HOUSES[point].z, inner: 6, outer: 9 })),
  ...Object.values(FRIEND_SPOTS).map((spot) => ({ x: spot.x, z: spot.z, inner: 4.5, outer: 7.5 })),
];
