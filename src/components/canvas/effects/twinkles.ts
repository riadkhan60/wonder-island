/** Which stars twinkle. No React in here. */
import type { StarSpec } from "@/game/world/types";

/** Twinkles are only made for stars this close to Milo. */
export const TWINKLE_RANGE = 45;

/** The star that `pick`, from 0 up to 1, falls on, if it is near Milo and still waiting for him. There may be no stars at all. */
export function starToTwinkle(stars: readonly StarSpec[], collected: readonly string[], milo: { x: number; z: number }, pick: number): StarSpec | null {
  if (stars.length === 0) return null;
  const star = stars[Math.floor(pick * stars.length)];
  const near = Math.hypot(star.x - milo.x, star.z - milo.z) < TWINKLE_RANGE;
  return near && !collected.includes(star.id) ? star : null;
}
