/**
 * Flying round a star. Whoever keeps the nose of the plane pointed at a star,
 * but sees a little late how far she has turned, goes round and round it in a
 * ring that never closes in on it. So a star high in the sky is also caught by
 * flying all the way round it once: then it comes to Milo.
 */
import { TAU, angleDelta } from "@/game/core/math";
import type { Point3, WorldId } from "@/game/world/types";
import type { ActivityGame } from "./activities";
import type { DriveState } from "./freeDrive";
import { vehicleIn } from "./vehicles";

/** How far off, and how much higher or lower than the star, he can be and still go round it: metres. The ring she flies with the wheel hard over is 12 m wide to either side; a slow hand's is wider. */
export const ROUND_STAR = { about: 26, high: 8 } as const;

/** The star he flies round just now, on which side of it he is, and how far round it he has come (radians, less than nothing the other way). */
export interface RoundStar {
  id: string;
  side: number;
  round: number;
}

type SkyStar = Point3 & { id: string; ride?: string };

const NOWHERE: { round: RoundStar | null; caught: string | null } = { round: null, caught: null };

/** Whether he flies about the sky by himself: not on foot or on the ground, and in no game. */
export function aboutTheSky(world: WorldId, drive: DriveState | null, game: ActivityGame | null): boolean {
  return game === null && drive !== null && drive.mode === "driving" && drive.kart.airborne && vehicleIn(world)?.kind === "plane";
}

/** One step on round the nearest star in the sky; `caught` is the star he has now been all the way round. */
export function roundStar(was: RoundStar | null, at: Point3, stars: readonly SkyStar[], collected: readonly string[]): { round: RoundStar | null; caught: string | null } {
  let near: SkyStar | null = null;
  let least: number = ROUND_STAR.about;
  for (const star of stars) {
    if (star.ride !== "flying" || Math.abs(star.y - at.y) > ROUND_STAR.high) continue;
    const far = Math.hypot(at.x - star.x, at.z - star.z);
    if (far < least && !collected.includes(star.id)) [near, least] = [star, far];
  }
  if (!near) return NOWHERE;
  const side = Math.atan2(at.x - near.x, at.z - near.z);
  const round = was?.id === near.id ? was.round + angleDelta(was.side, side) : 0;
  return Math.abs(round) >= TAU ? { round: null, caught: near.id } : { round: { id: near.id, side, round }, caught: null };
}
