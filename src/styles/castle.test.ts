import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/castle.css", "utf8");

/** The number of rem after `name:` wherever it is set in some CSS. */
const rems = (name: string, from: string) => [...from.matchAll(new RegExp(`${name}:\\s*(-?[\\d.]+)rem`, "g"))].map((match) => Number(match[1]));

describe("the card of the castle's games", () => {
  it("lights the speaker with a ring that stays off the words beside it, however close they come", () => {
    const [rule] = css.match(/\.castle-card \.btn\[data-hint\] \{[^}]*\}/) ?? [""];
    const [glow] = css.match(/@keyframes card-glow \{[\s\S]*?\n {2}\}/) ?? [""];
    const wide = rems("outline-width", rule);
    // Standing still, and at the wide end of its slow glow.
    const off = [...rems("outline-offset", rule), ...rems("outline-offset", glow)];
    expect(wide).toHaveLength(1);
    expect(off).toHaveLength(2);
    expect(css).toMatch(/\.castle-card \.btn\[data-hint\] \{\s*animation-name: card-glow;/);
    const apart = rems("--apart", css);
    expect(apart.length).toBeGreaterThan(2);
    expect(wide[0] + Math.max(...off)).toBeLessThanOrEqual(Math.min(...apart));
  });
});
