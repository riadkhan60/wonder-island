import { describe, expect, it } from "vitest";
import { createOutsidePress, isOutside } from "./outsidePress";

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

describe("where a press is", () => {
  const card = { getBoundingClientRect: () => ({ left: 100, right: 500, top: 50, bottom: 350 }) } as Element;
  const press = (target: unknown, clientX: number, clientY: number) => isOutside(card, { target, clientX, clientY } as PointerEvent);

  it("is outside beyond each of the card's edges, where the browser hands what is behind it to the card itself", () => {
    for (const [x, y] of [[99, 200], [501, 200], [300, 49], [300, 351]]) expect(press(card, x, y), `${x}, ${y}`).toBe(true);
  });

  it("is on the card between its edge and what is in it", () => {
    for (const [x, y] of [[100, 50], [300, 200], [500, 350]]) expect(press(card, x, y), `${x}, ${y}`).toBe(false);
  });

  it("is on the card wherever something of it is pressed, as on an arrow that sticks out at its side", () => {
    expect(press({}, 520, 200)).toBe(false);
    expect(press({}, 300, 200)).toBe(false);
  });
});
