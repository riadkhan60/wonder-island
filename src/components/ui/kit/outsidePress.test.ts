import { describe, expect, it } from "vitest";
import { createOutsidePress } from "./outsidePress";

describe("outside press", () => {
  it("notices a finger that presses and lifts outside the card", () => {
    const press = createOutsidePress();
    press.down(1, true);
    expect(press.up(1, true)).toBe(true);
  });

  it("ignores a press that starts on the card and slides off it", () => {
    const press = createOutsidePress();
    press.down(1, false);
    expect(press.up(1, true)).toBe(false);
  });

  it("ignores a press that starts outside and ends on the card", () => {
    const press = createOutsidePress();
    press.down(1, true);
    expect(press.up(1, false)).toBe(false);
  });

  it("ignores the lift of a finger that was already down before the card appeared", () => {
    const press = createOutsidePress();
    expect(press.up(1, true)).toBe(false);
  });

  it("counts every press once, so a stray lift later on does not repeat it", () => {
    const press = createOutsidePress();
    press.down(1, true);
    press.up(1, true);
    expect(press.up(2, true)).toBe(false);
  });

  it("ignores another finger lifting while the first is still pressing outside", () => {
    const press = createOutsidePress();
    press.down(1, true);
    expect(press.up(2, true)).toBe(false);
  });
});
