/**
 * Landing on something springy. A small child walks up against a mushroom,
 * presses Hop and keeps pushing the stick, and at a run Milo sailed just over
 * it. So a hop whose way leads over something springy is held back a little,
 * just enough for him to come down on it. And whoever only walks against its
 * side, for a trampoline calls for being run onto, hops onto it by himself.
 */
import { PLAYER } from "../config/player";
import type { BouncerSpec } from "../world/types";
import type { Locomotion, LocomotionTuning } from "./locomotion";

/** He pushes against its side for so many seconds, and hops onto it by himself. */
export const PUSHES = 0.25;
/** He is right at its side when there is no more air than this between the two of them. */
const AT_ITS_SIDE = 0.2;
/** He means it when he goes at least so straight at its middle, and is held up when he gets on at less than this share of his pace. */
const STRAIGHT_AT = 0.75;
const HELD_UP = 0.35;
/** Whatever is no higher than a step he walks onto. */
const STEP = 0.4;

/** How far from its middle he is brought down at most, as a share of the top's width: well inside its edge. */
const ON_TOP = 0.7;
/** What he keeps of his pace at least. Something that would take more is as good as behind him: he sails on. */
const KEEPS = 0.2;
/** Seconds before he is down in which nothing changes any more: he is over it by then. */
const AS_GOOD_AS_DOWN = 0.05;

/**
 * Eases Milo's pace while he hops, so that he lands on the springy thing his
 * way leads over. A flight that began on something springy is left alone: he
 * may go wherever the child steers. Changes `state`; call it once a step, after
 * the step's own movement rules.
 *
 * @param at where he is, with the height of his feet
 */
export function landOnSpringy(
  state: Locomotion,
  at: { x: number; y: number; z: number },
  springy: readonly BouncerSpec[],
  tuning: LocomotionTuning,
): void {
  const standing = state.airTime === 0 && !state.jumping;
  if (standing || state.thrown || tuning.swimCeiling !== undefined) return;
  const pace = Math.hypot(state.vx, state.vz);
  if (pace < 0.1) return;
  for (const thing of springy) {
    // When does he come down to the height of its top? Never, if his hop does not reach it.
    const squared = state.vy * state.vy - 2 * tuning.gravity * (thing.y + thing.capHeight - at.y);
    if (squared < 0) continue;
    const time = (state.vy + Math.sqrt(squared)) / tuning.gravity;
    if (time <= AS_GOOD_AS_DOWN) continue;
    // How far along his way its middle lies, and how far beside it (squared).
    const [dx, dz] = [thing.x - at.x, thing.z - at.z];
    const along = (dx * state.vx + dz * state.vz) / pace;
    const aside = dx * dx + dz * dz - along * along;
    const reach = thing.capRadius * ON_TOP;
    if (aside >= reach * reach) continue;
    const share = (along + Math.sqrt(reach * reach - aside)) / (pace * time);
    if (share < 1 && share >= KEEPS) {
      state.vx *= share;
      state.vz *= share;
    }
  }
}

/** What of Milo's walking counts here: the way that is asked for, up to 1 long, how fast he really gets on, and the pace that would be. */
export interface Push {
  x: number;
  z: number;
  speed: number;
  wanted: number;
}

/** Whether Milo, on his feet, walks against the side of something springy that a hop would take him onto. */
export function pushesAgainst(at: { x: number; y: number; z: number }, push: Push, springy: readonly BouncerSpec[], hop: number): boolean {
  const way = Math.hypot(push.x, push.z);
  if (way < 0.3 || push.speed > push.wanted * HELD_UP) return false;
  return springy.some((thing) => {
    const rise = thing.y + thing.capHeight - at.y;
    const [dx, dz] = [thing.x - at.x, thing.z - at.z];
    const apart = Math.hypot(dx, dz);
    return rise > STEP && rise < hop && apart < thing.capRadius + PLAYER.radius + AT_ITS_SIDE && dx * push.x + dz * push.z > STRAIGHT_AT * apart * way;
  });
}
