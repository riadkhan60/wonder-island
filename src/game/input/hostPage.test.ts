/** Whether the game has the browser's page to itself. */
import { describe, expect, it } from "vitest";
import { insideAnotherPage } from "./hostPage";

describe("the page the game stands in", () => {
  it("is its own where the window is its own parent", () => {
    const own: { parent?: unknown } = {};
    own.parent = own;
    expect(insideAnotherPage(own)).toBe(false);
  });

  it("is somebody else's where the window has another one for its parent", () => {
    expect(insideAnotherPage({ parent: {} })).toBe(true);
  });

  it("is nobody else's where there is no window at all, as while the page is written on a server", () => {
    expect(insideAnotherPage({})).toBe(false);
    expect(insideAnotherPage()).toBe(false);
  });
});
