/** Where the little ones of a rescue settle once their family is back together, and how high they swim under the sea. */
import type { MissionSpec, Point2 } from "@/game/world/types";

/** Beside their grown-up, where a world gives them no beds of their own. */
const BESIDE: readonly Point2[] = [
  { x: -1.25, z: 0.75 },
  { x: -0.2, z: 1.5 },
  { x: 1.05, z: 1.1 },
];

/** The spot where one little one settles: its own bed if the world has beds, otherwise a place beside its grown-up. */
export function restingSpot(mission: MissionSpec, grownUp: Point2, index: number): Point2 {
  const bed = mission.beds?.[index];
  if (bed) return bed;
  const beside = BESIDE[index % BESIDE.length];
  return { x: grownUp.x + beside.x, z: grownUp.z + beside.z };
}

/** How far above the sand, or the step below it, a little one floats in a world under the sea. */
export const FLOAT_ABOVE = 0.3;

/**
 * The height a little one swims at in a world under the sea: level with
 * whoever it follows, so the line stays together when Milo swims up, but
 * never lower than floating just above the floor, nor higher than Milo can
 * swim. One that follows no one (`leader` null) floats just above the floor.
 */
export function swimHeight(floor: number, leader: number | null, ceiling: number): number {
  const lowest = floor + FLOAT_ABOVE;
  if (leader === null) return lowest;
  return Math.max(lowest, Math.min(leader, ceiling));
}
