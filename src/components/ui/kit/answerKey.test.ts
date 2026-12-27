import { describe, expect, it } from "vitest";
import { answered } from "./answerKey";

const press = (code: string, more: object = {}) => ({ code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...more });
const thing = (tagName: string) => ({ tagName }) as unknown as HTMLElement;

describe("E on a card", () => {
  const main = thing("BUTTON");
  const card = { querySelector: (what: string) => (what === "[data-autofocus]" ? main : null) } as unknown as HTMLElement;

  it("presses the button that is marked, as Enter does", () => {
    const other = thing("BUTTON");
    expect(answered(press("KeyE"), card, other)).toBe(other);
  });

  it("presses the main one while none is marked", () => {
    expect(answered(press("KeyE"), card, thing("DIALOG"))).toBe(main);
    expect(answered(press("KeyE"), card, null)).toBe(main);
  });

  it("does nothing while it is held down, with another key, or where it could be meant for something else", () => {
    expect(answered(press("KeyE", { repeat: true }), card, main)).toBeNull();
    for (const key of ["ctrlKey", "metaKey", "altKey"]) expect(answered(press("KeyE", { [key]: true }), card, main)).toBeNull();
    for (const tag of ["INPUT", "SELECT", "TEXTAREA", "SUMMARY"]) expect(answered(press("KeyE"), card, thing(tag)), tag).toBeNull();
    for (const code of ["KeyW", "Space", "Enter", "KeyP"]) expect(answered(press(code), card, main), code).toBeNull();
  });
});
