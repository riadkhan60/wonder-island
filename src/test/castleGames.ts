/**
 * Pretend children who play the castle's games, for the tests. The riders of
 * the Gallop go from the one who does everything well to the one who hardly
 * moves; what they do is worked out from what a child can see and nothing
 * else: where the way goes, the next jump, and how fast Domino is going.
 */
import { courseGround } from "@/game/logic/castleSite";
import { startGallop, tickGallop, type GallopEvent, type GallopState } from "@/game/logic/gallopRace";
import { wrapYaw } from "@/game/logic/kart";
import { PONY, hurdleAhead, type PonyInput } from "@/game/logic/pony";
import { COURSE, courseNearest } from "@/game/world/castle/terrain";
import { bendAt, poseAt } from "@/game/world/track";

export type Rider = (race: GallopState) => PonyInput;

/** Steers for a place on the course a little way ahead, `side` metres to the right of its middle. */
export function steerOn(race: GallopState, side = 0): number {
  const { kart } = race.pony;
  const at = courseNearest(kart.x, kart.z);
  const along = (at?.along ?? race.progress) + 3 + Math.max(0, kart.speed) * 0.45;
  const to = poseAt(COURSE, along);
  const off = wrapYaw(Math.atan2(to.x - to.dirZ * side - kart.x, to.z + to.dirX * side - kart.z) - kart.yaw);
  return Math.max(-1, Math.min(1, -off * 2.6));
}

/** Whether the way bends sharply just ahead. */
const bendComing = (race: GallopState) => [2, 6, 10].some((d) => Math.abs(bendAt(COURSE, race.progress + d)) > 1 / 14.5);

/** The next jump of this race straight ahead, and how many seconds away it is. */
function jumpIn(race: GallopState): number {
  const { kart } = race.pony;
  const next = hurdleAhead(kart, courseGround(race.round - 1).hurdles, 40);
  return next ? next.near / Math.max(0.5, kart.speed) : Infinity;
}

/** Presses Jump `before` seconds ahead of each jump, or as soon as it is in front, with a finger that goes up and down. */
const jumps = (race: GallopState, before: number) => jumpIn(race) < before && race.pony.mind.asked === null && Math.floor(race.played * 10) % 2 === 0;

/** Where there is a gap to ride through: beside the friends just ahead, not behind them. */
function gapAhead(race: GallopState): number {
  const { kart } = race.pony;
  const mine = courseNearest(kart.x, kart.z)?.side ?? 0;
  const near = race.riders.filter((r) => r.progress > race.progress && r.progress < race.progress + 14);
  const room = (side: number) => near.reduce((sum, r) => sum + Math.max(0, 1.9 - Math.abs(r.side - side)), 0) * 3 + Math.abs(side - mine) * 0.3 + Math.abs(side) * 0.15;
  return [-3.4, -2.3, -1.1, 0, 1.1, 2.3, 3.4].reduce((best, side) => (room(side) < room(best) ? side : best), 0);
}

/** Rides as well as can be: flat out, easing off a little for the sharp bends, through the gaps, and every jump in good time. */
export const skilled: Rider = (race) => ({ steer: steerOn(race, gapAhead(race)), throttle: bendComing(race) ? 0.86 : 1, brake: 0, jump: jumps(race, 1) });
/** Holds Go all the way, turns in late, and asks for two jumps out of three. */
export const eager: Rider = (race) => ({ steer: steerOn(race) * 0.8, throttle: 1, brake: 0, jump: Math.floor(race.progress / 60) % 3 !== 0 && jumps(race, 0.7) });
/** Keeps to a canter, and jumps. */
export const steady: Rider = (race) => ({ steer: steerOn(race), throttle: PONY.tops.canter / PONY.tops.gallop, brake: 0, jump: jumps(race, 0.8) });
/** Goes at a tenth of the speed, and never jumps. */
export const slow: Rider = (race) => ({ steer: steerOn(race), throttle: 0.1, brake: 0, jump: false });
/** Rides for four seconds and stands for four, all the way. */
export const halting: Rider = (race) => ({ steer: steerOn(race), throttle: race.played % 8 < 4 ? 1 : 0, brake: race.played % 8 < 4 ? 0 : race.pony.kart.speed > 0 ? 1 : 0, jump: false });
/** Never touches the reins. */
export const idle: Rider = () => ({ steer: 0, throttle: 0, brake: 0, jump: false });

export interface Ridden {
  race: GallopState;
  events: GallopEvent[];
  /** How long it took, from the word go to the line. */
  took: number;
  /** The furthest any of the others was ahead of Milo. */
  furthest: number;
}

/** Rides a whole race, or `most` seconds of it, looking at it after every step. */
export function rideRace(round: number, seed: number, rider: Rider, { fps = 60, most = 1200, look }: { fps?: number; most?: number; look?: (race: GallopState, events: readonly GallopEvent[]) => void } = {}): Ridden {
  let race = startGallop(round, seed, 0);
  const events: GallopEvent[] = [];
  let furthest = 0;
  let took = 0;
  for (let i = 1; i <= most * fps && race.phase !== "done"; i++) {
    const step = tickGallop(race, i / fps, rider(race), courseGround(race.round - 1));
    race = step.state;
    events.push(...step.events);
    if (race.phase === "race") {
      took += 1 / fps;
      for (const r of race.riders) furthest = Math.max(furthest, r.progress - race.progress);
    }
    look?.(race, step.events);
  }
  return { race, events, took, furthest };
}
