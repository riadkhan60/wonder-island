/**
 * The very first steps. Whoever has never walked in the game is shown how,
 * again and again, and told how twice, until Milo has gone a few steps.
 */
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";

export const FIRST_STEPS = {
  /** Milo has gone this far, in metres: whoever steers him knows how. */
  walked: 3,
  /** He has stood for so many seconds, and nobody has touched anything, when it is said how. */
  sayAfter: [8, 25],
} as const;

export interface Waiting {
  /** Seconds that he has stood with nobody at the controls. */
  stood: number;
  /** How often it has been said how to walk. */
  told: number;
}

/**
 * A little later. `tell` is true when it is time to say how. Whoever has
 * `sent` Milo to something by touching it knows what to do: while he is on his
 * way nothing is said, and the wait begins anew after it.
 */
export function waitForSteps(waiting: Waiting, seconds: number, busy: boolean, sent: boolean): Waiting & { tell: boolean } {
  if (sent) return { stood: waiting.told === 0 ? 0 : FIRST_STEPS.sayAfter[waiting.told - 1], told: waiting.told, tell: false };
  if (busy) return { ...waiting, tell: false };
  const stood = waiting.stood + seconds;
  const tell = waiting.told < FIRST_STEPS.sayAfter.length && stood >= FIRST_STEPS.sayAfter[waiting.told];
  return { stood, told: waiting.told + (tell ? 1 : 0), tell };
}

/** How to walk, in words: with the ball that is on the screen, or with the key that lights up. In Rainbow Forest a star lies straight ahead. */
export function howToWalk(world: WorldId, touch: boolean): string {
  const press = touch ? "Push the blue ball up" : "Press the up arrow";
  const goes = getWorld(world).swim ? "swims" : "walks";
  return world === "forest" ? `${press}, and Milo walks to the star!` : `${press}, and Milo ${goes}!`;
}
