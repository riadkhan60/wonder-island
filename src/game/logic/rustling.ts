/**
 * When the greenery rustles: as Milo comes into a bush or among big leaves,
 * and now and then for as long as he runs about in them. Never while he only
 * stands there, and never more often than every second or so.
 */
import type { Reach } from "@/game/world/clearance";

export const RUSTLE = {
  /** Seconds between two rustles, at least; and as he runs on in the same plant. */
  every: 1,
  on: 1.6,
  /** Slower than this, in metres a second, he brushes against nothing. */
  from: 0.8,
  /** Of how far a plant reaches, so much counts: its outermost tips make no sound. */
  share: 0.85,
} as const;

export interface Rustling {
  /** Which plant he is in, or -1. */
  among: number;
  /** When it rustled last. */
  last: number;
}

export const newRustling = (): Rustling => ({ among: -1, last: -Infinity });

/** Which plant is at (x, z), or -1. The one he is in already is asked first. */
function plantAt(plants: readonly Reach[], x: number, z: number, already: number): number {
  if (already >= 0 && within(plants[already], x, z)) return already;
  for (let i = 0; i < plants.length; i++) if (within(plants[i], x, z)) return i;
  return -1;
}

function within(plant: Reach, x: number, z: number): boolean {
  const dx = x - plant.x;
  const dz = z - plant.z;
  const far = plant.reach * RUSTLE.share;
  return dx * dx + dz * dz < far * far;
}

/** Whether there is a rustle now, with Milo at (x, z) going at `speed`. Changes `state`. */
export function rustles(state: Rustling, plants: readonly Reach[], x: number, z: number, speed: number, now: number): boolean {
  const was = state.among;
  state.among = plantAt(plants, x, z, was);
  if (state.among < 0 || speed < RUSTLE.from) return false;
  if (now - state.last < (state.among === was ? RUSTLE.on : RUSTLE.every)) return false;
  state.last = now;
  return true;
}
