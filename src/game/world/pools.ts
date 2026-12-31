/**
 * Pools and puddles that lie on level ground: Lulu's warm pool and Ellie's
 * mud. The ground under them is flat, so Milo's feet stay where they are, but
 * he is drawn standing in them, and his steps splash.
 */
import { clamp, smoothstep } from "@/game/core/math";
import { WARM_POOL } from "./jungle/layout";
import { MUD_POOL } from "./savanna/layout";
import type { Point3, WorldId } from "./types";

export interface Pool extends Point3 {
  radius: number;
  kind: "water" | "mud";
  /** How high the top of it is drawn above the ground. */
  top: number;
}

const POOLS: Partial<Record<WorldId, readonly Pool[]>> = {
  jungle: [{ ...WARM_POOL, kind: "water", top: 0.07 }],
  savanna: [{ ...MUD_POOL, kind: "mud", top: 0.03 }],
};

/** How deep Milo stands in one, in metres: up to his knees. */
export const KNEE_DEEP = 0.25;
/** The rim of stones or mud, which is not wet, and how far in from it the pool is as deep as it gets. */
const RIM = 0.3;
const SLOPE = 0.35;
/** From so high above the ground on he is over the pool, and not in it. */
const OVER = 0.35;

/** The pool whose wet part (x, z) lies in, if any. */
export function poolAt(world: WorldId, x: number, z: number): Pool | null {
  const pools = POOLS[world];
  if (pools) for (const pool of pools) if (Math.hypot(x - pool.x, z - pool.z) < pool.radius - RIM) return pool;
  return null;
}

/** How much lower than his feet are Milo is drawn at (x, y, z): nothing outside a pool, less at its edge and as he hops out of it. */
export function sunkInPool(world: WorldId, x: number, y: number, z: number): number {
  const pool = poolAt(world, x, z);
  if (!pool) return 0;
  const inside = pool.radius - RIM - Math.hypot(x - pool.x, z - pool.z);
  return KNEE_DEEP * smoothstep(0, SLOPE, inside) * (1 - clamp((y - pool.y) / OVER, 0, 1));
}
