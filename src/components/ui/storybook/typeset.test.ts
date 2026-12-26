import { describe, expect, it } from "vitest";
import { PAGES } from "@/game/storybook/pages";
import { typeset } from "./typeset";

describe("how the words of the book are set", () => {
  it("has quotation marks that open and close, as in a printed book", () => {
    expect(typeset('"Hoo hoo!" said Olive. "Is it you?"')).toBe("\u201CHoo hoo!\u201D said Olive. \u201CIs it you?\u201D");
    expect(typeset('She said, "Go!"')).toBe("She said, \u201CGo!\u201D");
    expect(typeset("Olive's map isn't the ducklings' map.")).toBe("Olive\u2019s map isn\u2019t the ducklings\u2019 map.");
    expect(typeset("Then... nothing.")).toBe("Then\u2026 nothing.");
  });

  it("closes on every page whatever it opens", () => {
    for (const page of PAGES) {
      for (const lines of [[page.says], [page.loves], [page.goodAt], [page.fact], [page.title], page.story.flat()]) {
        // What somebody says may go on in the next line, and a poem from verse to verse.
        const set = lines.map(typeset).join(" ");
        expect(set, set).toBe(typeset(lines.join(" ")));
        expect(set, set).not.toMatch(/["']|\.\.\./);
        expect(set, set).not.toMatch(/\u201C\s|\s\u201D/);
        const marks = set.match(/[\u201C\u201D]/g) ?? [];
        expect(marks, `${page.who}: ${set}`).toEqual(marks.map((_, i) => (i % 2 === 0 ? "\u201C" : "\u201D")));
        expect(marks.length % 2, `${page.who}: ${set}`).toBe(0);
      }
    }
  });
});
