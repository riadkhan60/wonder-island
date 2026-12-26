import { describe, expect, it } from "vitest";
import { createPace, createSwipe, tabAfter, turnOf } from "./turning";

describe("a finger that goes over the book", () => {
  /** A finger that goes from here to there. */
  const swipe = (dx: number, dy: number) => {
    const finger = createSwipe();
    finger.down(1, 200, 300);
    return finger.up(1, 200 + dx, 300 + dy);
  };

  it("turns the page as one turns a page: to the left for the next one, to the right for the one before", () => {
    expect(swipe(-90, 4)).toBe("next");
    expect(swipe(90, -10)).toBe("previous");
    // Small hands go a little up or down as well.
    expect(swipe(-80, 40)).toBe("next");
  });

  it("does not turn it when it taps, trembles, or goes up and down the words", () => {
    for (const [dx, dy] of [[0, 0], [-20, 3], [35, 0], [-60, 200], [10, -300], [-70, 65]]) expect(swipe(dx, dy), `${dx} ${dy}`).toBeNull();
  });

  it("counts only from where it went down, and only for one finger", () => {
    const finger = createSwipe();
    expect(finger.up(1, 0, 0)).toBeNull();
    finger.down(1, 200, 300);
    expect(finger.up(2, 0, 300)).toBeNull();
    // Two fingers are somebody who holds the phone, or wants to look closer.
    finger.down(1, 200, 300);
    finger.down(2, 260, 300);
    expect(finger.up(2, 100, 300)).toBeNull();
    expect(finger.up(1, 40, 300)).toBeNull();
    // The browser scrolls with it.
    finger.down(3, 200, 300);
    finger.cancel();
    expect(finger.up(3, 40, 300)).toBeNull();
    finger.down(4, 200, 300);
    expect(finger.up(4, 40, 300)).toBe("next");
    expect(finger.up(4, 40, 300)).toBeNull();
  });
});

describe("how fast the pages can be turned", () => {
  it("is as fast as a page turns: a second tap that comes too soon, as with small hands, turns no other", () => {
    const pace = createPace(300);
    expect(pace(1000)).toBe(true);
    expect(pace(1100)).toBe(false);
    expect(pace(1299)).toBe(false);
    expect(pace(1300)).toBe(true);
    expect(pace(1599)).toBe(false);
    expect(pace(5000)).toBe(true);
  });
});

describe("the row of islands", () => {
  it("is gone along with the arrow keys, round its ends, and to its first and last with Home and End", () => {
    expect(tabAfter("ArrowRight", 3, 19)).toBe(4);
    expect(tabAfter("ArrowRight", 18, 19)).toBe(0);
    expect(tabAfter("ArrowLeft", 3, 19)).toBe(2);
    expect(tabAfter("ArrowLeft", 0, 19)).toBe(18);
    expect(tabAfter("Home", 7, 19)).toBe(0);
    expect(tabAfter("End", 7, 19)).toBe(18);
    for (const key of ["Enter", " ", "Tab", "ArrowDown", "x"]) expect(tabAfter(key, 3, 19), key).toBeNull();
  });
});

describe("the arrow keys", () => {
  const press = (key: string, more: object = {}) => turnOf({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false, ...more });

  it("turn the pages and move the words", () => {
    expect(press("ArrowRight")).toBe("next");
    expect(press("ArrowLeft")).toBe("previous");
    expect(press("ArrowDown")).toBe("down");
    expect(press("ArrowUp")).toBe("up");
    expect(press("PageDown")).toBe("far-down");
    expect(press("PageUp")).toBe("far-up");
    for (const key of ["Enter", " ", "Escape", "Tab", "a"]) expect(press(key)).toBeNull();
  });

  it("are left alone where they mean something to the browser, or have been used already", () => {
    for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { defaultPrevented: true }]) expect(press("ArrowLeft", more)).toBeNull();
  });
});
