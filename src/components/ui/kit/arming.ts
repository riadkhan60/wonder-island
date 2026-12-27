/** When a card that has come up may be answered. Times are milliseconds on any clock that only runs forward. */

export interface Arming {
  /** The card is up from now on. */
  start(now: number): void;
  /** Whether a press at this moment counts. */
  ready(now: number): boolean;
}

/**
 * A card takes no answer until it has been up for `delay` milliseconds. With
 * "calm" every press before that makes it wait again from the start: however
 * long somebody hammers on it, only a press after a quiet moment answers it.
 */
export function createArming(delay: number, manner: "patient" | "calm" = "patient"): Arming {
  let since = Infinity;
  let armed = false;
  return {
    start(now) {
      since = now;
      armed = false;
    },
    ready(now) {
      armed ||= now - since >= delay;
      if (!armed && manner === "calm") since = now;
      return armed;
    },
  };
}
