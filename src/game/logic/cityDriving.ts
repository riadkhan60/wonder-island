/**
 * Cogwheel City as a place to drive a hover racer: what it floats over, what
 * it can bump into, where the boost strips and the hop over the canal are,
 * and where Milo's racer waits for him. The racer's own rules know nothing of
 * the city; this is where the two meet.
 */
import { once, sameBut } from "@/game/core/once";
import { solids } from "@/game/world/clearance";
import { CIRCUIT_TRACK, GRID, HOP_LINE, LAP_LENGTH, ROAD_CALLS, raceLine, roadBend, roadNearest, roadSpot, roundTheLap, stripAt, stripOn } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { BALLOON, BRIDGES, COILS, FOOTBRIDGE, HOME, MUSIC_BOX, NPCS, REELS, ROBOTS, SIGNPOST, STEPS, supportHeight } from "@/game/world/city/layout";
import {
  BAY,
  BEAM_COURT,
  CIRCUIT,
  COURT_REST,
  GEAR_BOARD,
  GEAR_WORKS_SITE,
  GEAR_WORKS_WALLS,
  ROBOT_REST,
  SORTING_SITE,
  SORTING_WALLS,
  SORT_BELT,
  SORT_BOXES,
  SPARK_BOARD,
  SWITCH_SITE,
  WHEEL_SITE,
  yardX,
  yardZ,
} from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { BRIDGE_RAIL_INSET, bridgeDeckHeight, bridgeLocal } from "@/game/world/props";
import { poseAt } from "@/game/world/track";
import type { Point2 } from "@/game/world/types";
import { BEAMS } from "./beamCourt";
import { HOVER, type HoverCrossing, type HoverWorld } from "./hover";
import { HOVER_CUP, type HoverCourse, type HoverSlot, type HoverWays } from "./hoverCup";
import type { DriveSurface, KartWorld, Round } from "./kart";
import { PONY } from "./pony";
import { comesOut, follow, scoutFor, straightOn, trailTo, trailToRoad, type TrailGround } from "./ponyTrail";

/** How far a friend, the signpost and the other small things reach, for a racer that bumps into them. */
const FRIEND_REACH = 0.8;
const POLE_REACH = 0.3;
const BOX_REACH = 0.6;
const ROBOT_REACH = 0.45;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;
/** How far apart the rounds stand that make up something long, and how thick those of the footbridge's railings are. */
const ROW_STEP = 0.5;
const RAILING_REACH = 0.12;
/** How thick a game's upright board is with its posts, and how far beyond the board itself they stand to either side of it and behind it. */
const BOARD = { reach: 0.2, posts: 0.28, back: 0.1 } as const;
/** The sorter: before its boxes the belt with the lever beyond the end of it, and the boxes themselves with the sign behind them, two rows deep. */
const BELT_REACH = 0.45;
const LEVER_OUT = 1.98;
const BOX_ROW_REACH = 0.5;
const SIGN_BACK = 0.29;
/** Tock and Tick in their yard, and a crate, square as it is. */
const YARD_ROBOT_REACH = 0.62;
const CRATE_REACH = 0.7;
/** The corners of a house with walls that stick out of the round it is taken for; and how thick a wall is, and how far the water wheel's stand reaches. */
const CORNER_REACH = 0.5;
const WALL = 0.08;
const WHEEL_STAND = { half: 3.6, deep: WHEEL_SITE.halfWidth + 0.46 } as const;

/** A row of rounds from one end of something long to the other, so close together that nothing gets in between them. */
function row(from: Point2, to: Point2, reach: number): Round[] {
  const count = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / ROW_STEP);
  return Array.from({ length: count + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / count, z: from.z + ((to.z - from.z) * i) / count, reach }));
}

/** Something that stands across the city, from its west end to its east end. */
const across = (west: number, east: number, z: number, reach: number) => row({ x: west + reach, z }, { x: east - reach, z }, reach);

/** The four corners of something square, so far to the east and west of its middle and to the south and north of it. */
const corners = ({ x, z }: Point2, half: number, back: number, front: number): Round[] =>
  [x - half + CORNER_REACH, x + half - CORNER_REACH].flatMap((at) => [z + back + CORNER_REACH, z + front - CORNER_REACH].map((up) => ({ x: at, z: up, reach: CORNER_REACH })));

/** The footbridge's railings. A racer is too wide to go between them, so the bridge is left to those who walk. */
function railings(): Round[] {
  const { x, z, length, width, dirX, dirZ } = FOOTBRIDGE;
  const line = width / 2 - BRIDGE_RAIL_INSET;
  return [-1, 1].flatMap((side) => {
    const [midX, midZ] = [x + dirZ * side * line, z - dirX * side * line];
    const [halfX, halfZ] = [(dirX * length) / 2, (dirZ * length) / 2];
    return row({ x: midX - halfX, z: midZ - halfZ }, { x: midX + halfX, z: midZ + halfZ }, RAILING_REACH);
  });
}

/**
 * What stands at the places of the games while nobody plays there: Gordon's
 * board, and Greta's with the leaf of the big switch; the sorter's belt and
 * its two boxes; Tock, Tick and their crates; and what is in the light's court.
 */
function atTheGames(): Round[] {
  const board = ({ x, z, width }: { x: number; z: number; width: number }) => {
    const half = width / 2 + BOARD.posts;
    return across(x - half, x + half, z - BOARD.back, BOARD.reach);
  };
  const { gate, from, z } = SORT_BELT;
  const beside = SORT_BOXES.out + SORT_BOXES.half;
  const inYard = ({ col, row }: { col: number; row: number }, reach: number) => ({ x: yardX(col), z: yardZ(row), reach });
  const inCourt = (reach: number) => (thing: Point2) => ({ x: BEAM_COURT.x + thing.x, z: BEAM_COURT.z + thing.z, reach });
  const { lantern, mirrors, flowers, hedges } = COURT_REST;
  return [
    ...board(GEAR_BOARD),
    ...board(SPARK_BOARD),
    ...board(SWITCH_SITE),
    ...across(gate - LEVER_OUT, from + 0.5, z, BELT_REACH),
    ...[SORT_BOXES.front + BOX_ROW_REACH, SORT_BOXES.end + SIGN_BACK - BOX_ROW_REACH].flatMap((back) => across(gate - beside, gate + beside, z - back, BOX_ROW_REACH)),
    ...[ROBOT_REST.tock, ROBOT_REST.tick].map((robot) => inYard(robot, YARD_ROBOT_REACH)),
    ...ROBOT_REST.crates.map((crate) => inYard(crate, CRATE_REACH)),
    inCourt(BEAMS.lantern)(lantern),
    ...mirrors.map(inCourt(BEAMS.mirror / 2)),
    ...flowers.map(inCourt(BEAMS.flower)),
    ...hedges.map((hedge) => inCourt(hedge.radius)(hedge)),
  ];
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
    ...[
      { at: GEAR_WORKS_SITE, walls: GEAR_WORKS_WALLS },
      { at: SORTING_SITE, walls: SORTING_WALLS },
    ].flatMap(({ at, walls }) => corners(at, walls.half + WALL, walls.back - WALL, walls.front + WALL)),
    ...corners(WHEEL_SITE, WHEEL_STAND.half, -WHEEL_STAND.deep, WHEEL_STAND.deep),
    ...atTheGames(),
  ];
}

const obstacles = once(standing);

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

/** In the race a press of Hop is kept until he is over the canal, however wildly he swings off the road and back on to it: so far beside it, and if he backs off, so far before the call. */
const SWINGS_OFF = 30;
const BACKED_OFF = 10;
function onTheWay(x: number, z: number): boolean {
  const { along, distance } = roadNearest(x, z);
  const toEdge = HOP_LINE.edge - along;
  return toEdge >= -LATE && toEdge <= HOVER_CUP.callAt + BACKED_OFF && distance <= SWINGS_OFF;
}

/** The city as its ground is to anyone who gets out of a racer: what he stands on, and what he is not to be set down in. */
export const CITY_GROUND: KartWorld = {
  support: supportHeight,
  ground: terrainHeight,
  surface,
  deepWater: WORLD.deepWaterLimit,
  get obstacles() {
    return obstacles();
  },
};

/** The city as a racer floats about in it. */
export const CITY_AIR: HoverWorld = {
  floor,
  ground: terrainHeight,
  deepWater: WORLD.deepWaterLimit,
  surface,
  get obstacles() {
    return obstacles();
  },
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

/** The city as those see it who look for a way over it. The ways are measured for a pony, and a racer is a little wider: everything in the way is so much wider here. */
const widened = once(() => obstacles().map((thing) => ({ ...thing, reach: thing.reach + HOVER.radius - PONY.radius })));
const WAYS_OVER: TrailGround = sameBut(CITY_GROUND, {
  get obstacles() {
    return widened();
  },
});
/** The middle of the race road, a place for every metre of it. */
const ROAD_LINE: readonly Point2[] = Array.from({ length: Math.ceil(LAP_LENGTH) }, (_, along) => {
  const { x, z } = roadSpot(along, 0);
  return { x, z };
});
/** Off the edge of the map: a way that is looked for from there is looked for all over it. */
const OFF_THE_MAP: Point2 = { x: Infinity, z: 0 };

/** The ways back to the race road. The one to all of it is looked for once, and is good from anywhere and in every race. */
const CITY_WAYS: HoverWays = {
  open: (from, to) => straightOn(WAYS_OVER, from, to),
  toRoad(from) {
    const trail = trailToRoad(WAYS_OVER, ROAD_LINE);
    const head = follow(trail, from);
    const out = head && comesOut(trail, from);
    return head && out ? { head, along: roadNearest(out.x, out.z).along } : null;
  },
  to: (from, place) => follow(trailTo(WAYS_OVER, place), from),
  look(from, place, seconds) {
    if (scoutFor(trailToRoad(WAYS_OVER, ROAD_LINE), OFF_THE_MAP, seconds) && place) scoutFor(trailTo(WAYS_OVER, place), from, seconds);
  },
};

/** The race road as the Hover Cup is raced on it. From where Jett calls the canal, a press of Hop is for the canal, and is kept until Milo is there. */
export const CITY_CUP: HoverCourse = {
  world: sameBut(CITY_AIR, { ledge: calledLedge, keeps: onTheWay }),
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
  ways: CITY_WAYS,
};

/** Where Milo's racer waits when nobody is in it: in its bay between Jett's hangar and the race road. */
export const RACER_HOME: { x: number; z: number; yaw: number } = { x: BAY.x, z: BAY.z, yaw: BAY.yaw };
