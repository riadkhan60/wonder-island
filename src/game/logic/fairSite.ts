/**
 * Lantern Fair as a place to roll: what is under Milo's ball there, what
 * turns it aside, where it waits for him, and how far round the marble run a
 * ball is. The ball's own rules know nothing of the fair; this is where the
 * two meet.
 */
import { once, sameBut } from "@/game/core/once";
import { solids } from "@/game/world/clearance";
import { WORLD } from "@/game/world/funfair/config";
import {
  ANIMAL_BOUNCE,
  BALLOON,
  BATLING_BEDS,
  CAROUSEL,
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
import { CAROUSEL_KERB, SLIDE_CUSHION } from "@/game/world/funfair/rides";
import { RUN_TRACK, SHORT_TRACK, nearestOnRun, nearestOnWay, onRun, runHalf, trackOf, type OnRun, type RunWay } from "@/game/world/funfair/run";
import { BALL_STAND, DISH, GOLF_SITE, PATH_HALF, RUN, SHORT_LINE } from "@/game/world/funfair/sites";
import { pathDistance } from "@/game/world/funfair/terrain";
import { getWorld } from "@/game/world/worlds";
import { nearestOnTrack, poseAt, wrapAlong } from "@/game/world/track";
import { BALL, type BallWorld } from "./ball";
import type { Round } from "./kart";
import type { MarbleCourse, Raceway } from "./marbleRun";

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
    { x: CAROUSEL.x, z: CAROUSEL.z, reach: CAROUSEL_KERB },
    { x: SLIDE_CUSHION.x, z: SLIDE_CUSHION.z, reach: SLIDE_CUSHION.radius },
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
const obstacles = once(standing);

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

/** Which way to run to go on along the run from a spot in it: `on` is 1 for the way the race goes and -1 for the other. */
function alongTheRun(x: number, z: number, at: OnRun, on: 1 | -1, ahead: number): number {
  const track = trackOf(at.way);
  let to = at.along + on * ahead;
  let way = track;
  if (at.way === "short" && (to < 0 || to > track.length)) {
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
  get obstacles() {
    return obstacles();
  },
  /** Whichever way round he is going, he goes on that way. */
  channel(x, z, yaw, ahead) {
    const at = nearestOnRun(x, z);
    if (!at || at.distance > runHalf(at.way, at.along) + 0.5) return null;
    const here = poseAt(trackOf(at.way), at.along);
    return alongTheRun(x, z, at, here.dirX * Math.sin(yaw) + here.dirZ * Math.cos(yaw) >= 0 ? 1 : -1, ahead);
  },
};

/** Where Milo's ball waits when nobody is in it: beside the promenade, looking down into the run the way the race goes. */
export const BALL_HOME: { x: number; z: number; yaw: number } = { x: BALL_STAND.x, z: BALL_STAND.z, yaw: Math.atan2(-5, -10) };

// ---------------------------------------------------------------------------
// Marble Run Laps
// ---------------------------------------------------------------------------

/** The middle of the run so far round from the starting line, by one way or the other at the fork. */
function runPose(way: RunWay, far: number): { x: number; z: number; dirX: number; dirZ: number } {
  const at = wrapAlong(RUN_TRACK, far);
  if (way === "short" && at > FORK.in && at < FORK.out) return poseAt(SHORT_TRACK, ((at - FORK.in) / (FORK.out - FORK.in)) * SHORT_TRACK.length);
  return poseAt(RUN_TRACK, at);
}

/** How far outside the run's edge the ropes hang along it in a race. */
export const ROPE_OUT = 0.7;

/**
 * The run between its ropes. In the first round (`shut`) a rope goes straight
 * on past the short way, as if there were none; otherwise the ropes follow
 * both ways, and go round the bank between them.
 */
function betweenRopes(shut: boolean): Raceway {
  const find = (x: number, z: number): OnRun | null => (shut ? nearestOnWay("run", x, z) : nearestOnRun(x, z));
  /** Leads a ball on along the run: by the one way where the two part, for as long as it is in it. */
  const lead = (way?: RunWay): BallWorld["channel"] => (x, z, _yaw, ahead) => {
    const by = way === undefined || shut ? null : nearestOnWay(way, x, z);
    const at = by && by.distance <= runHalf(by.way, by.along) ? by : find(x, z);
    return at && alongTheRun(x, z, at, 1, ahead);
  };
  const waiting = sameBut(FAIR_GROUND, {
    // Nothing stands between the ropes.
    obstacles: [],
    channel: lead(),
    rim(x, z) {
      const at = find(x, z);
      const past = at ? at.distance - (runHalf(at.way, at.along) + ROPE_OUT - BALL.radius) : 0;
      if (!at || past <= 0) return null;
      const middle = poseAt(trackOf(at.way), at.along);
      return { outX: (x - middle.x) / at.distance, outZ: (z - middle.z) / at.distance, past };
    },
  });
  const world: BallWorld = {
    ...waiting,
    heading(x, z) {
      const at = find(x, z);
      const here = at && poseAt(trackOf(at.way), at.along);
      return here && Math.atan2(here.dirX, here.dirZ);
    },
  };
  return {
    waiting,
    world,
    making: { run: { ...world, channel: lead("run") }, short: { ...world, channel: lead("short") } },
    place(x, z) {
      const at = find(x, z);
      return at && at.distance <= runHalf(at.way, at.along) + RUN.lip ? { way: at.way, far: fromStart(at), side: at.side } : null;
    },
  };
}

/** A place on the starting grid: so far behind the line, and so far to the right of the middle. */
function gridSpot(behind: number, side: number): { x: number; z: number; yaw: number } {
  const p = runPose("run", -behind);
  return { x: p.x - p.dirZ * side, z: p.z + p.dirX * side, yaw: Math.atan2(p.dirX, p.dirZ) };
}

/** The race: the run, its fork, the balls lined up two by two behind the line, and where they wait past it afterwards. */
export const MARBLE_COURSE: MarbleCourse = {
  open: betweenRopes(false),
  shut: betweenRopes(true),
  length: RUN_TRACK.length,
  fork: FORK,
  pose: runPose,
  grid: [3, 3, 6, 6, 9, 9, 12, 12].map((behind, i) => gridSpot(behind, i % 2 === 0 ? -1.6 : 1.6)),
  home: Array.from({ length: 7 }, (_, i) => ({ far: 27 - Math.floor(i / 2) * 3.8, side: i % 2 === 0 ? 3.3 : -3.3 })),
};
