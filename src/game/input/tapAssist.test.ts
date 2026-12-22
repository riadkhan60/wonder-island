import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindTapAssist, createTapTracker } from "./tapAssist";

describe("tap tracker", () => {
  it("leaves a lone finger's tap to the browser", () => {
    const taps = createTapTracker();
    taps.down(1, 100, 100, 0);
    expect(taps.up(1, 101, 100, 120)).toBe(false);
  });

  it("claims a tap made while another finger is holding", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 320, 60, 400);
    expect(taps.up(2, 321, 61, 520)).toBe(true);
  });

  it("claims the tap even when the holding finger lifts first", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 320, 60, 400);
    taps.up(1, 200, 640, 450);
    expect(taps.up(2, 320, 60, 560)).toBe(true);
  });

  it("claims the first finger's tap too once a second finger has joined", () => {
    const taps = createTapTracker();
    taps.down(1, 100, 100, 0);
    taps.down(2, 300, 300, 50);
    taps.up(2, 300, 300, 150);
    expect(taps.up(1, 100, 100, 200)).toBe(true);
  });

  it("does not take a finger that slid away for a tap, even if it comes back", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    taps.move(2, 380, 300);
    taps.move(2, 300, 300);
    expect(taps.up(2, 300, 300, 300)).toBe(false);
  });

  it("does not take a finger that lifts somewhere else for a tap", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    expect(taps.up(2, 360, 300, 200)).toBe(false);
  });

  it("forgives the small wobble of a real fingertip", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    taps.move(2, 304, 297);
    expect(taps.up(2, 305, 296, 260)).toBe(true);
  });

  it("does not take a finger that rested on the screen for a tap", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    expect(taps.up(2, 300, 300, 5100)).toBe(false);
  });

  it("forgets a finger whose touch the browser took away", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    taps.cancel(2);
    expect(taps.up(2, 300, 300, 200)).toBe(false);
  });

  it("ignores a lift from a finger it never saw touch down", () => {
    const taps = createTapTracker();
    expect(taps.up(9, 10, 10, 0)).toBe(false);
  });

  it("goes back to leaving taps alone once every finger has lifted", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.down(2, 300, 300, 100);
    taps.up(2, 300, 300, 200);
    taps.up(1, 80, 700, 300);
    taps.down(3, 300, 300, 1000);
    expect(taps.up(3, 300, 300, 1100)).toBe(false);
  });

  it("starts afresh after a reset", () => {
    const taps = createTapTracker();
    taps.down(1, 80, 700, 0);
    taps.reset();
    taps.down(2, 300, 300, 100);
    expect(taps.up(2, 300, 300, 200)).toBe(false);
  });
});

describe("bindTapAssist", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Just enough of a page element: where it sits, and whether it can be pressed. */
  function element({ disabled = false, connected = true, inside = null as object | null } = {}) {
    const self = {
      isConnected: connected,
      closest: (selector: string) => (selector === ":disabled" && disabled ? self : null),
      contains: (other: unknown) => other === self || (other as { inside?: object } | null)?.inside === self,
      inside,
    };
    return self;
  }

  /** A finger by default; the first finger of a touch is the "primary" one. */
  function pointer(type: string, id: number, x: number, y: number, on: object | null, time: number, extra: object = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerType: "touch",
      isPrimary: false,
      pointerId: id,
      clientX: x,
      clientY: y,
      ...extra,
    });
    Object.defineProperty(event, "target", { value: on });
    Object.defineProperty(event, "timeStamp", { value: time });
    return event;
  }

  const FIRST = { isPrimary: true };

  function nativeClick(on: object) {
    const event = new Event("click", { cancelable: true });
    Object.defineProperty(event, "target", { value: on });
    return event;
  }

  function bind() {
    const page = new EventTarget();
    const clicks: { target: object; x: number; y: number }[] = [];
    const unbind = bindTapAssist({
      source: page,
      click: (target, x, y) => clicks.push({ target, x, y }),
    });
    return { page, clicks, unbind };
  }

  /** One thumb holds the joystick; another finger taps `button` at (320, 60). */
  function tapWithSecondFinger(page: EventTarget, button: object) {
    page.dispatchEvent(pointer("pointerdown", 1, 80, 700, element(), 0, FIRST));
    page.dispatchEvent(pointer("pointermove", 1, 80, 640, null, 100, FIRST));
    page.dispatchEvent(pointer("pointerdown", 2, 320, 60, button, 400));
    page.dispatchEvent(pointer("pointerup", 2, 321, 61, button, 520));
  }

  it("clicks the button under a second finger's tap, once the browser has finished with the lift", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    tapWithSecondFinger(page, button);
    expect(clicks).toEqual([]);
    vi.runAllTimers();
    expect(clicks).toEqual([{ target: button, x: 321, y: 61 }]);
    unbind();
  });

  it("leaves a lone tap to the browser", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    page.dispatchEvent(pointer("pointerdown", 1, 320, 60, button, 0, FIRST));
    page.dispatchEvent(pointer("pointerup", 1, 320, 60, button, 100, FIRST));
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("starts afresh with the first finger of a new touch, even if an earlier lift went missing", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    page.dispatchEvent(pointer("pointerdown", 1, 80, 700, element(), 0, FIRST));
    // Finger 1 lifts, but the page never hears of it. Later, a lone tap:
    page.dispatchEvent(pointer("pointerdown", 2, 320, 60, button, 3000, FIRST));
    page.dispatchEvent(pointer("pointerup", 2, 320, 60, button, 3100, FIRST));
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("does not count a held mouse button as a finger", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    page.dispatchEvent(pointer("pointerdown", 1, 500, 500, element(), 0, { pointerType: "mouse", isPrimary: true }));
    page.dispatchEvent(pointer("pointerdown", 2, 320, 60, button, 100, FIRST));
    page.dispatchEvent(pointer("pointerup", 2, 320, 60, button, 200, FIRST));
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("does not click a button that is switched off", () => {
    const { page, clicks, unbind } = bind();
    tapWithSecondFinger(page, element({ disabled: true }));
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("does not click a button that has left the page in the meantime", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    tapWithSecondFinger(page, button);
    button.isConnected = false;
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("does not click when the browser takes the touch away", () => {
    const { page, clicks, unbind } = bind();
    const button = element();
    page.dispatchEvent(pointer("pointerdown", 1, 80, 700, element(), 0, FIRST));
    page.dispatchEvent(pointer("pointerdown", 2, 320, 60, button, 400));
    page.dispatchEvent(pointer("pointercancel", 2, 320, 60, button, 450));
    page.dispatchEvent(pointer("pointerup", 2, 320, 60, button, 520));
    vi.runAllTimers();
    expect(clicks).toEqual([]);
    unbind();
  });

  it("swallows the browser's own click if one arrives for the same tap after all", () => {
    const { page, unbind } = bind();
    const button = element();
    tapWithSecondFinger(page, button);
    vi.runAllTimers();
    const late = nativeClick(button);
    page.dispatchEvent(late);
    expect(late.defaultPrevented).toBe(true);
    unbind();
  });

  it("swallows that click when it lands on the picture inside the button", () => {
    const { page, unbind } = bind();
    const button = element();
    tapWithSecondFinger(page, button);
    vi.runAllTimers();
    const late = nativeClick(element({ inside: button }));
    page.dispatchEvent(late);
    expect(late.defaultPrevented).toBe(true);
    unbind();
  });

  it("lets later clicks on the same button through", () => {
    const { page, unbind } = bind();
    const button = element();
    tapWithSecondFinger(page, button);
    vi.runAllTimers();
    vi.advanceTimersByTime(2000);
    const next = nativeClick(button);
    page.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
    unbind();
  });

  it("lets clicks on other buttons through", () => {
    const { page, unbind } = bind();
    tapWithSecondFinger(page, element());
    vi.runAllTimers();
    const other = nativeClick(element());
    page.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    unbind();
  });

  it("stops helping once unbound", () => {
    const { page, clicks, unbind } = bind();
    unbind();
    tapWithSecondFinger(page, element());
    vi.runAllTimers();
    expect(clicks).toEqual([]);
  });

  it("drops a click that was still waiting when unbound", () => {
    const { page, clicks, unbind } = bind();
    tapWithSecondFinger(page, element());
    unbind();
    vi.runAllTimers();
    expect(clicks).toEqual([]);
  });
});
