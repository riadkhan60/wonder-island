/**
 * Places and painted marks on a road, for the driving games.
 *
 * A road is a line to follow and a width. A kart's place on it is how far
 * along it is, how far from its middle, and on which side. Marks painted
 * across the road (the stripes of a lap, a row of gates) are crossed by a
 * kart that was on one side of them a moment ago and is on the other now.
 */
import { aheadAlong, nearestNear, nearestOnTrack, poseAt, type Track, type TrackNearest } from "@/game/world/track";
import type { DriverRoad } from "./kartDriver";

/** A place on a road: how far along it, and how far to the right of its middle. */
export interface RoadSlot {
  along: number;
  side: number;
}

/** How far either side of where a kart was last a road is searched for where it is now. */
export const FOLLOW = 30;
/** How far off the edge of the road a kart can be and still be taken to be on the stretch it was on. */
const ROADSIDE = 2;

/** Where on the ground a place on a road is, and which way a kart there points to drive along it. */
export function spotOn(track: Track, slot: RoadSlot): { x: number; z: number; yaw: number } {
  const pose = poseAt(track, slot.along);
  // The right of the way the road runs is (-dirZ, dirX).
  return { x: pose.x - pose.dirZ * slot.side, z: pose.z + pose.dirX * slot.side, yaw: Math.atan2(pose.dirX, pose.dirZ) };
}

/**
 * A kart's place on a road: on the stretch it was on a moment ago (`hint` is
 * how far along it was then), or, once it is well off that, wherever on the
 * whole road is nearest.
 */
export function roadPlace(road: DriverRoad, x: number, z: number, hint: number): TrackNearest {
  const hinted = nearestNear(road.track, x, z, hint, FOLLOW);
  return hinted.distance <= road.halfWidth + ROADSIDE ? hinted : (nearestOnTrack(road.track, x, z) ?? hinted);
}

/**
 * How far past each mark a kart is (less than nothing: still short of it),
 * for the marks it is at, within `band` of them along the road. A kart
 * further than `reach` from the middle of the road is at none of them.
 */
export function pastMarks(track: Track, marks: readonly number[], place: TrackNearest, reach: number, band: number): (number | null)[] {
  return marks.map((mark) => {
    if (place.distance > reach) return null;
    const past = aheadAlong(track, mark, place.along);
    return Math.abs(past) <= band ? past : null;
  });
}

/** Whether a kart crossed a mark between one moment and the next: 1 the way the road runs, -1 against it, 0 not at all. */
export function crossed(was: number | null, now: number | null): -1 | 0 | 1 {
  if (was === null || now === null) return 0;
  if (was < 0 && now >= 0) return 1;
  if (was >= 0 && now < 0) return -1;
  return 0;
}
