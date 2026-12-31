import type { Point3 } from "@/game/world/types";

/** What is so many metres higher than Milo, or lower, counts as so many times as far away. */
const UPHILL = 4;

/** The star that is to call when another has been caught: the nearest that is still to be found, and rather one that he can walk to. */
export function nextStar<T extends Point3 & { id: string }>(stars: readonly T[], collected: readonly string[], milo: Point3): T | null {
  let best: T | null = null;
  let nearest = Infinity;
  for (const star of stars) {
    if (collected.includes(star.id)) continue;
    const far = Math.hypot(star.x - milo.x, star.z - milo.z) + Math.abs(star.y - milo.y) * UPHILL;
    if (far < nearest) {
      nearest = far;
      best = star;
    }
  }
  return best;
}
