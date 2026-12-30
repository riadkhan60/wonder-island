import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dimBehind } from "./leaving";

describe("the dimmed game behind a card", () => {
  /** All that the page has to be able to do for it. */
  const marks = new Set<string>();

  beforeEach(() => {
    marks.clear();
    vi.stubGlobal("document", {
      documentElement: { toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name)) },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is dimmed as long as a card is up", () => {
    const gone = dimBehind();
    expect(marks.has("data-dimmed")).toBe(true);
    gone();
    expect(marks.has("data-dimmed")).toBe(false);
  });

  it("does not brighten up between two cards that follow one another", () => {
    const first = dimBehind();
    const second = dimBehind();
    first();
    expect(marks.has("data-dimmed"), "the second card is still up").toBe(true);
    second();
    expect(marks.has("data-dimmed")).toBe(false);
  });
});
