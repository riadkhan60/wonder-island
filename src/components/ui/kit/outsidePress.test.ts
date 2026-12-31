import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Modal } from "./Modal";
import { createOutsidePress, isOutside, swallowClick } from "./outsidePress";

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

describe("a card that came up in the middle of a press", () => {
  /** How a browser tells a finger's click from one of the keyboard, or of a screen reader: that one counts no presses. */
  const [finger, keyboard] = [{ detail: 1 }, { detail: 0 }];

  it("takes no click that belongs to the press which opened it", () => {
    const press = createOutsidePress();
    expect(press.up(1, true)).toBe(false);
    expect(press.means(finger)).toBe(false);
  });

  it("takes every click of a press that began while it was up", () => {
    const press = createOutsidePress();
    press.up(1, true);
    press.down(2, false);
    press.up(2, false);
    expect(press.means(finger)).toBe(true);
    expect(press.means(finger)).toBe(true);
  });

  it("takes a click without any press before it from the first moment", () => {
    expect(createOutsidePress().means(keyboard)).toBe(true);
  });

  it("stays up when the thumb that was on the stick lifts, after another finger has touched something on it", () => {
    const press = createOutsidePress();
    press.down(2, false);
    press.up(2, false);
    expect(press.up(1, true)).toBe(false);
  });
});

describe("the click of the press that has put a card away", () => {
  /** A card is put away, and behind it something listens for clicks. */
  const page = () => {
    const window = new EventTarget();
    const heard: number[] = [];
    swallowClick(window as Window);
    window.addEventListener("click", (event) => heard.push((event as CustomEvent<number>).detail));
    const click = (detail: number) => window.dispatchEvent(new CustomEvent("click", { detail, cancelable: true }));
    return { window, heard, click };
  };

  it("does not press what lay behind the card, and only that one click is kept from it", () => {
    const { heard, click } = page();
    expect(click(1), "and nothing else comes of it").toBe(false);
    expect(heard).toEqual([]);
    click(1);
    expect(heard).toEqual([1]);
  });

  it("is waited for no longer once another press begins", () => {
    const { window, heard, click } = page();
    window.dispatchEvent(new Event("pointerdown"));
    click(1);
    expect(heard).toEqual([1]);
  });

  it("is never one of the keyboard", () => {
    const { heard, click } = page();
    click(0);
    expect(heard).toEqual([0]);
  });
});

describe("the browser's own way to close a card", () => {
  it("is Esc and Back alone: its press outside also counts one that began before the card was there", () => {
    const card = createElement(() => Modal({ titleId: "card", onClose: () => {}, children: "Hello" }));
    expect(renderToStaticMarkup(card)).toMatch(/<dialog[^>]* closedby="closerequest"/i);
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
