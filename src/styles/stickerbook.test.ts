/** The sticker book in every window: its buttons are big enough for a small finger, what moves costs nothing, and nothing moves that should not. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pixels, rulesFor, styleRules, toldTo } from "@/test/styles";
import { WINDOWS } from "@/test/windows";

const SHEETS = ["controls.css", "sheets.css", "stickerbook.css"].flatMap(styleRules);
const CSS = readFileSync("src/styles/stickerbook.css", "utf8");
/** The least a small finger needs. */
const FINGER = 60;

describe("the sticker book", () => {
  it("has arrows, pictures of pages, stickers and clues that a small finger can hit, in every window", () => {
    for (const [wide, high] of WINDOWS) {
      const rules = rulesFor(SHEETS, wide, high);
      const told = (...names: string[]) => toldTo(rules, wide, high, (selector) => names.includes(selector));
      const px = (length: string) => pixels(length, wide, high, { rem: 16 });
      const at = `${wide}x${high}`;
      expect(px(told(".btn", ".btn--round", ".stickerbook__turn")["min-block-size"]), at).toBeGreaterThanOrEqual(FINGER);
      const tab = told(".stickerbook__tab");
      expect(Math.min(px(tab["inline-size"]), px(tab["block-size"])), at).toBeGreaterThanOrEqual(FINGER);
      expect(px(told(".stickerbook__sticker")["inline-size"]), at).toBeGreaterThanOrEqual(80);
      expect(px(told(".stickerbook__clue")["min-block-size"]), at).toBeGreaterThanOrEqual(FINGER);
    }
  });

  it("moves only what costs nothing to move, and is still for whoever wants it still", () => {
    const calm = CSS.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(calm).toBeGreaterThan(0);
    expect(CSS.slice(0, calm)).not.toMatch(/animation|@keyframes/);
    for (const [, frames] of CSS.matchAll(/@keyframes [\w-]+ \{([^@]*?)\n {2}\}/g)) {
      for (const [, name] of frames.matchAll(/([\w-]+):/g)) expect(["opacity", "translate", "scale"]).toContain(name);
    }
    // The light behind a new sticker comes and goes far more slowly than what could trouble anybody.
    expect(CSS).toMatch(/stickerbook-shine 2\.6s/);
  });
});
