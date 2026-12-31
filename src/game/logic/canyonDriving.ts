/**
 * Turbo Canyon as a place to drive: what is under a kart's wheels there, what
 * it can bump into, where Milo's kart waits for him, and how far round the
 * circuit a kart is. The kart's own rules know nothing of the canyon; this
 * is where the two meet.
 */
import { once, sameBut } from "@/game/core/once";
import { solids } from "@/game/world/clearance";
import { CIRCUIT_TRACK, GATE_OFFSETS, GATE_ROWS, GRID, HOME_SLOTS, LAP_LENGTH, LAP_MARKS, roadSpot } from "@/game/world/canyon/circuit";
import { WORLD } from "@/game/world/canyon/config";
import { BALLOON, FLAGS, HOME, KIT_DEN, MAILBOXES, MUSIC_BOX, NPCS, POST, SIGNPOST, STEPS, TYRE_BOUNCERS, bayX, supportHeight } from "@/game/world/canyon/layout";
import { CAR_PARK, CIRCUIT, JUMP_STRIP, KART_BAY, POST_OFFICE, SKITTLE_LANE, jumpLineX, jumpPadX } from "@/game/world/canyon/sites";
import { BASE_HEIGHT, coastRadius, drivingSurface, terrainHeight } from "@/game/world/canyon/terrain";
import { nearestNear, type TrackNearest } from "@/game/world/track";
import { KART, shoreOf, type KartWorld, type Round } from "./kart";
import type { DriverRoad } from "./kartDriver";
import type { SkittleCourse } from "./kartSkittles";
import type { CupCourse } from "./lapRace";
import type { JumpCourse } from "./longJump";
import type { PostCourse } from "./parcelPost";
import type { ParkCourse } from "./parkIt";
import { GATES, type GatesCourse } from "./sumGates";

/** How far a friend, a flagpole and the other small things reach, for a kart that bumps into them. */
const FRIEND_REACH = 0.8;
const POLE_REACH = 0.3;
const BOX_REACH = 0.6;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;

/**
 * Everything in the canyon that stands still and is solid to a kart. The
 * singing barrels are sunk level with the sand, so a kart rolls over them.
 */
function standing(): Round[] {
  return [
    ...solids("canyon"),
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POLE_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    { x: KIT_DEN.x, z: KIT_DEN.z, reach: KIT_DEN.radius },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...STEPS.map((step) => ({ x: step.x, z: step.z, reach: step.radius })),
    ...TYRE_BOUNCERS.map((tyre) => ({ x: tyre.x, z: tyre.z, reach: tyre.capRadius })),
    ...FLAGS.map((flag) => ({ x: flag.x, z: flag.z, reach: POLE_REACH })),
  ];
}
const obstacles = once(standing);

/** The canyon's ground and everything that stands on it. */
export const CANYON_ROADS: KartWorld = {
  support: supportHeight,
  ground: terrainHeight,
  surface: drivingSurface,
  deepWater: WORLD.deepWaterLimit,
  shore: shoreOf(coastRadius, KART.wade),
  get obstacles() {
    return obstacles();
  },
};

/** The same ground with more things to bump into: the other karts in a race, or the pieces of a game. */
export function withRounds(world: KartWorld, more: readonly Round[]): KartWorld {
  const all = once(() => [...world.obstacles, ...more]);
  return sameBut(world, {
    get obstacles() {
      return all();
    },
  });
}

/** Where Milo's kart waits when nobody is driving it: in its bay beside the garage, pointing along the pit lane. */
export const KART_HOME: { x: number; z: number; yaw: number } = { x: KART_BAY.x, z: KART_BAY.z, yaw: KART_BAY.yaw };

/** The circuit as a road for a driver to follow: its middle line, and how far the road reaches either side of it. */
export const CIRCUIT_ROAD: DriverRoad = { track: CIRCUIT_TRACK, halfWidth: CIRCUIT.halfWidth };

/** How far either side of where a kart was last the circuit is searched for where it is now. */
const FOLLOW_WINDOW = 30;

/**
 * A kart's place on the circuit: how far round the lap it is, how far from
 * the middle of the road, and on which side (more than nothing on the right).
 * With `hint`, how far round it was a moment ago, only the road near there is
 * looked at, so a kart is never taken to be on another stretch that happens
 * to pass close by.
 */
export function circuitPlace(x: number, z: number, hint?: number): TrackNearest {
  return nearestNear(CIRCUIT_TRACK, x, z, hint ?? 0, hint === undefined ? LAP_LENGTH : FOLLOW_WINDOW);
}

/** The Canyon Cup's course: the circuit, its stripes, the grid and where the karts pull up afterwards. */
export const CANYON_CUP: CupCourse = { world: CANYON_ROADS, road: CIRCUIT_ROAD, marks: LAP_MARKS, grid: GRID, home: HOME_SLOTS };

/** How thick the masts at the ends of a row of gates are, from their middle out. */
export const GATE_MAST_RADIUS = 0.24;

/** How far to either side of the middle of the road the masts stand: just past the outer edge of the outer gates. */
const GATE_MAST_SIDE = Math.max(...GATE_OFFSETS.map(Math.abs)) + GATES.reach;

/**
 * The masts that hold up every row of gates, one at each end of the row on
 * the edges of the road. They stand only while Sum Gates is played, when
 * they are as solid to a kart as anything else.
 */
export const GATE_MAST_ROUNDS: readonly Round[] = GATE_ROWS.flatMap((along) =>
  [-1, 1].map((side) => {
    const { x, z } = roadSpot(along, side * GATE_MAST_SIDE);
    return { x, z, reach: GATE_MAST_RADIUS };
  }),
);

/** Sum Gates' course: the circuit and its rows of gates, with their masts up, and the kart starting on the straight a little before the line, well short of the first row. */
export const CANYON_GATES: GatesCourse = { world: withRounds(CANYON_ROADS, GATE_MAST_ROUNDS), road: CIRCUIT_ROAD, rows: GATE_ROWS, offsets: GATE_OFFSETS, start: { along: -12, side: 0 } };

/** The Long Jump's strip: the ramp, the ten start lines behind it and the ten landing pads past it. */
export const CANYON_JUMP: JumpCourse = {
  z: JUMP_STRIP.z,
  ground: BASE_HEIGHT,
  lip: JUMP_STRIP.lip,
  rampLength: JUMP_STRIP.rampLength,
  rampHeight: JUMP_STRIP.rampHeight,
  lines: Array.from({ length: JUMP_STRIP.count }, (_, i) => jumpLineX(i + 1)),
  pads: Array.from({ length: JUMP_STRIP.count }, (_, i) => jumpPadX(i + 1)),
};

/** Parcel Post's round: the mailbox of every house, and the kart waiting in front of the post office door, pointing away from it. */
export const CANYON_POST: PostCourse = {
  world: CANYON_ROADS,
  start: { x: POST.x + Math.sin(POST.yaw) * (POST.radius + POST_OFFICE.door), z: POST.z + Math.cos(POST.yaw) * (POST.radius + POST_OFFICE.door), yaw: POST.yaw },
  houses: MAILBOXES.map((box) => ({ point: box.point, x: box.x, z: box.z })),
};

/** How far in front of the open ends of the bays the kart waits for its first sum. */
const PARK_RUN = 9.4;

/** Park It!'s car park: the five bays from west to east, each entered from the south, and the kart waiting on the apron in line with the middle one, facing them. */
export const CANYON_PARK: ParkCourse = {
  world: CANYON_ROADS,
  start: { x: CAR_PARK.x, z: CAR_PARK.front + PARK_RUN, yaw: Math.PI },
  bays: Array.from({ length: CAR_PARK.bays }, (_, i) => ({
    x: bayX(i),
    z: (CAR_PARK.back + CAR_PARK.front) / 2,
    yaw: Math.PI,
    halfWidth: CAR_PARK.bayWidth / 2,
    halfDepth: (CAR_PARK.front - CAR_PARK.back) / 2,
  })),
};

/** Kart Skittles' lane: the kart waiting in the middle of its west end, facing east down it at the skittles, with the wall of hay beyond them. */
export const CANYON_SKITTLES: SkittleCourse = {
  world: CANYON_ROADS,
  start: { x: SKITTLE_LANE.west, z: SKITTLE_LANE.z, yaw: Math.PI / 2 },
  run: SKITTLE_LANE.head - SKITTLE_LANE.west,
  gap: SKITTLE_LANE.gap,
  halfWidth: SKITTLE_LANE.halfWidth,
};
