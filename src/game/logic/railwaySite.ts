/**
 * Whistle Junction as a place to drive the engine: the lines it runs on,
 * where it waits for Milo, and what stands beside the rails, so that he is
 * never set down inside anything. The rules of driving and of the games know
 * nothing of the island; this is where they meet.
 */
import { solids } from "@/game/world/clearance";
import { WORLD } from "@/game/world/railway/config";
import { BALLOON, BELLS, FERN_BED, HOME, MAILBAGS, MUSIC_BOX, NPCS, SIGNPOST, STEPS, supportHeight } from "@/game/world/railway/layout";
import { BRANCH_AT, INNER_LOOP, RAILS, SHED_AT } from "@/game/world/railway/tracks";
import { poseAt } from "@/game/world/track";
import type { KartWorld, Round } from "./kart";
import type { EngineLine } from "./railDrive";
import { chosenWay, pointsAhead, type Engine, type Lever, type Rails } from "./railEngine";

/** How far the small things standing about reach. */
const FRIEND_REACH = 0.8;
const SMALL_REACH = 0.6;
const BASKET_REACH = 1.6;

let standing: Round[] | null = null;

/** Everything that stands still beside the rails, worked out the first time it is needed. */
function thingsStanding(): Round[] {
  return [
    ...solids("railway"),
    { x: HOME.x, z: HOME.z, reach: HOME.radius },
    { x: BALLOON.x, z: BALLOON.z, reach: BASKET_REACH },
    { x: FERN_BED.x, z: FERN_BED.z, reach: FERN_BED.radius },
    ...STEPS.map((step) => ({ x: step.x, z: step.z, reach: step.radius })),
    ...MAILBAGS.map((bags) => ({ x: bags.x, z: bags.z, reach: bags.capRadius })),
    ...NPCS.map((npc) => ({ x: npc.x, z: npc.z, reach: FRIEND_REACH })),
    ...[SIGNPOST, MUSIC_BOX, ...BELLS].map((thing) => ({ x: thing.x, z: thing.z, reach: SMALL_REACH })),
  ];
}

/** The ground beside the rails, for setting Milo down on. The viaduct's deck is high and dry over the stream. */
export const RAILWAY_GROUND: KartWorld = {
  support: supportHeight,
  ground: supportHeight,
  surface: (x, z) => (supportHeight(x, z) < WORLD.seaLevel + 0.05 ? "water" : "road"),
  deepWater: WORLD.deepWaterLimit,
  get obstacles() {
    standing ??= thingsStanding();
    return standing;
  },
};

/** Every line there is, for driving about between the games. */
export const RAILWAY_LINES: Rails = { graph: RAILS };

/** The loop by itself, with the branch and the shed line shut off, for the games played on it. */
export const LOOP_LINE: Rails = { graph: RAILS, shut: ["stem", "shed"] };

/** How far round the loop each of its two stretches begins, and how much of it each is. */
const LAP = INNER_LOOP.length;
const FAR_LAP = SHED_AT - BRANCH_AT;

/** The place a distance round the loop from the level crossing, on the stretch of line that is there. */
export function onLoop(along: number): { edge: string; along: number } {
  // Measured from the branch, where the first of the two stretches begins.
  const at = (((along - BRANCH_AT) % LAP) + LAP) % LAP;
  // A stretch is a hair shorter than its share of the loop, being cut into straight pieces of its own.
  if (at < FAR_LAP) return { edge: "loop-far", along: (at / FAR_LAP) * RAILS.edges["loop-far"].track.length };
  return { edge: "loop-near", along: ((at - FAR_LAP) / (LAP - FAR_LAP)) * RAILS.edges["loop-near"].track.length };
}

/** How far round the loop from the level crossing an engine on it is, from 0 to a whole lap; null for one that is not on the loop. */
export function loopAlong(engine: Pick<Engine, "edge" | "along">): number | null {
  if (engine.edge === "loop-far") return (BRANCH_AT + (engine.along / RAILS.edges["loop-far"].track.length) * FAR_LAP) % LAP;
  if (engine.edge === "loop-near") return (SHED_AT + (engine.along / RAILS.edges["loop-near"].track.length) * (LAP - FAR_LAP)) % LAP;
  return null;
}

/** Where the engine waits for Milo: at the station, by the platform, just short of the crossing and pointing over it. */
export const ENGINE_HOME = { ...onLoop(-9), way: 1 as const };

/** All that driving the engine needs to know of the railway. */
export const ENGINE_LINE: EngineLine = { rails: RAILWAY_LINES, ground: RAILWAY_GROUND, home: ENGINE_HOME, backToFront: (engine) => engine.way === -1 && loopAlong(engine) !== null };

/** Where the arrow of the points ahead is drawn, and which way the lever is set. */
export interface PointsShown {
  lever: Lever;
  /** The stretch the engine will take. */
  edge: string;
  x: number;
  z: number;
  yaw: number;
  /** Where the sign over the points stands, and the way the cab will face there. */
  sign: { x: number; z: number; yaw: number };
}

/** How far past the points their arrow lies, where the lines have parted. */
const ARROW_PAST = 6.5;

/** The way the next points will take an engine that is driven about; null where there is only one way on. It is asked for every frame, so the last answer is kept until something changes. */
export function pointsShown(engine: Engine): PointsShown | null {
  const back = engine.speed < 0;
  if (!shown || shown.edge !== engine.edge || shown.way !== engine.way || shown.back !== back || shown.lever !== engine.lever) {
    shown = { edge: engine.edge, way: engine.way, back, lever: engine.lever, points: pointsFor(engine) };
  }
  return shown.points;
}
let shown: { edge: string; way: 1 | -1; back: boolean; lever: Lever; points: PointsShown | null } | null = null;

function pointsFor(engine: Engine): PointsShown | null {
  const on = pointsAhead(engine, RAILWAY_LINES).length > 1 ? chosenWay(engine, RAILWAY_LINES) : null;
  if (!on) return null;
  const { track } = RAILS.edges[on.edge];
  const past = Math.min(ARROW_PAST, track.length * 0.42);
  const at = poseAt(track, on.way === 1 ? past : track.length - past);
  const here = RAILS.edges[engine.edge].track;
  const end = poseAt(here, engine.way * (engine.speed < 0 ? -1 : 1) === 1 ? here.length : 0);
  return {
    lever: on.lever,
    edge: on.edge,
    x: at.x,
    z: at.z,
    yaw: Math.atan2(at.dirX * on.way, at.dirZ * on.way),
    sign: { x: end.x, z: end.z, yaw: Math.atan2(end.dirX * engine.way, end.dirZ * engine.way) },
  };
}
