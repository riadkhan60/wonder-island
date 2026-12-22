/**
 * Turns raw pointer movement into camera gestures: one finger (or the mouse)
 * orbits, two fingers pinch to zoom. Pure bookkeeping, no DOM.
 */

export interface GestureDelta {
  /** Pixels dragged right and down since the last move. */
  dragX: number;
  dragY: number;
  /** Positive zooms out, negative zooms in (same sense as a mouse wheel). */
  zoom: number;
}

export interface OrbitGesture {
  /** True while at least one pointer is down. */
  readonly active: boolean;
  down(id: number, x: number, y: number): void;
  move(id: number, x: number, y: number): GestureDelta;
  up(id: number): void;
  cancel(): void;
}

/** How many wheel-units of zoom one pixel of pinch is worth. */
const PINCH_ZOOM = 2.5;

export function createOrbitGesture(): OrbitGesture {
  const pointers = new Map<number, { x: number; y: number }>();

  /** Distance between the first two fingers. */
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return {
    get active() {
      return pointers.size > 0;
    },

    down(id, x, y) {
      pointers.set(id, { x, y });
    },

    move(id, x, y) {
      const pointer = pointers.get(id);
      if (!pointer) return { dragX: 0, dragY: 0, zoom: 0 };

      if (pointers.size >= 2) {
        const before = spread();
        pointer.x = x;
        pointer.y = y;
        return { dragX: 0, dragY: 0, zoom: (before - spread()) * PINCH_ZOOM };
      }

      const delta = { dragX: x - pointer.x, dragY: y - pointer.y, zoom: 0 };
      pointer.x = x;
      pointer.y = y;
      return delta;
    },

    up(id) {
      pointers.delete(id);
    },

    cancel() {
      pointers.clear();
    },
  };
}
