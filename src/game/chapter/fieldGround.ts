/**
 * The ground of Friendship Field: one wide green plain that rolls so softly
 * that two hundred animals can stand anywhere on it as on a floor, with a
 * beach and the sea all round.
 */
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import type { WorldConfig } from "@/game/world/types";

export const GROUND: WorldConfig = {
  size: 232,
  // The ground bends so little that squares of two metres show all of it.
  segments: 116,
  seaLevel: 0,
  islandRadius: 95,
  deepWaterLimit: -0.75,
  // The day everybody came to play.
  seed: 20261225,
};

/** How high the plain lies, how much it rolls from the lowest place to the highest, and how many rolls there are to a metre. */
const LEVEL = 1.9;
const ROLLS = { high: 2.6, often: 0.02 } as const;
/** From this share of the way to the coast the land goes down to the sea; how high the shelf under water lies there; and how the sea bed falls off beyond. */
const BEACH = 0.9;
const SHELF = -0.6;
const BED = { deepest: -4, falls: 8 } as const;

/** How the coast wobbles: how far, how many times round the island, and where each wave of it begins. */
export const COAST_WAVES = [
  [1.4, 3, 1.2],
  [1.1, 5, 0.4],
] as const;

/** How far it is from the middle to the coast in a direction: a wobbly ring. */
export function fieldCoast(angle: number): number {
  return COAST_WAVES.reduce((far, [high, often, from]) => far + high * Math.sin(often * angle + from), GROUND.islandRadius);
}

/** How high the ground is. The sea is at 0. */
export function fieldHeight(x: number, z: number): number {
  const out = Math.hypot(x, z) / fieldCoast(Math.atan2(z, x));
  if (out >= 1) return Math.max(BED.deepest, SHELF - (out - 1) * BED.falls);
  const plain = LEVEL + (fbm2D(x * ROLLS.often, z * ROLLS.often, GROUND.seed, 1) - 0.5) * ROLLS.high;
  return plain + (SHELF - plain) * smoothstep(BEACH, 1, out);
}
