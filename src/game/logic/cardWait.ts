/**
 * How long a reward card leaves the picture to the moment that earned it. The
 * star whirls up, Milo jumps for joy and somebody says what has been found:
 * a card that came at once would cover all of it. So it comes a moment later
 * and crowns it. Counted by the game's own clock, which stands still in a
 * pause.
 */
export const CARD_WAIT = {
  /** Seconds from the star, the gem, the helping hand or the little one that was found. */
  moment: 1.3,
  /** From the end of the talk in which the little ones come home, for the hops of whoever they belong to. */
  home: 1.6,
  /** So long it waits, and no longer, for the last of them to be in their place. */
  homeMost: 5,
} as const;

/** What a card waits for: the game's time from which it may come up and, where the little ones are on their way home, the time until which it waits for them. */
export interface CardWait {
  from?: number;
  most?: number;
}

/** Whether a card may come up now; `homing` while a little one is still on its way home. */
export function mayComeUp({ from, most }: CardWait, now: number, homing: boolean): boolean {
  if (from === undefined) return true;
  return now >= from && !(homing && most !== undefined && now < most);
}
