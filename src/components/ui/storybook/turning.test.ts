import { describe, expect, it } from "vitest";
import { boxToMove, createPace, createSwipe, tabAfter, turnOf } from "./turning";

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

describe("how soon the next press counts", () => {
  /** A press, and when the page got round to it. */
  const at = (made: number, heard = made) => ({ made, heard });

  it("is as soon as the page has turned: a second tap that comes before that, as with small hands, turns no other", () => {
    const pace = createPace();
    expect(pace(at(1000), 300)).toBe(true);
    expect(pace(at(1100), 300)).toBe(false);
    expect(pace(at(1299), 300)).toBe(false);
    expect(pace(at(1300), 300)).toBe(true);
    expect(pace(at(1599), 300)).toBe(false);
    expect(pace(at(5000), 300)).toBe(true);
  });

  it("is later after a press that has put something else under the finger, whatever that is", () => {
    const pace = createPace();
    expect(pace(at(1000), 600)).toBe(true);
    expect(pace(at(1400), 300)).toBe(false);
    expect(pace(at(1599), 0)).toBe(false);
    expect(pace(at(1600), 0)).toBe(true);
    // What needs no wait after it holds nothing up.
    expect(pace(at(1600), 300)).toBe(true);
  });

  it("is told by when it was made: a slow phone hears both of two taps late, and the second later still", () => {
    const pace = createPace();
    expect(pace(at(1000, 1400), 300)).toBe(true);
    // Made before anybody could see what the first had changed.
    expect(pace(at(1200, 1950), 300)).toBe(false);
    expect(pace(at(1690, 1960), 300)).toBe(false);
    expect(pace(at(1700, 1970), 300)).toBe(true);
  });

  it("is after a second at the latest, whatever a browser says of when it was made", () => {
    const pace = createPace();
    expect(pace(at(0, 1000), 300)).toBe(true);
    expect(pace(at(0, 1200), 300)).toBe(false);
    expect(pace(at(0, 2300), 300)).toBe(true);
    // Not every browser counts from the same moment: a press is never later than it is heard.
    expect(pace(at(1.7e12, 2500), 300)).toBe(false);
    expect(pace(at(1.7e12, 2600), 300)).toBe(true);
  });
});

describe("the words that an arrow key moves", () => {
  const box = (name: string, holds: number, shows: number, ...inside: string[]) => ({ name, scrollHeight: holds, clientHeight: shows, contains: (one: unknown) => inside.includes(one as string) });
  const moved = (boxes: ReturnType<typeof box>[], focused: string | null) => boxToMove(boxes, focused as never)?.name;

  it("are those the keyboard is in, and the story's where it is in neither", () => {
    const both = [box("profile", 500, 420, "friend"), box("story", 700, 420, "title")];
    expect(moved(both, "friend")).toBe("profile");
    expect(moved(both, "title")).toBe("story");
    expect(moved(both, "next")).toBe("story");
    expect(moved(both, null)).toBe("story");
  });

  it("are only such as go on out of sight", () => {
    expect(moved([box("profile", 500, 420, "friend"), box("story", 421, 420)], "next")).toBe("profile");
    expect(moved([box("profile", 420, 420, "friend"), box("story", 700, 420)], "friend")).toBe("story");
    expect(moved([box("all", 900, 0, "friend"), box("profile", 420, 420, "friend"), box("story", 400, 420)], "friend")).toBeUndefined();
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
