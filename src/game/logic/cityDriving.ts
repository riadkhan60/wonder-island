/**
 * Cogwheel City as a place to drive a hover racer: what it floats over, what
 * it can bump into, where the boost strips and the hop over the canal are,
 * and where Milo's racer waits for him. The racer's own rules know nothing of
 * the city; this is where the two meet.
 */
import { solids } from "@/game/world/clearance";
import { CIRCUIT_TRACK, GRID, HOP_LINE, LAP_LENGTH, ROAD_CALLS, raceLine, roadBend, roadNearest, roadSpot, roundTheLap, stripAt, stripOn } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { BALLOON, BRIDGES, COILS, FOOTBRIDGE, HOME, MUSIC_BOX, NPCS, REELS, ROBOTS, SIGNPOST, STEPS, supportHeight } from "@/game/world/city/layout";
import { BAY, CIRCUIT } from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight, bridgeLocal } from "@/game/world/props";
import { poseAt } from "@/game/world/track";
import { HOVER, type HoverCrossing, type HoverWorld } from "./hover";
import { HOVER_CUP, type HoverCourse, type HoverSlot } from "./hoverCup";
import type { DriveSurface, KartWorld, Round } from "./kart";

/** How far a friend, the signpost and the other small things reach, for a racer that bumps into them. */
const FRIEND_REACH = 0.8;
const POLE_REACH = 0.3;
const BOX_REACH = 0.6;
const ROBOT_REACH = 0.45;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;
/** How far apart the rounds stand that make up the footbridge's railings, and how thick each is. */
const RAILING_STEP = 0.5;
const RAILING_REACH = 0.12;

/** The footbridge's railings. A racer is too wide to go between them, so the bridge is left to those who walk. */
function railings(): Round[] {
  const { x, z, length, width, dirX, dirZ } = FOOTBRIDGE;
  const line = width / 2 - BRIDGE_RAIL_INSET;
  const count = Math.round(length / RAILING_STEP) + 1;
  return [-1, 1].flatMap((side) =>
    Array.from({ length: count }, (_, i) => {
      const along = -length / 2 + (i * length) / (count - 1);
      return { x: x + dirX * along + dirZ * side * line, z: z + dirZ * along - dirX * side * line, reach: RAILING_REACH };
    }),
  );
}

/** Everything in the city that stands still and is solid to a racer. The singing cogs and the big gear lie flat: it floats over them. */
function standing(): Round[] {
  return [
    ...solids("city"),
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POLE_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...ROBOTS.map((robot) => ({ x: robot.x, z: robot.z, reach: ROBOT_REACH })),
    ...REELS.map((reel) => ({ x: reel.x, z: reel.z, reach: reel.radius })),
    ...COILS.map((coil) => ({ x: coil.x, z: coil.z, reach: coil.capRadius })),
    ...railings(),
  ];
}

const OBSTACLES: readonly Round[] = standing();

/** What a racer is over at a point: water, the race road, or anything else there is to drive on. */
function surface(x: number, z: number): DriveSurface {
  if (terrainHeight(x, z) < WORLD.seaLevel) return "water";
  return roadNearest(x, z).distance <= CIRCUIT.halfWidth ? "road" : "sand";
}

/** What a racer at a height floats over at a point: the ground or the water on it, or any step or deck that is not well above its head. */
function floor(x: number, z: number, y: number): number {
  let height: number = Math.max(terrainHeight(x, z), WORLD.seaLevel);
  const over = y + HOVER.headroom;
  for (const step of STEPS) {
    const top = step.y + step.height;
    if (top > height && top < over && Math.hypot(x - step.x, z - step.z) <= step.radius) height = top;
  }
  for (const bridge of BRIDGES) {
    const { s, w } = bridgeLocal(bridge, x, z);
    if (Math.abs(s) > bridge.length / 2 || Math.abs(w) > bridge.width / 2) continue;
    const deck = bridgeDeckHeight(bridge, s);
    if (deck > height && deck < over) height = deck;
  }
  return height;
}

/** How straight along the road a racer must point for its hop to be meant for the canal. */
const ALONG_THE_ROAD = 0.6;
/** How far before either bank a hop is meant for it: a little longer than the painted run-up, for those who are quick to press. */
const RUN_UP = 30;

/** A hop from so little beyond the edge, down the bank, is over as well: a press, or a push from behind, may come a hair too late. */
const LATE = 1;

/** How far ahead the bank of the canal is for a racer on the run-up to it, pointing that way: 0 just beyond the edge; null anywhere else. The way the race goes, it is seen from `from` metres before it, and from so far `beside` the road. */
function ledge(x: number, z: number, yaw: number, from: number = RUN_UP, beside: (side: number) => number = () => 0): number | null {
  const road = roadNearest(x, z);
  if (road.distance > CIRCUIT.halfWidth + beside(road.side)) return null;
  const toEdge = HOP_LINE.edge - road.along;
  const toFar = road.along - HOP_LINE.far;
  const on = toEdge >= -LATE && toEdge <= from;
  if (!on && !(toFar >= -LATE && toFar <= RUN_UP)) return null;
  const pose = poseAt(CIRCUIT_TRACK, road.along);
  const way = (Math.sin(yaw) * pose.dirX + Math.cos(yaw) * pose.dirZ) * (on ? 1 : -1);
  return way > ALONG_THE_ROAD ? Math.max(0, on ? toEdge : toFar) / way : null;
}

/** The way over the canal from the edge at `along`: straight along the road, to come down on it with the whole racer. */
function over(along: number, turned: number): HoverCrossing {
  const { x, z, yaw } = roadSpot(along, 0);
  return { x, z, yaw: yaw + turned, wide: CIRCUIT.halfWidth - HOVER.radius };
}
const OVER = over(HOP_LINE.edge, 0);
const BACK_OVER = over(HOP_LINE.far, Math.PI);

/** How far beside the road there still is a way over; but only a little way to the right, where the footbridge stands. */
const beside = (side: number) => (side > 0 ? HOVER_CUP.beside : HOVER_CUP.offRoad);

/** The way over the canal from the bank a point is on. */
function crossing(x: number, z: number): HoverCrossing | null {
  const { along, side, distance } = roadNearest(x, z);
  if (distance > CIRCUIT.halfWidth + beside(side)) return null;
  return along < (HOP_LINE.edge + HOP_LINE.far) / 2 ? OVER : BACK_OVER;
}

/** In the race the canal is seen from where Jett calls it, on the road and beside it. */
const calledLedge = (x: number, z: number, yaw: number) => ledge(x, z, yaw, HOVER_CUP.callAt, beside);

/** In the race a press of Hop is kept on the road and beside it, for each metre he still has to go so much further off it, since he may still come back; and if he backs off, no further than this before the call. */
const COMES_BACK = 0.3;
const BACKED_OFF = 10;
function onTheWay(x: number, z: number): boolean {
  const { along, distance } = roadNearest(x, z);
  const toEdge = HOP_LINE.edge - along;
  if (toEdge < -LATE || toEdge > HOVER_CUP.callAt + BACKED_OFF) return false;
  return distance <= CIRCUIT.halfWidth + HOVER_CUP.beside + Math.max(0, toEdge) * COMES_BACK;
}

/** The city as its ground is to anyone who gets out of a racer: what he stands on, and what he is not to be set down in. */
export const CITY_GROUND: KartWorld = {
  support: supportHeight,
  ground: terrainHeight,
  surface,
  deepWater: WORLD.deepWaterLimit,
  obstacles: OBSTACLES,
};

/** The city as a racer floats about in it. */
export const CITY_AIR: HoverWorld = {
  floor,
  ground: terrainHeight,
  deepWater: WORLD.deepWaterLimit,
  surface,
  obstacles: OBSTACLES,
  strip: stripAt,
  ledge,
  crossing,
};

/** The height of what a racer floats over on the race road, at every half metre: the road, and the water where the canal crosses it. */
const HEIGHTS: readonly number[] = Array.from({ length: Math.ceil(LAP_LENGTH * 2) }, (_, i) => {
  const { x, z } = roadSpot((i * LAP_LENGTH) / Math.ceil(LAP_LENGTH * 2), 0);
  return Math.max(terrainHeight(x, z), WORLD.seaLevel);
});

/** Where Milo is cheered at the end of a race: in the middle of the road past the line, just before the first boost strip. */
const FRONT: HoverSlot = { along: 18.8, side: 0 };

/**
 * Where the friends wait once they are home: behind that place, the first home
 * nearest to it, on either side of the road with room for Milo to glide
 * through between them. Two by two they stand now further out and now further
 * in, so that from the front every face is seen past the one before it.
 */
const HOME_ROWS: readonly HoverSlot[] = Array.from({ length: 8 }, (_, i) => {
  const row = Math.floor(i / 2);
  return { along: FRONT.along - 2.9 - row * (HOVER_CUP.behind + 0.06), side: (i % 2 === 0 ? -1 : 1) * (row % 2 === 0 ? 3.7 : 2.7) };
});

/** The race road as the Hover Cup is raced on it. From where Jett calls the canal, a press of Hop is for the canal, and is kept until Milo is there. */
export const CITY_CUP: HoverCourse = {
  world: { ...CITY_AIR, ledge: calledLedge, keeps: onTheWay },
  lap: LAP_LENGTH,
  halfWidth: CIRCUIT.halfWidth,
  nearest: roadNearest,
  spot: roadSpot,
  bend: roadBend,
  line: raceLine,
  height: (along) => roundTheLap(HEIGHTS, along),
  strip: stripOn,
  grid: GRID,
  home: HOME_ROWS,
  front: FRONT,
  calls: ROAD_CALLS,
  canal: HOP_LINE,
};

/** Where Milo's racer waits when nobody is in it: in its bay between Jett's hangar and the race road. */
export const RACER_HOME: { x: number; z: number; yaw: number } = { x: BAY.x, z: BAY.z, yaw: BAY.yaw };
