/** How big the letters are, and with them all there is on the screen: every card, button and sign is measured in letters. */
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lettersAt, rulesAt, styleRules } from "@/test/styles";

describe("bigger letters, as somebody has set them for all their pages", () => {
  it("are as big as the window can hold, and the usual ones are never made smaller", () => {
    for (const [wide, high] of [[320, 480], [360, 640], [390, 664], [844, 390], [844, 331], [1280, 720]]) {
      expect(lettersAt(wide, high), `${wide} × ${high}`).toBe(16);
      expect(lettersAt(wide, high, 24), `${wide} × ${high}`).toBeGreaterThan(16);
    }
    expect(lettersAt(390, 664, 24)).toBeLessThan(22);
    expect(lettersAt(1280, 720, 24)).toBe(24);
  });
});

describe("the letters on a big screen", () => {
  it("grow with the window from 1280 by 720 on, so that a child finds everything as big in it as in that one", () => {
    expect(lettersAt(1920, 1080)).toBeCloseTo(24);
    expect(lettersAt(2560, 1440)).toBeCloseTo(32);
    expect(lettersAt(3840, 2160)).toBeCloseTo(48);
    // As far as the shorter way allows: the browser's own bars take some of the height, and some screens are very wide.
    expect(lettersAt(1920, 945)).toBeCloseTo(21);
    expect(lettersAt(2560, 1080)).toBeCloseTo(24);
    expect(lettersAt(1600, 1200)).toBeCloseTo(20);
    // Never by a jump, however somebody drags the corner of the window.
    for (let wide = 1200; wide < 2600; wide += 8) expect(lettersAt(wide + 8, 1440) - lettersAt(wide, 1440), `${wide}`).toBeLessThanOrEqual(0.11);
  });

  it("are the usual ones on phones and tablets, which are held close", () => {
    for (const [wide, high] of [[932, 430], [430, 932], [820, 1180], [1180, 820], [1024, 1366], [1280, 800]]) expect(lettersAt(wide, high), `${wide} × ${high}`).toBe(16);
  });

  it("are never smaller than somebody has set them", () => {
    expect(lettersAt(1920, 1080, 20)).toBeCloseTo(24);
    expect(lettersAt(1920, 1080, 32)).toBeGreaterThanOrEqual(24);
    expect(lettersAt(2560, 1440, 24)).toBeCloseTo(32);
  });

  // A browser asks how wide the window is in letters as somebody has set them, and never in those of the page.
  it("leave everything where it would be with the usual letters in a smaller window: no rule is for the one and not for the other", () => {
    const sheets = readdirSync("src/styles").filter((file) => file.endsWith(".css"));
    expect(sheets.length).toBeGreaterThan(15);
    for (const file of sheets) {
      const rules = styleRules(file);
      for (const [wide, high] of [[1281, 721], [1366, 768], [1440, 900], [1536, 730], [1600, 1200], [1920, 945], [1920, 1080], [2560, 1080], [2560, 1440], [1440, 2560], [3840, 2160]]) {
        for (const wished of [16, 20, 24]) {
          const letters = lettersAt(wide, high, wished);
          if (letters < wished) continue;
          expect(rulesAt(rules, (wide * 16) / wished, (high * 16) / wished), `${file} at ${wide} × ${high}, letters of ${wished}`).toEqual(rulesAt(rules, (wide * 16) / letters, (high * 16) / letters));
        }
      }
    }
  });
});
