/**
 * Hand-placed landmarks of Builder's Town. Everything here is plain data with
 * no dependency on the terrain, so the terrain can shape itself around it.
 *
 * A new town is being built on a green island. Milo's site hut, the digger
 * shed and the balloon are in the south. The main street runs north from
 * them, across the cross street with its six half-built houses, to the town
 * square and its fountain, where Wilf lays his pipes. The quarry and its sand
 * hill are in the west, the ramp run in the south-west, the weighbridge in
 * the south-east, the building plot and its tower crane in the east, and the
 * new road with its three ditches runs north along the east side. In the
 * north, Bea's pond spills into a stream that runs east to the sea; a
 * footbridge and a road bridge cross it to the music corner.
 *
 * Five houses stand in a row on the north side of the cross street and one on
 * its south side, past the end of the weighbridge lane, each with its door to
 * paint on a porch facing the street. A street needs its verges either side,
 * so nothing that stands is nearer a street's middle than its half width and
 * verge together.
 */
import { looking } from "../looking";
import type { Point2, Spawn } from "../types";

export const SPAWN: Spawn = { x: 0, z: 60, yaw: Math.PI };
/** And how: his first look is towards Nell. */
export const LANDS = looking(SPAWN, 8);

/** Every street is this wide either side of its middle, with this much level ground beyond its kerbs. */
export const STREET = { halfWidth: 3.5, verge: 1.5 } as const;

/** The streets, as lines along their middles. The digger drives them at its fastest. */
export const STREETS: readonly (readonly Point2[])[] = [
  // The main street, north from the site hut to the town square.
  [
    { x: 0, z: 66 },
    { x: 0, z: 4 },
  ],
  // The cross street, west to east between the houses, on to the start of the new road.
  [
    { x: -44, z: 26 },
    { x: 56, z: 26 },
  ],
  // North off the cross street into the quarry.
  [
    { x: -40, z: 26 },
    { x: -40, z: 10 },
  ],
  // West off the main street to the ramp run, and east to the weighbridge.
  [
    { x: -26, z: 44 },
    { x: 20, z: 44 },
  ],
  // From the square's north-east corner to the road bridge, and on from its far end to the music corner.
  [
    { x: 10, z: -18 },
    { x: 34, z: -34 },
    { x: 34, z: -38 },
  ],
  [
    { x: 34, z: -56 },
    { x: 34, z: -62 },
  ],
];

/**
 * Footpaths of beaten earth, for walking: from the square to Bea and the
 * kits' nest by her lodge, stopping short of the nest, and from the square
 * over the footbridge to the music corner.
 */
export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: -10, z: -16 },
    { x: -18.5, z: -21.5 },
  ],
  [
    { x: -2, z: -18 },
    { x: 6, z: -28 },
    { x: 12, z: -33 },
  ],
  [
    { x: 12, z: -49 },
    { x: 18, z: -55 },
  ],
];

/** A round patch of ground kept level: fully level inside `inner`, back to the rolling grass by `outer`. */
export interface LevelDisc extends Point2 {
  inner: number;
  outer: number;
}

/** A square-cornered patch of ground kept level and paved: the square and the ground of every game. */
export interface LevelRect {
  west: number;
  east: number;
  north: number;
  south: number;
}

/** The town square, paved from side to side, with the fountain at its north end. */
export const SQUARE: LevelRect = { west: -12, east: 12, north: -18, south: 4 };

/** The fountain on the square, where Wilf's pipes bring the water. */
export const FOUNTAIN = { x: 0, z: -13, radius: 2.6 } as const;

/**
 * Wilf's pipe yard, south of the fountain: a board of pipe tiles laid in a
 * shallow trench, each tile `cell` across, with its middle here. The trench
 * is `ground`, big enough for the biggest board, four tiles by four.
 */
export const PIPE_YARD = {
  x: 0,
  z: -6,
  cell: 1.6,
  ground: { west: -3.6, east: 3.6, north: -9.6, south: -2.4 } as LevelRect,
} as const;

/**
 * The quarry, where Digby digs: a level floor of packed earth, the sand pile
 * the digger scoops from at its north-west corner, where the truck waits to
 * be filled, and the sand hill heaped up behind it.
 */
export const QUARRY = {
  ground: { west: -50, east: -24, north: -12, south: 10 } as LevelRect,
  pile: { x: -42, z: -7 },
  truck: { x: -29, z: 2, yaw: Math.PI / 2 },
  hill: { x: -46, z: -30, radius: 15, height: 5.5 },
} as const;

/**
 * The building plot, where Nell works the tower crane. The crane's hook stops
 * over a line running east from `line`, one stop every `step`: first over the
 * yard of blocks, then over the build pad. The crane's mast stands at `mast`.
 */
export const CRANE_PLOT = {
  ground: { west: 20, east: 48, north: -14, south: 4 } as LevelRect,
  line: { x: 24, z: -5, step: 1.5 },
  mast: { x: 44, z: -10 },
} as const;

/**
 * The new road, where Hazel builds bridges: it runs north from the end of the
 * cross street, and three ditches cross it, `ditches` units along it from its
 * start. The digger begins a little behind the start.
 */
export const NEW_ROAD = {
  x: 56,
  z: 30,
  yaw: Math.PI,
  length: 64,
  halfWidth: 3.5,
  ditches: [16, 32, 48] as readonly number[],
} as const;

/** The paved strip of the new road. */
export const NEW_ROAD_GROUND: LevelRect = {
  west: NEW_ROAD.x - NEW_ROAD.halfWidth,
  east: NEW_ROAD.x + NEW_ROAD.halfWidth,
  north: NEW_ROAD.z - NEW_ROAD.length,
  south: NEW_ROAD.z + 2,
};

/** The weighbridge yard, where Mabel weighs her loads: the big balance stands in the middle. */
export const SCALE_YARD = {
  ground: { west: 20, east: 34, north: 40, south: 54 } as LevelRect,
  scale: { x: 27, z: 47 },
} as const;

/**
 * The ramp run, where Sprout rolls barrels: the barrel waits at the top of the
 * ramp here, rolls `yaw` (east) down a ramp `foot` long, and on along level
 * ground marked out for it.
 */
export const RAMP_RUN = {
  ground: { west: -50, east: -22, north: 40, south: 48 } as LevelRect,
  x: -47,
  z: 44,
  yaw: Math.PI / 2,
  foot: 2.4,
} as const;

/**
 * The digger's shed, south of the ramp lane, and the bay in front of it where
 * the digger waits: a paved corner between the lane and the main street, open
 * to both. The digger points north, over the lane and up through the town, so
 * that a child who climbs in and only holds Go has a long clear way ahead.
 */
export const DIGGER_SHED = { x: -18, z: 54, radius: 4 } as const;
export const DIGGER_BAY = { x: -8, z: 51, yaw: Math.PI } as const;
export const DIGGER_BAY_GROUND: LevelRect = { west: -14, east: -3, north: 47, south: 58 };

/** Milo's site hut, its door facing where he starts, with the balloon and the signpost across the main street from it. */
export const HUT = { x: -8.2, z: 63, radius: 2.8 } as const;
export const BALLOON = { x: 11, z: 53 } as const;
export const SIGNPOST = { x: 5.5, z: 56 } as const;

/** A big soft cushion to bounce on, east of the main street, south of the weighbridge lane. */
export const CUSHION = { x: 17, z: 58 } as const;

/**
 * Bea's pond in the north: too deep to wade in the middle. Her lodge stands
 * on the bank to its south-west.
 */
export const POND = { x: -10, z: -36, radius: 8, shore: 3, bed: -1.4 } as const;
export const LODGE = { x: -25, z: -28, radius: 3.5 } as const;

/** The kits' nest of reeds, by the lodge's door, where Milo brings Bea's kits home. */
export const KIT_NEST = { x: -21, z: -24, radius: 1.6 } as const;

/**
 * The stream that runs from Bea's pond east to the sea, too deep to wade, as a
 * line along its middle: water `halfWidth` either side of it, deepening to the
 * bed in a channel down the middle, and a grassy bank `bank` wide beyond that,
 * sloping gently enough to climb.
 */
export const STREAM = {
  points: [
    { x: -4, z: -37 },
    { x: 12, z: -41 },
    { x: 34, z: -47 },
    { x: 56, z: -55 },
    { x: 84, z: -66 },
  ] as readonly Point2[],
  halfWidth: 2.2,
  bank: 3.8,
  bed: -1.2,
} as const;

/** The music corner over the stream: the singing pipe tops stand on an arc round this point. */
export const MUSIC_CORNER = { x: 22, z: -60, radius: 4.5 } as const;

/**
 * The six half-built houses: five on the north side of the cross street and
 * one on its south side, each with its door (yaw: the way the door faces)
 * towards the street, on a porch far enough out that the door is clear of
 * the walls and still off the street's verge.
 */
export const HOUSE_PLOTS: readonly (Point2 & { yaw: number })[] = [
  { x: -28, z: 15, yaw: 0 },
  { x: -14, z: 15, yaw: 0 },
  { x: 13, z: 15, yaw: 0 },
  { x: 26, z: 15, yaw: 0 },
  { x: 39, z: 15, yaw: 0 },
  { x: 40, z: 37, yaw: Math.PI },
];

/** How far a house reaches from its middle. */
export const HOUSE_RADIUS = 3.2;

/** Three stacks of bricks beside the last house on the row, each higher than the one before, to hop up. */
export const BRICK_STACKS = { x: 47, z: 16 } as const;

/** Where each friend waits. */
export const FRIEND_SPOTS = {
  bea: { x: -19.5, z: -20 },
  digby: { x: -19, z: 6 },
  nell: { x: 19.5, z: 7 },
  hazel: { x: 49, z: 34 },
  mabel: { x: 37, z: 46 },
  sprout: { x: -38, z: 53 },
  wilf: { x: 7, z: 0 },
} as const;

/** The paved places the digger drives on as fast as on a street: the square and the ground of every game. */
export const PAVED: readonly LevelRect[] = [
  SQUARE,
  QUARRY.ground,
  CRANE_PLOT.ground,
  NEW_ROAD_GROUND,
  SCALE_YARD.ground,
  RAMP_RUN.ground,
  DIGGER_BAY_GROUND,
];

/**
 * Level ground round the hut, the shed, the balloon, the signpost, the
 * cushion, the brick stacks, every house, the lodge and the kits' nest, the
 * music corner and every friend.
 */
export const LEVEL_DISCS: readonly LevelDisc[] = [
  { x: HUT.x, z: HUT.z, inner: 6, outer: 9 },
  { x: DIGGER_SHED.x, z: DIGGER_SHED.z, inner: 6.5, outer: 9.5 },
  { x: BALLOON.x, z: BALLOON.z, inner: 5, outer: 8 },
  { x: SIGNPOST.x, z: SIGNPOST.z, inner: 2.5, outer: 4.5 },
  { x: CUSHION.x, z: CUSHION.z, inner: 3.5, outer: 6 },
  { x: BRICK_STACKS.x, z: BRICK_STACKS.z, inner: 3.5, outer: 6 },
  ...HOUSE_PLOTS.map((plot) => ({ x: plot.x, z: plot.z, inner: 6, outer: 8.5 })),
  { x: LODGE.x, z: LODGE.z, inner: 5.5, outer: 8 },
  { x: KIT_NEST.x, z: KIT_NEST.z, inner: KIT_NEST.radius + 2.5, outer: KIT_NEST.radius + 4.5 },
  { x: MUSIC_CORNER.x, z: MUSIC_CORNER.z, inner: MUSIC_CORNER.radius + 3, outer: MUSIC_CORNER.radius + 6 },
  ...Object.values(FRIEND_SPOTS).map((spot) => ({ x: spot.x, z: spot.z, inner: 4.5, outer: 7.5 })),
];
