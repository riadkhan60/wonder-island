/**
 * Which presses a card listens to: only those that began while it was up. A
 * card may come up in the middle of a press, under the finger that opened it
 * or while a thumb is on the stick, and the end of such a press means nothing
 * to it. One that both starts and ends outside puts the card away.
 */
export interface OutsidePress {
  /** A finger or the mouse went down, outside the card or on it. */
  down(id: number, outside: boolean): void;
  /** It lifted. True when that same press began outside and ends outside. */
  up(id: number, outside: boolean): boolean;
  /** Whether a click is meant for the card. One of the keyboard or of a screen reader, which counts no presses, always is. */
  means(click: Pick<MouseEvent, "detail">): boolean;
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
  /** Whether any press at all has begun since the card came up. */
  let begun = false;

  return {
    down(id, outside) {
      begun = true;
      pressed = outside ? id : null;
    },

    up(id, outside) {
      const samePress = id === pressed;
      pressed = null;
      return samePress && outside;
    },

    means({ detail }) {
      return begun || detail === 0;
    },
  };
}

/** Heard before anything on the page. */
const FIRST = { capture: true } as const;

/**
 * The finger has just put a card away as it lifted, and its click is still to
 * come: it would press whatever lay behind the card at that place.
 */
export function swallowClick(page: Pick<Window, "addEventListener" | "removeEventListener"> = window): void {
  const over = () => {
    page.removeEventListener("click", swallow, FIRST);
    page.removeEventListener("pointerdown", over, FIRST);
  };
  const swallow = (event: MouseEvent) => {
    over();
    if (event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  page.addEventListener("click", swallow, FIRST);
  page.addEventListener("pointerdown", over, FIRST);
}
