/** How things come and go in the airfield's games: in the same time at any number of pictures a second, and with a little spring. */
import { clamp, smoothstep } from "@/game/core/math";

/** Goes on evenly from `value` to 0 or 1, all of it in `long` seconds. */
export const evenly = (value: number, on: boolean, long: number, dt: number): number => clamp(value + (on ? dt : -dt) / long, 0, 1);

/** How big something is that comes, `share` of the way: a little bigger than it will be, just before it is there; for whoever wants less motion, `calm`, never bigger. */
export const popped = (share: number, calm: boolean): number => {
  const t = clamp(share, 0, 1);
  return smoothstep(0, 1, t) * (calm || t === 1 ? 1 : 1 + 0.35 * Math.sin(t * Math.PI));
};
