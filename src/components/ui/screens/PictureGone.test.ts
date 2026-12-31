/** What a child is told where the picture has gone and does not come back by itself. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PICTURE_GONE, PictureGone } from "./PictureGone";

const html = () => renderToStaticMarkup(createElement(PictureGone));
const words = () => html().replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("the card for a picture that has gone", () => {
  it("says what happened, what to press and that nothing is lost, in words a child knows", () => {
    expect(words()).toContain(PICTURE_GONE.title);
    expect(words()).toContain(PICTURE_GONE.text);
    expect(PICTURE_GONE.text).toMatch(/green button/);
    expect(PICTURE_GONE.text).toMatch(/stars are safe/);
    for (const hard of [/graphics/i, /webgl/i, /context/i, /error/i, /reload/i, /browser/i]) expect(words()).not.toMatch(hard);
  });

  it("is told to whoever cannot see it as well, and has one button only, which is green", () => {
    expect(html()).toMatch(/role="alert"/);
    expect(html().match(/<button/g)).toHaveLength(1);
    expect(html()).toMatch(/<button[^>]*btn--leaf/);
  });

  it("has the keyboard ready at that button, but not inside another page, which may be using it", () => {
    expect(html()).toMatch(/<button[^>]*autofocus/);
    vi.stubGlobal("parent", {});
    try {
      expect(html()).not.toMatch(/autofocus/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
