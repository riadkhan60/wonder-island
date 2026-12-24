/**
 * Hands for Buttercup when nobody else's are on her wheel. In the games that
 * are played in the air she finds her way by herself when a child lets go of
 * everything for a while, and she flies herself up to a start and on past a
 * finish.
 */
import { angleDelta, clamp } from "@/game/core/math";
import type { Point2, Point3 } from "@/game/world/types";
import { PLANE, type Plane, type PlaneInput } from "./plane";

/** Whether a child is doing anything with her at all. */
export function handsOn(input: PlaneInput | null): input is PlaneInput {
  return input !== null && (Math.abs(input.steer) > 0.05 || input.throttle > 0 || input.brake > 0 || input.hop === true);
}

/** The wheel and the pedals that take her towards a place in the air. Its height is the one her wheels are to be at. */
export function handsTowards(plane: Plane, to: Point3): PlaneInput {
  const off = angleDelta(plane.yaw, Math.atan2(to.x - plane.x, to.z - plane.z));
  // She climbs and sinks on for a moment after a pedal is let go.
  const up = to.y - (plane.y + plane.lift * 0.35);
  return { steer: clamp(-2.4 * off, -1, 1), throttle: up > 0.6 ? 1 : 0, brake: up < -0.6 ? 1 : 0 };
}

/** A little more room than she needs to turn, and how far off straight ahead a place still is ahead of her. */
const ROOM = 1.1;
const AHEAD = 0.25;

/**
 * The same for a place that may be right beside her. Round and round a place
 * inside her own turn she would never come to it: so she flies straight on
 * until there is room, and turns to it then.
 */
export function handsUpTo(plane: Plane, to: Point3): PlaneInput {
  const hands = handsTowards(plane, to);
  return tooNearToTurnTo(plane, to, plane.speed) ? { ...hands, steer: 0 } : hands;
}

/** Whether a place lies inside the ring she would fly with the wheel hard over to its side. */
export function tooNearToTurnTo(from: Point2 & { yaw: number }, to: Point2, speed: number = PLANE.cruise): boolean {
  const off = angleDelta(from.yaw, Math.atan2(to.x - from.x, to.z - from.z));
  if (Math.abs(off) < AHEAD) return false;
  const wide = (Math.max(PLANE.fly, speed) / PLANE.turn) * ROOM * Math.sign(off);
  const [x, z] = [from.x + Math.cos(from.yaw) * wide, from.z - Math.sin(from.yaw) * wide];
  return Math.hypot(to.x - x, to.z - z) < Math.abs(wide);
}

/** A ring to fly round a place in: how wide, how high, and which way round, 1 for a growing bearing (from south to east). */
export interface Ring extends Point3 {
  radius: number;
  turn: 1 | -1;
}
/** How far ahead on the ring she looks, in metres. */
const LOOK_ROUND = 14;

/** The hands that take her into a ring round a place, and keep her on it. */
export function handsRound(plane: Plane, ring: Ring): PlaneInput {
  const ahead = Math.atan2(plane.x - ring.x, plane.z - ring.z) + (ring.turn * LOOK_ROUND) / ring.radius;
  return handsTowards(plane, { x: ring.x + Math.sin(ahead) * ring.radius, y: ring.y, z: ring.z + Math.cos(ahead) * ring.radius });
}

/** Which way round a place she is going already. */
export function goingRound(plane: Plane, place: Point2): 1 | -1 {
  return Math.sin(plane.yaw - Math.atan2(plane.x - place.x, plane.z - place.z)) >= 0 ? 1 : -1;
}
