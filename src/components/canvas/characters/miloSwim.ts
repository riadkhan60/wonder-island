/**
 * How Milo holds himself while he swims, as plain numbers, so his pose can be
 * checked against his bubble helmet without drawing anything.
 */

/** The share of his body's lean that Milo's head leans back by, so it stays nearly level. */
export const HEAD_STEADY = 0.65;

/** Seconds that one stroke of the arms lasts, after each paddle upwards. */
export const STROKE_SECONDS = 0.3;

/** How far Milo leans forward in the water: a little while he floats, well into it when he swims along flat out (`along` 1). */
export function swimLean(along: number): number {
  return 0.18 + 0.5 * along;
}

/** How far through a stroke his arms are, from the seconds since the last paddle: 0, rising to 1, and back to 0. */
export function strokeAt(sincePaddle: number): number {
  return sincePaddle >= 0 && sincePaddle < STROKE_SECONDS ? Math.sin((sincePaddle / STROKE_SECONDS) * Math.PI) : 0;
}

/** One arm's pose: its swing about the shoulder (negative reaches forward) and how far it is raised out to the side. */
export interface ArmPose {
  swing: number;
  raise: number;
}

/**
 * One arm while Milo swims (`side` -1 is his left). `stroke` is how far
 * through a paddle's stroke he is, `along` how fast he swims along (0 still,
 * 1 flat out), and `wave` and `beat` are slow and quick swings of time from -1
 * to 1. Floating, his arms stay out wide like a starfish's and wave gently;
 * every paddle sweeps them down to his sides; swimming along, he reaches
 * forward with one and then the other.
 */
export function swimArm(side: -1 | 1, stroke: number, along: number, wave: number, beat: number): ArmPose {
  const wide = 1.05 + 0.12 * wave;
  return {
    swing: along * (-0.7 + side * beat * 0.5) + stroke * 0.3,
    raise: wide + (0.55 - wide) * along - 0.6 * stroke,
  };
}
