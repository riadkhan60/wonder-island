import { afterEach, describe, expect, it, vi } from "vitest";
import { isTouchMode, watchTouchMode } from "./touchMode";

/** A window with a mouse as its main pointer, that a finger may still touch. */
function mouseWindow() {
  const heard = new Set<(event: { pointerType: string }) => void>();
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    addEventListener: (_: string, listener: (event: { pointerType: string }) => void) => heard.add(listener),
    removeEventListener: (_: string, listener: (event: { pointerType: string }) => void) => heard.delete(listener),
  });
  return { press: (pointerType: string) => heard.forEach((listener) => listener({ pointerType })), listeners: () => heard.size };
}

describe("fingers or keys", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes fingers for granted where there is no window to ask", () => {
    expect(isTouchMode()).toBe(true);
  });

  it("goes by the main pointer, until a finger is seen on a laptop's screen", () => {
    const screen = mouseWindow();
    const changed = vi.fn();
    const stop = watchTouchMode(changed);
    expect(isTouchMode()).toBe(false);
    screen.press("mouse");
    expect(isTouchMode()).toBe(false);
    screen.press("touch");
    screen.press("touch");
    expect(isTouchMode()).toBe(true);
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
    expect(screen.listeners()).toBe(0);
  });
});
