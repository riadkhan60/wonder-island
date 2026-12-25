/**
 * Tells a short press on the 3D view from looking round: a finger, or the
 * mouse, that goes down and soon up again where it was. Whoever is under it is
 * meant then. Pure bookkeeping, no DOM.
 */

/** A small child's finger may tremble so many pixels, and stay down so many milliseconds. */
const STILL = { within: 14, longest: 700 } as const;

export interface StillPress {
  down(id: number, x: number, y: number, time: number): void;
  move(id: number, x: number, y: number): void;
  /** True when that was a still press, all by itself. */
  up(id: number, x: number, y: number, time: number): boolean;
  cancel(): void;
}

export function createStillPress(): StillPress {
  const fingers = new Map<number, { x: number; y: number; time: number; still: boolean }>();
  return {
    down(id, x, y, time) {
      // Two fingers at once zoom.
      for (const finger of fingers.values()) finger.still = false;
      fingers.set(id, { x, y, time, still: fingers.size === 0 });
    },
    move(id, x, y) {
      const finger = fingers.get(id);
      if (finger && Math.hypot(x - finger.x, y - finger.y) > STILL.within) finger.still = false;
    },
    up(id, x, y, time) {
      this.move(id, x, y);
      const finger = fingers.get(id);
      fingers.delete(id);
      return finger !== undefined && finger.still && time - finger.time <= STILL.longest;
    },
    cancel() {
      fingers.clear();
    },
  };
}
