import { clamp } from "@/game/core/math";

/**
 * The share of the screen's height that the card with a friend's words
 * covers, from its upper edge down (`card`, measured from the top of the
 * screen). The friend's picture sticks out over that edge at the card's left
 * corner, from `picture` on, which is under 0: on an upright screen, where the
 * card is as wide as the screen, the two who talk stand right over it, so
 * there it counts as well.
 */
export function coveredByTalk(screen: { wide: number; high: number }, card: number, picture: number): number {
  if (screen.high <= 0) return 0;
  const top = screen.wide < screen.high ? card + picture : card;
  return clamp((screen.high - top) / screen.high, 0, 1);
}
