/**
 * The sled run as a track: where its forks and finish line are, and how wide
 * it is at each point along it. The ground is painted with its packed snow
 * from this, and the sled race steers along it.
 */
import { smoothstep } from "@/game/core/math";
import { groundTrack, nearestOnTrack, type Track, type TrackNearest } from "../track";
import type { ForkSpec } from "../types";
import { SLED_LINE, SLED_RUN } from "./sites";

/** The middle of the run, from the start gate on the crest to where it ends in the meadow. */
export const RUN_TRACK: Track = groundTrack(SLED_LINE, 16);

/** The forks, at their distances along the run. */
export const RUN_FORKS: readonly ForkSpec[] = SLED_RUN.forks.map((fork) => ({ id: fork.id, at: fork.at, kind: fork.kind }));

/** How far along the run the finish line is. */
export const RUN_FINISH = RUN_TRACK.length - SLED_RUN.finishBeforeEnd;

/** How much the run is widened for a fork at a distance along it: 1 in the middle of a fork, 0 away from every fork. */
export function forkWidening(along: number): number {
  let widest = 0;
  for (const fork of RUN_FORKS) {
    const away = Math.abs(along - fork.at);
    if (away < SLED_RUN.forkReach) widest = Math.max(widest, smoothstep(SLED_RUN.forkReach, SLED_RUN.forkReach * 0.45, away));
  }
  return widest;
}

/** Half the width of the run at a distance along it. */
export function runHalfWidth(along: number): number {
  return SLED_RUN.halfWidth + (SLED_RUN.forkHalfWidth - SLED_RUN.halfWidth) * forkWidening(along);
}

/** The nearest point of the run to a spot, if the spot is on the run or its banks. */
export function nearestOnRun(x: number, z: number): TrackNearest | null {
  return nearestOnTrack(RUN_TRACK, x, z, SLED_RUN.forkHalfWidth + SLED_RUN.bank + 0.5);
}

/**
 * How much of the ground at a spot is the run's packed snow: 1 on the run and
 * the inner half of its banks, easing to 0 just past them. The run is snowy
 * all the way down, even where the meadow round it is green.
 */
export function runCover(x: number, z: number): number {
  const near = nearestOnRun(x, z);
  if (!near) return 0;
  const halfWidth = runHalfWidth(near.along);
  return smoothstep(halfWidth + SLED_RUN.bank + 0.5, halfWidth + SLED_RUN.bank * 0.5, near.distance);
}

/** True on the packed snow of the run itself, out to the inner half of its banks. */
export function onRun(x: number, z: number): boolean {
  return runCover(x, z) > 0.5;
}
