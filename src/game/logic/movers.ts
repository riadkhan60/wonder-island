/**
 * Ground that carries whoever stands on it: the moving pavements of Cogwheel
 * City, and the big gear lying flat in its park. The scene asks here how the
 * ground under Milo moves, and adds that to his own steps. He can walk about
 * on it, against it, and off it at any moment.
 */
import type { MoverSpec } from "@/game/world/types";

/** How the ground moves at a place, in metres a second east and south, and how quickly it turns, in radians a second. */
export interface Carried {
  vx: number;
  vz: number;
  spin: number;
}

/** Ground that keeps still. */
export const STILL: Carried = { vx: 0, vz: 0, spin: 0 };

/** How far above or below the ground that moves his feet may be, to be standing on it. */
const REACH = 0.25;
/** A pavement gets up to speed over this much of its length, and slows down over as much, from this share of it. */
const SOFT = 0.9;
const LEAST = 0.3;

/** How far somebody's own legs took them in a step of `dt` seconds that moved them so far, on ground that did its share. */
export const legsDid = (movedX: number, movedZ: number, ground: Carried, dt: number): number => Math.hypot(movedX - ground.vx * dt, movedZ - ground.vz * dt);

/** How the ground moves under feet at a place. */
export function carriedAt(movers: readonly MoverSpec[] | undefined, x: number, z: number, feet: number): Carried {
  for (const mover of movers ?? []) {
    if (Math.abs(feet - mover.y) > REACH) continue;
    const [dx, dz] = [x - mover.x, z - mover.z];
    if (mover.kind === "wheel") {
      if (Math.hypot(dx, dz) <= mover.radius) return { vx: mover.spin * dz, vz: -mover.spin * dx, spin: mover.spin };
      continue;
    }
    const [sin, cos] = [Math.sin(mover.yaw), Math.cos(mover.yaw)];
    const end = mover.halfLength - Math.abs(dx * sin + dz * cos);
    if (end < 0 || Math.abs(dx * cos - dz * sin) > mover.halfWidth) continue;
    const speed = mover.speed * Math.min(1, LEAST + end / SOFT);
    return { vx: speed * sin, vz: speed * cos, spin: 0 };
  }
  return STILL;
}
