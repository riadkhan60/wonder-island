/**
 * The maths of the on-screen joystick: turns "where the thumb is, relative to
 * the middle of the base" into a push direction for Milo.
 */

/** Fraction of the base radius in which the stick counts as resting. */
export const STICK_DEAD_ZONE = 0.14;

export interface StickReading {
  /** Push to the right, -1..1. */
  x: number;
  /** Push forward (up the screen), -1..1. */
  y: number;
  /** Where to draw the knob, in pixels from the centre of the base. */
  knobX: number;
  knobY: number;
}

export function stickFromOffset(dx: number, dy: number, radius: number): StickReading {
  const distance = Math.hypot(dx, dy);
  if (radius <= 0 || distance === 0) return { x: 0, y: 0, knobX: 0, knobY: 0 };

  // The knob follows the thumb, but never leaves the base.
  const reach = Math.min(distance, radius);
  const knobX = (dx / distance) * reach;
  const knobY = (dy / distance) * reach;

  const tilt = reach / radius;
  if (tilt <= STICK_DEAD_ZONE) return { x: 0, y: 0, knobX, knobY };

  // Stretch what is left of the travel over 0..1, so the push starts from nothing.
  const strength = (tilt - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE);
  return {
    x: (dx / distance) * strength,
    // Screens count downwards; forward for Milo is up.
    y: (-dy / distance) * strength,
    knobX,
    knobY,
  };
}
