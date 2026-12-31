/**
 * The hoops that hang over the reef's first trail. Whoever swims through one
 * hears it chime, each a note higher than the one before, and after all of
 * them in one go the star behind the last begins to glow. It works every
 * time, from either side, and nothing is counted for anybody.
 */
import type { Point3 } from "@/game/world/types";

export interface Hoop extends Point3 {
  /** From its middle to its rim. It hangs across the z axis. */
  radius: number;
}

export interface HoopSwim {
  /** Where he was when he was looked at last. */
  x: number;
  y: number;
  z: number;
  /** How many hoops he has been through one after another, counted from the first. */
  row: number;
}

export const newHoopSwim = (): HoopSwim => ({ x: NaN, y: NaN, z: NaN, row: 0 });

/** Further than this in one picture he has not swum, but been set down somewhere else. */
const LEAP = 3;

/** Which hoop he has just swum through, or -1, with his middle at (x, y, z) now. Changes `swim`. */
export function throughHoop(swim: HoopSwim, hoops: readonly Hoop[], x: number, y: number, z: number): number {
  const fromX = swim.x;
  const fromY = swim.y;
  const fromZ = swim.z;
  swim.x = x;
  swim.y = y;
  swim.z = z;
  if (!(Math.hypot(x - fromX, y - fromY, z - fromZ) < LEAP) || z === fromZ) return -1;
  for (let i = 0; i < hoops.length; i++) {
    const hoop = hoops[i];
    if ((fromZ - hoop.z) * (z - hoop.z) > 0 || fromZ === hoop.z) continue;
    const share = (hoop.z - fromZ) / (z - fromZ);
    if (Math.hypot(fromX + (x - fromX) * share - hoop.x, fromY + (y - fromY) * share - hoop.y) > hoop.radius) continue;
    swim.row = i === swim.row ? i + 1 : i === 0 ? 1 : 0;
    return i;
  }
  return -1;
}
