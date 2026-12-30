/**
 * Where the water gets too deep Milo is held back, and nothing is there to be
 * seen. So a child who goes on pushing hears a soft splash, and is told once
 * in a while where to go instead.
 */
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";

export const TOO_DEEP = {
  /** He has pushed against it for so many seconds: this is no mere touch of the shore. */
  pushes: 0.6,
  /** Seconds until the next splash, while he goes on, and until it is said again. */
  splashAgain: 2.4,
  sayAgain: 45,
} as const;

export interface Deep {
  /** Seconds that he has been held back. */
  held: number;
  /** When it last splashed and when it was last said, in game time. */
  splashed: number;
  said: number;
}

export const newDeep = (): Deep => ({ held: 0, splashed: -Infinity, said: -Infinity });

/** One step on, with him held back or not. Whether it splashes now, and whether it is said. Changes `deep`. */
export function pushOut(deep: Deep, held: boolean, now: number, dt: number): "splash" | "say" | null {
  deep.held = held ? deep.held + dt : 0;
  if (deep.held < TOO_DEEP.pushes || now - deep.splashed < TOO_DEEP.splashAgain) return null;
  deep.splashed = now;
  if (now - deep.said < TOO_DEEP.sayAgain) return "splash";
  deep.said = now;
  return "say";
}

/** What is said there. */
export const deepLine = (world: WorldId): string => `That is deep! Let's go back to ${getWorld(world).swim ? "the reef" : "dry land"}.`;
