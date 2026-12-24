/**
 * Hands for Buttercup when nobody else's are on her wheel. In the games that
 * are played in the air she finds her way by herself when a child lets go of
 * everything for a while, and she flies herself up to a start and on past a
 * finish.
 */
import { angleDelta, clamp } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import type { Plane, PlaneInput } from "./plane";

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
