/**
 * Browsers only turn a touch into a click when it is the only finger on the
 * screen. A child steering with one thumb would find every button dead under
 * the other. This notices those extra-finger taps and clicks for them.
 */

/** A fingertip may wobble this many pixels and still be tapping. */
const TAP_SLOP = 16;
/** A finger that stays down longer than this is resting, not tapping. */
const TAP_TIME_MS = 1000;
/** If the browser does click for the same tap after all, it does so within this time. */
const ECHO_MS = 500;

export interface TapTracker {
  /** A finger touched the screen. */
  down(id: number, x: number, y: number, time: number): void;
  /** A finger slid to a new place. */
  move(id: number, x: number, y: number): void;
  /** A finger lifted. True when that was a tap the browser will not click for. */
  up(id: number, x: number, y: number, time: number): boolean;
  /** The browser took a finger's touch away (to scroll, for an alert...). */
  cancel(id: number): void;
  /** Forget every finger (the page lost the screen). */
  reset(): void;
}

interface Finger {
  /** Where and when it touched down. */
  x: number;
  y: number;
  time: number;
  /** Another finger was on the screen at some point while this one was. */
  shared: boolean;
  /** It slid too far from where it touched down to be a tap. */
  strayed: boolean;
}

export function createTapTracker(): TapTracker {
  const fingers = new Map<number, Finger>();
  const farFrom = (finger: Finger, x: number, y: number) => Math.hypot(x - finger.x, y - finger.y) > TAP_SLOP;

  return {
    down(id, x, y, time) {
      // With two fingers down at once the browser gives up on clicking for either.
      const shared = fingers.size > 0;
      if (shared) for (const other of fingers.values()) other.shared = true;
      fingers.set(id, { x, y, time, shared, strayed: false });
    },

    move(id, x, y) {
      const finger = fingers.get(id);
      if (finger && farFrom(finger, x, y)) finger.strayed = true;
    },

    up(id, x, y, time) {
      const finger = fingers.get(id);
      if (!finger) return false;
      fingers.delete(id);
      return finger.shared && !finger.strayed && !farFrom(finger, x, y) && time - finger.time <= TAP_TIME_MS;
    },

    cancel(id) {
      fingers.delete(id);
    },

    reset() {
      fingers.clear();
    },
  };
}

type TapSource = Pick<EventTarget, "addEventListener" | "removeEventListener">;

const ON_THE_WAY_DOWN = { capture: true } as const;

/** The few things asked of whatever was tapped. */
type Tapped = EventTarget & Partial<Pick<Element, "isConnected" | "closest" | "contains">>;

export interface TapAssistOptions {
  /** Where the touches are heard. Defaults to the whole window. */
  source?: TapSource;
  /** Presses whatever was tapped. Defaults to sending it a real click. */
  click?: (target: EventTarget, x: number, y: number) => void;
}

function sendClick(target: EventTarget, x: number, y: number): void {
  // `detail: 1` marks it as a pointer's click; keyboard presses carry 0.
  target.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: x, clientY: y }),
  );
}

/** Wires the tap tracker to a page. Returns a cleanup function. */
export function bindTapAssist({ source = window, click = sendClick }: TapAssistOptions = {}): () => void {
  const taps = createTapTracker();
  /** What each finger touched down on. */
  const pressed = new Map<number, Tapped>();
  const waiting = new Set<ReturnType<typeof setTimeout>>();
  /** The tap that was last clicked for, in case the browser clicks for it as well. */
  let helped: { target: Tapped; until: number } | null = null;
  let clicking = false;

  const forgetFingers = () => {
    taps.reset();
    pressed.clear();
  };

  const onDown = (raw: Event) => {
    const event = raw as PointerEvent;
    if (event.pointerType !== "touch") return;
    // The first finger of a new touch: no other can still be down, whatever was missed earlier.
    if (event.isPrimary) forgetFingers();
    taps.down(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    if (event.target) pressed.set(event.pointerId, event.target);
  };

  const onMove = (raw: Event) => {
    const event = raw as PointerEvent;
    if (event.pointerType === "touch") taps.move(event.pointerId, event.clientX, event.clientY);
  };

  const onUp = (raw: Event) => {
    const event = raw as PointerEvent;
    if (event.pointerType !== "touch") return;
    const target = pressed.get(event.pointerId);
    pressed.delete(event.pointerId);
    if (!taps.up(event.pointerId, event.clientX, event.clientY, event.timeStamp) || !target) return;

    const { clientX: x, clientY: y } = event;
    // Like the browser's own click, ours comes after everything else about the lift is done.
    const timer = setTimeout(() => {
      waiting.delete(timer);
      // The button may have gone, or been switched off, while the finger was on it.
      if (target.isConnected === false || target.closest?.(":disabled")) return;
      helped = { target, until: Date.now() + ECHO_MS };
      clicking = true;
      try {
        click(target, x, y);
      } finally {
        clicking = false;
      }
    }, 0);
    waiting.add(timer);
  };

  const onCancel = (raw: Event) => {
    const event = raw as PointerEvent;
    taps.cancel(event.pointerId);
    pressed.delete(event.pointerId);
  };

  const onClick = (raw: Event) => {
    if (clicking || !helped) return;
    const { target, until } = helped;
    if (Date.now() > until) {
      helped = null;
      return;
    }
    const clicked = raw.target as Tapped | null;
    if (!clicked) return;
    // The same tap, wherever inside the button each click happened to land.
    if (clicked === target || target.contains?.(clicked as Node) || clicked.contains?.(target as Node)) {
      helped = null;
      raw.preventDefault();
      raw.stopImmediatePropagation();
    }
  };

  // Listening on the way down, so nothing on the page can hide a touch from the tracker.
  source.addEventListener("pointerdown", onDown, ON_THE_WAY_DOWN);
  source.addEventListener("pointermove", onMove, ON_THE_WAY_DOWN);
  source.addEventListener("pointerup", onUp, ON_THE_WAY_DOWN);
  source.addEventListener("pointercancel", onCancel, ON_THE_WAY_DOWN);
  source.addEventListener("click", onClick, ON_THE_WAY_DOWN);
  source.addEventListener("blur", forgetFingers);

  return () => {
    source.removeEventListener("pointerdown", onDown, ON_THE_WAY_DOWN);
    source.removeEventListener("pointermove", onMove, ON_THE_WAY_DOWN);
    source.removeEventListener("pointerup", onUp, ON_THE_WAY_DOWN);
    source.removeEventListener("pointercancel", onCancel, ON_THE_WAY_DOWN);
    source.removeEventListener("click", onClick, ON_THE_WAY_DOWN);
    source.removeEventListener("blur", forgetFingers);
    for (const timer of waiting) clearTimeout(timer);
    waiting.clear();
  };
}
