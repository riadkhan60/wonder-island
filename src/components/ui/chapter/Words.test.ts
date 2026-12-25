/** What is said in the last chapter, as it stands on the page. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { styleRules } from "@/test/styles";
import { Words, type Said } from "./Words";

const page = (said: Said | null) => renderToStaticMarkup(createElement(Words, { said, className: "gala__said" }));
const saying = (line: string): Said => ({ serial: 1, line, tone: "call" });
const SHORT = "Hooray!";
const LONG = "Run to the golden star, Milo! That is your place, right in the middle!";

describe("the words in the last chapter", () => {
  it("have a place that is always there, so that they are read out as they come", () => {
    for (const said of [null, saying(SHORT)]) expect(page(said)).toMatch(/^<p class="said gala__said" aria-live="polite">/);
    expect(page(null)).toBe('<p class="said gala__said" aria-live="polite"></p>');
    expect(page(saying(SHORT))).toContain(`>${SHORT}</span>`);
  });

  it("stay until they have been read, a short word as well, and then fade away", () => {
    const stays = (line: string) => Number(/--stays:(\d+)ms/.exec(page(saying(line)))![1]);
    expect(stays(LONG)).toBeGreaterThan(sayingTime(LONG));
    expect(stays(SHORT)).toBeGreaterThan(2000);
    expect(page(saying(LONG))).toContain('data-fade=""');
    // For that is what the stylesheet has them fade by.
    for (const sheet of ["chapter.css", "gala.css"]) {
      const fades = styleRules(sheet).filter(({ selector, says }) => /said span\[data-fade\]/.test(selector) && /said-away[^,]*var\(--stays/.test(says.animation ?? ""));
      expect(fades.length, sheet).toBeGreaterThan(0);
    }
  });

  it("are marked where they are long, so that they are set a little smaller on a phone", () => {
    expect(page(saying(SHORT))).not.toContain("data-long");
    expect(page(saying(LONG))).toContain('data-long=""');
  });
});
