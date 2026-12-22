/**
 * How a toy rocket leaves its pad on the moon. It trembles for a moment,
 * climbs straight up, faster and faster, and where it stops a new star lights
 * up in the sky. Plain sums of time, so the drawing only has to ask how old a
 * launch is.
 */

export const LAUNCH = {
  /** Seconds the rocket trembles on its pad before it lifts off. */
  rumble: 0.4,
  /** Seconds its climb takes. */
  climb: 2.4,
  /** How high above its pad it climbs: that is where its star stays. */
  height: 18,
  /** Seconds its star takes to light up once the rocket has arrived. */
  kindle: 0.5,
} as const;

/** How far the trembling rocket moves to either side at most, and how often it goes to and fro each second. */
const TREMBLE = { reach: 0.016, beat: 9 };

/** How high above its pad a rocket is, this many seconds after Milo launched it. */
export function launchLift(age: number): number {
  const k = Math.min(1, Math.max(0, (age - LAUNCH.rumble) / LAUNCH.climb));
  return LAUNCH.height * k * k;
}

/** How far to one side a rocket is as it trembles before lift-off: more and more, and not at all once it flies. */
export function launchTremble(age: number): number {
  if (age <= 0 || age >= LAUNCH.rumble) return 0;
  return Math.sin(age * TREMBLE.beat * Math.PI * 2) * TREMBLE.reach * (age / LAUNCH.rumble);
}

/** Whether a rocket is still to be seen: until it arrives where its star will shine. */
export function rocketShown(age: number): boolean {
  return age < LAUNCH.rumble + LAUNCH.climb;
}

/**
 * How brightly a launched rocket's star shines, from 0 to 1: not at all until
 * the rocket arrives, and fully ever after. A rocket launched on an earlier
 * visit is infinitely old, and its star shines.
 */
export function starGlow(age: number): number {
  const k = (age - LAUNCH.rumble - LAUNCH.climb) / LAUNCH.kindle;
  if (k <= 0) return 0;
  return k > 1 - 1e-9 ? 1 : k;
}
