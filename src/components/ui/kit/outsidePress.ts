/**
 * Notices a press that both starts and ends outside a card: the cue to put the
 * card away, for browsers that do not do this by themselves yet.
 */
export interface OutsidePress {
  /** A finger or the mouse went down, outside the card or on it. */
  down(id: number, outside: boolean): void;
  /** It lifted. True when that same press began outside and ends outside. */
  up(id: number, outside: boolean): boolean;
}

/**
 * Whether a press is on what lies behind a card. The browser hands such a press
 * to the card itself, as it does one between the card's edge and what is in it,
 * so the place counts as well; and whatever is pressed on the card is never
 * outside, though it may stick out over the edge.
 */
export function isOutside(card: Element, { target, clientX, clientY }: Pick<PointerEvent, "target" | "clientX" | "clientY">): boolean {
  if (target !== card) return false;
  const { left, right, top, bottom } = card.getBoundingClientRect();
  return clientX < left || clientX > right || clientY < top || clientY > bottom;
}

export function createOutsidePress(): OutsidePress {
  /** The finger that pressed outside the card, while it is still down. */
  let pressed: number | null = null;

  return {
    down(id, outside) {
      pressed = outside ? id : null;
    },

    up(id, outside) {
      const samePress = id === pressed;
      pressed = null;
      return samePress && outside;
    },
  };
}
