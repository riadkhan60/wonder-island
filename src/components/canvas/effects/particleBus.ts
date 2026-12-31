/**
 * A tiny mailbox for sparkle effects. Anything in the 3D scene can ask for a
 * burst of sparkles; the particle system picks the requests up on its next frame.
 */

export interface Burst {
  x: number;
  y: number;
  z: number;
  /** Number of sparkles. */
  count: number;
  colors: readonly string[];
  /** How fast they fly outwards, in units per second. */
  speed: number;
  /** Extra upward push. */
  lift: number;
  /** How hard they are pulled back down. */
  gravity: number;
  /** Seconds each sparkle lives. */
  life: number;
  size: number;
  /** Leaves instead of sparkles: they come away one after the other and flutter down. */
  leaves?: boolean;
}

const DEFAULTS: Omit<Burst, "x" | "y" | "z"> = {
  count: 12,
  colors: ["#fff2a6", "#ffd84a", "#ffffff"],
  speed: 3.2,
  lift: 2.2,
  gravity: 5,
  life: 0.9,
  size: 0.22,
};

const queue: Burst[] = [];
/** Old requests are dropped if nobody is listening (for example on the menu). */
const MAX_QUEUED = 16;

export function spawnBurst(burst: Partial<Burst> & Pick<Burst, "x" | "y" | "z">): void {
  if (queue.length >= MAX_QUEUED) queue.shift();
  queue.push({ ...DEFAULTS, ...burst });
}

/** Hands over every waiting request and empties the mailbox. */
export function drainBursts(): Burst[] {
  return queue.splice(0, queue.length);
}
