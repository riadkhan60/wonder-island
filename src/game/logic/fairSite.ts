/**
 * Lantern Fair as a place to roll: what is under Milo's ball there, what
 * turns it aside, where it waits for him, and how far round the marble run a
 * ball is. The ball's own rules know nothing of the fair; this is where the
 * two meet.
 */
import { solids } from "@/game/world/clearance";
import { WORLD } from "@/game/world/funfair/config";
import {
  ANIMAL_BOUNCE,
  BALLOON,
  BATLING_BEDS,
  CHIMES,
  HOME,
  JUMPING_CLOTHS,
  MUSIC_BOX,
  NPCS,
  SHOW_DRUMS,
  SIGNPOST,
  SOFT_ANIMALS,
  propHeight,
} from "@/game/world/funfair/layout";
import { RUN_TRACK, SHORT_TRACK, nearestOnRun, onRun, runHalf, trackOf, type OnRun } from "@/game/world/funfair/run";
import { BALL_STAND, DISH, GOLF_SITE, PATH_HALF, SHORT_LINE } from "@/game/world/funfair/sites";
import { pathDistance } from "@/game/world/funfair/terrain";
import { getWorld } from "@/game/world/worlds";
import { nearestOnTrack, poseAt, wrapAlong } from "@/game/world/track";
import type { BallWorld } from "./ball";
import type { Round } from "./kart";

/** How far the smaller things reach, for a ball that rolls into them. */
const FRIEND_REACH = 0.8;
const POST_REACH = 0.3;
const BOX_REACH = 0.6;
const BED_REACH = 0.5;
/** The basket of the balloon, in the middle of its landing place. */
const BASKET_REACH = 1.6;
/** The golf green, walls and all: Milo walks onto it, and a ball as big as his stays off. */
const GREEN_REACH = 6.9;

/** Everything at the fair that stands still and turns a ball aside. */
function standing(): Round[] {
  return [
    ...solids("funfair"),
    { x: GOLF_SITE.x, z: GOLF_SITE.z, reach: GREEN_REACH },
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: SIGNPOST.x, z: SIGNPOST.z, reach: POST_REACH },
    { x: MUSIC_BOX.x, z: MUSIC_BOX.z, reach: BOX_REACH },
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...BATLING_BEDS.map((bed) => ({ x: bed.x, z: bed.z, reach: BED_REACH })),
    ...SHOW_DRUMS.map((drum) => ({ x: drum.x, z: drum.z, reach: drum.radius })),
    ...JUMPING_CLOTHS.map((cloth) => ({ x: cloth.x, z: cloth.z, reach: cloth.capRadius })),
    ...SOFT_ANIMALS.map((animal) => ({ x: animal.x, z: animal.z, reach: ANIMAL_BOUNCE.capRadius })),
    ...CHIMES.map((lantern) => ({ x: lantern.x, z: lantern.z, reach: lantern.radius })),
  ];
}

/** How far round the run the short way leaves it, and how far round it joins it again. */
export const FORK = {
  in: nearestOnTrack(RUN_TRACK, SHORT_LINE[0].x, SHORT_LINE[0].z)!.along,
  out: nearestOnTrack(RUN_TRACK, SHORT_LINE[SHORT_LINE.length - 1].x, SHORT_LINE[SHORT_LINE.length - 1].z)!.along,
} as const;

/**
 * How far round the run a spot in it is, from the starting line on. The two
 * ways at the fork count the same: halfway along the short one is as far
 * round as halfway along the long one, so nobody is ahead for having chosen.
 */
export function fromStart(at: Pick<OnRun, "way" | "along">): number {
  return at.way === "run" ? at.along : FORK.in + (at.along / SHORT_TRACK.length) * (FORK.out - FORK.in);
}

/** Which way to run to go on along the run from a spot in it, whichever way round is nearer to `yaw`; null outside it. */
function alongTheRun(x: number, z: number, yaw: number, ahead: number): number | null {
  const near = nearestOnRun(x, z);
  if (!near || near.distance > runHalf(near.way, near.along) + 0.5) return null;
  const track = trackOf(near.way);
  const here = poseAt(track, near.along);
  const on = here.dirX * Math.sin(yaw) + here.dirZ * Math.cos(yaw) >= 0 ? 1 : -1;
  let to = near.along + on * ahead;
  let way = track;
  if (near.way === "short" && (to < 0 || to > track.length)) {
    // Past the end of the short way it is the run that goes on.
    to = to < 0 ? FORK.in + to : FORK.out + to - track.length;
    way = RUN_TRACK;
  }
  const next = poseAt(way, way.closed ? wrapAlong(way, to) : to);
  return Math.atan2(next.x - x, next.z - z);
}

/** The height of the ground as it is drawn, so that a ball touches just what a child sees it touch. */
const drawnGround = (x: number, z: number) => getWorld("funfair").groundHeight(x, z);

/**
 * The fair's ground and everything that stands on it. The run's lining, the
 * dish and the paths are smooth; everywhere else is grass, and so is the
 * short way at the fork, which is what makes it the slower one.
 */
export const FAIR_GROUND: BallWorld = {
  support: (x, z) => Math.max(drawnGround(x, z), propHeight(x, z)),
  ground: drawnGround,
  surface(x, z) {
    if (drawnGround(x, z) < WORLD.seaLevel) return "water";
    if (pathDistance(x, z) < PATH_HALF || Math.hypot(x - DISH.x, z - DISH.z) < DISH.radius) return "road";
    return onRun(x, z) && nearestOnRun(x, z)!.way === "run" ? "road" : "sand";
  },
  deepWater: WORLD.deepWaterLimit,
  obstacles: standing(),
  channel: alongTheRun,
};

/** Where Milo's ball waits when nobody is in it: beside the promenade, looking down into the run the way the race goes. */
export const BALL_HOME: { x: number; z: number; yaw: number } = { x: BALL_STAND.x, z: BALL_STAND.z, yaw: Math.atan2(-5, -10) };
