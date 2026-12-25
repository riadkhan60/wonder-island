/** A short press on the 3D view that stays where it is: somebody there is meant, and nobody wants to look round. */
import { describe, expect, it } from "vitest";
import { createStillPress } from "./stillPress";

describe("a still press", () => {
  it("is a finger or the mouse that goes down and up again at the same place", () => {
    const press = createStillPress();
    press.down(1, 200, 100, 0);
    expect(press.up(1, 203, 98, 180)).toBe(true);
  });

  it("may tremble a little, and take as long as a small child takes", () => {
    const press = createStillPress();
    press.down(1, 200, 100, 0);
    press.move(1, 208, 104);
    press.move(1, 201, 101);
    expect(press.up(1, 201, 101, 550)).toBe(true);
  });

  it("is none where somebody looks round, even if they come back to where they began", () => {
    const press = createStillPress();
    press.down(1, 200, 100, 0);
    press.move(1, 260, 100);
    press.move(1, 200, 100);
    expect(press.up(1, 200, 100, 200)).toBe(false);
    // Nor is a finger that was not seen on its way.
    press.down(2, 200, 100, 300);
    expect(press.up(2, 260, 100, 350)).toBe(false);
  });

  it("is none where a finger rests, and none where two of them pinch", () => {
    const press = createStillPress();
    press.down(1, 200, 100, 0);
    expect(press.up(1, 200, 100, 1500)).toBe(false);
    press.down(1, 200, 100, 2000);
    press.down(2, 300, 100, 2050);
    expect(press.up(1, 200, 100, 2100)).toBe(false);
    expect(press.up(2, 300, 100, 2120)).toBe(false);
    // The next one by itself is one again.
    press.down(3, 50, 50, 2500);
    expect(press.up(3, 50, 50, 2600)).toBe(true);
  });

  it("is none for whoever was never down, or was taken away", () => {
    const press = createStillPress();
    expect(press.up(7, 10, 10, 10)).toBe(false);
    press.down(1, 10, 10, 20);
    press.cancel();
    expect(press.up(1, 10, 10, 60)).toBe(false);
  });
});
