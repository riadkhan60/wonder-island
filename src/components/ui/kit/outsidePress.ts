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
