/**
 * How a race flag in the canyon goes up its pole once Milo takes hold of it.
 * It starts where it had slid down to, low on the pole, hanging limp and
 * half furled. It goes up hand over hand, pull after pull, and as it rises
 * the breeze takes it, lifts its free end and shakes it out, until it flies
 * straight out from the top of the pole for good. Plain sums of time, like a
 * kite's climb (see kite), so the drawing only has to ask how old a pull is.
 * The flag is drawn flying (see jobModels), and these say how far up its pole
 * it is, how far its free end hangs and how much of its length is out at
 * each moment.
 */
import type * as THREE from "three";

/**
 * How high up its pole the middle of the flag's edge is: where it had slid
 * down to, in reach of Milo's hands and clear of the old tyre the pole stands
 * in, and where it flies, well over his head.
 */
export const FLAG_HOIST = { low: 1.17, high: 2.55 } as const;

export const FLAG_RISE = {
  /** Seconds from Milo's first pull to flying at the top. */
  climb: 1.8,
  /** How many pulls take it up: it rises with each, and hangs still for a moment between two. */
  pulls: 3,
  /** How far below level its free end hangs before the breeze takes it (radians): limp, yet open enough to be seen to be a flag. */
  droop: 0.6,
  /** How much of its length shows while it hangs half furled. */
  furled: 0.68,
} as const;

/** How a flag is drawn at one moment: `lift` of the way up its pole, its free end hanging `droop` below level (radians), `out` of its length showing. */
export interface FlagPose {
  lift: number;
  droop: number;
  out: number;
}

/** How far a flag that waits turns to and fro on its pole (radians), and how quickly: from its edge a flag is a bare pole, and so it shows its flat side to everybody by turns. */
const SWING = { far: 0.9, pace: 0.8 } as const;

/** How far to one side a waiting flag has turned at a moment: each of the six in its own time. */
export const waitingSwing = (t: number, index: number) => SWING.far * Math.sin(t * SWING.pace + index * 1.9);

/** Slow to start, slow to stop. */
const eased = (k: number) => k * k * (3 - 2 * k);

/** Where a flag is on its way up, this many seconds after Milo's first pull. A flag raised on an earlier visit is infinitely old: it flies. */
export function flagPose(age: number): FlagPose {
  const k = Math.min(1, Math.max(0, age / FLAG_RISE.climb));
  if (k >= 1) return { lift: 1, droop: 0, out: 1 };
  // Hand over hand: each pull takes it one share of the way, and it never slips back.
  const pull = k * FLAG_RISE.pulls;
  const pulled = Math.floor(pull);
  const lift = (pulled + eased(pull - pulled)) / FLAG_RISE.pulls;
  // The breeze lifts its free end quickly at first, and shakes the cloth out all the way up.
  const left = 1 - k;
  return { lift, droop: FLAG_RISE.droop * left * left, out: FLAG_RISE.furled + (1 - FLAG_RISE.furled) * eased(k) };
}

/**
 * Sets `matrix` to draw a flying flag at its place `age` seconds after
 * Milo's first pull, flying out the way `flies` points (towards sin, cos). The
 * flag is made flying along +z from the top of its pole, which stands up
 * through the origin. It is slid down the pole and its length is leant down
 * and drawn in, never turned: so its edge along the pole stays on the pole
 * and upright all the way up, while its free end hangs, lifts and opens out.
 * A flag that `waited` pointing another way swings round into the breeze, the
 * short way, as it rises.
 */
export function flagMatrix(matrix: THREE.Matrix4, spot: { x: number; y: number; z: number }, flies: number, age: number, waited = flies): THREE.Matrix4 {
  const { lift, droop, out } = flagPose(age);
  const swing = Math.atan2(Math.sin(waited - flies), Math.cos(waited - flies));
  const turn = flies + swing * (1 - lift);
  // One metre along the flag as it is made: this far out from the pole now, and this far down.
  const along = out * Math.cos(droop);
  const fall = out * Math.sin(droop);
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  const height = spot.y + (FLAG_HOIST.high - FLAG_HOIST.low) * (lift - 1);
  return matrix.set(
    cos, 0, sin * along, spot.x,
    0, 1, -fall, height,
    -sin, 0, cos * along, spot.z,
    0, 0, 0, 1,
  );
}
