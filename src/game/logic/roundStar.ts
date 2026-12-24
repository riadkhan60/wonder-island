/**
 * Flying about a star. Whoever keeps the nose of the plane pointed at a star,
 * but sees a little late how far she has turned, goes round and round it in a
 * ring that never closes in on it. So a star high in the sky is also caught by
 * flying all the way round it once: then it comes to Milo. And whoever flies
 * about one without ever getting round it is not left to try for ever either:
 * the longer he does, the further off it comes to him.
 */
import { TAU, angleDelta } from "@/game/core/math";
import type { Point3, WorldId } from "@/game/world/types";
import type { ActivityGame } from "./activities";
import type { DriveState } from "./freeDrive";
import { vehicleIn } from "./vehicles";

/**
 * How far off, and how much higher or lower than the star, he can be and still
 * be about it: metres. The ring she flies with the wheel hard over is 12 m
 * wide to either side; a slow hand's is wider. And how much further off it
 * comes to him for every second he has been about it, up to how far: metres.
 */
export const ROUND_STAR = { about: 26, high: 8, nearer: 0.6, most: 18 } as const;

/** How he has tried for the stars in the sky so far. */
export interface SkyTries {
  /** The star he is about just now; null: none. */
  id: string | null;
  /** On which side of it he is, and how far round it he has come (radians, less than nothing the other way). */
  side: number;
  round: number;
  /** How long he has been about each star by now, in seconds. It is kept while he is somewhere else. */
  about: Readonly<Record<string, number>>;
}
export const NO_TRIES: SkyTries = { id: null, side: 0, round: 0, about: {} };

type SkyStar = Point3 & { id: string; ride?: string };

/** Whether he flies about the sky by himself: not on foot or on the ground, and in no game. */
export function aboutTheSky(world: WorldId, drive: DriveState | null, game: ActivityGame | null): boolean {
  return game === null && drive !== null && drive.mode === "driving" && drive.kart.airborne && vehicleIn(world)?.kind === "plane";
}

/** `dt` seconds more about the nearest star in the sky; `caught` is the one that comes to him now: he has been all the way round it, or about it for so long. */
export function roundStar(was: SkyTries, at: Point3, stars: readonly SkyStar[], collected: readonly string[], dt: number): { tries: SkyTries; caught: string | null } {
  let near: SkyStar | null = null;
  let least: number = ROUND_STAR.about;
  for (const star of stars) {
    if (star.ride !== "flying" || Math.abs(star.y - at.y) > ROUND_STAR.high) continue;
    const far = Math.hypot(at.x - star.x, at.z - star.z);
    if (far < least && !collected.includes(star.id)) [near, least] = [star, far];
  }
  if (!near) return { tries: was.id === null ? was : { ...NO_TRIES, about: was.about }, caught: null };
  const side = Math.atan2(at.x - near.x, at.z - near.z);
  const round = was.id === near.id ? was.round + angleDelta(was.side, side) : 0;
  const seconds = (was.about[near.id] ?? 0) + dt;
  const about = { ...was.about, [near.id]: seconds };
  const comes = Math.hypot(least, near.y - at.y) <= Math.min(ROUND_STAR.most, seconds * ROUND_STAR.nearer);
  return comes || Math.abs(round) >= TAU ? { tries: { ...NO_TRIES, about }, caught: near.id } : { tries: { id: near.id, side, round, about }, caught: null };
}
