/** What stands over the game while Milo plays. */
import { describe, expect, it } from "vitest";
import { rulesAt, styleRules } from "@/test/styles";

const HUD = styleRules("hud.css");
const BUTTONS = ["leaf", "sun", "sky", "coral", "teal", "lilac"].map((tone) => `var(--color-${tone})`);

describe("what is said about a try", () => {
  it("does not look like something to press: no white rim, no edge below, and none of the buttons' colours", () => {
    for (const [wide, high] of [[390, 664], [844, 390], [1280, 720]]) {
      const all = rulesAt(HUD, wide, high);
      const plain = all[":is(.cheer, .said) span"];
      expect(plain.border).toMatch(/transparent$/);
      expect(plain["box-shadow"]).not.toMatch(/^0 \d+px 0 /);
      for (const [selector, says] of Object.entries(all)) {
        if (/^\.(cheer|said) span\[data-(result|tone)/.test(selector) && says.background) expect(BUTTONS, selector).not.toContain(says.background);
      }
    }
  });

  it("has the star of a right answer beside the words, not on a line of its own above them", () => {
    for (const [wide, high] of [[390, 664], [844, 390], [1280, 720]]) {
      expect(rulesAt(HUD, wide, high)['.cheer span[data-result="correct"]'], `${wide} × ${high}`).toMatchObject({ display: "inline-flex", "align-items": "center" });
    }
  });

  it("breaks between two sentences before it breaks within one", () => {
    expect(rulesAt(HUD, 390, 664)[".sentence"]).toMatchObject({ display: "inline-block" });
  });
});

describe("the tune that Milo copies", () => {
  it("is over him in the middle on a phone held sideways as well, off the stones he has to find", () => {
    for (const [wide, high] of [[844, 390], [667, 331], [640, 300], [1280, 720], [390, 664]]) {
      const all = rulesAt(HUD, wide, high);
      const tune = { ...all[".tune"], ...all[".ui:has(> .pad) > .tune"] };
      expect(tune["inset-block"] ?? "", `${wide} × ${high}`).not.toMatch(/^auto/);
      const rem = Number(/([\d.]+)rem\)$/.exec(tune["inset-block-start"])![1]);
      // The top of the bar beside a notch-free edge is 12 px down; Milo's ears begin above the middle.
      expect(12 + rem * 16 + 3.7 * 16, `${wide} × ${high}`).toBeLessThan(high * 0.5);
      expect(12 + rem * 16, `${wide} × ${high}`).toBeGreaterThanOrEqual(12 + 3.4 * 16);
    }
  });
});
