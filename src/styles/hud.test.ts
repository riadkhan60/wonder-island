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

describe("the stick that comes to the thumb", () => {
  it("lies over the picture without taking the tap that is meant for what is under it", () => {
    expect(rulesAt(HUD, 844, 390)[".stick__base"]).toMatchObject({ "pointer-events": "none" });
  });

  it("glides home when it is let go, but comes at once, and is yellow while he runs", () => {
    const all = rulesAt(HUD, 844, 390);
    expect(all[".stick:not([data-active]) .stick__base"]?.transition).toMatch(/^translate 160ms/);
    expect(all[".stick__base"]?.transition).toBeUndefined();
    expect(all[".stick[data-running] .stick__knob"]?.background).toBe("var(--color-sun)");
  });
});

describe("what stands at the bottom of a low window with a keyboard", () => {
  const rem = (length: string) => Number(/([\d.]+)rem/.exec(length)?.[1] ?? 0) * 16;

  it("leaves Milo in view: his feet are at two thirds of the height, and the prompt begins below them", () => {
    for (const [wide, high] of [[844, 390], [740, 360], [640, 360]]) {
      const prompt = rulesAt(HUD, wide, high)[".talk-prompt"];
      expect(high - 12 - rem(prompt["inset-block-end"]) - rem(prompt["min-block-size"]), `${wide} × ${high}`).toBeGreaterThan(high * 0.67);
    }
  });

  it("is a lower card of keys than in a big window", () => {
    const [low, big] = [rulesAt(HUD, 844, 390), rulesAt(HUD, 1280, 720)];
    expect(rem(low[".hints--play .kbd"]["block-size"])).toBeLessThan(28);
    expect(rem(low[".hints--play"].padding)).toBeLessThan(rem(big[".hints--play"].padding));
  });
});

describe("a word of help on an upright phone", () => {
  it("is up in the sky, for Milo stands right above the stick, and between the thumbs on one held sideways", () => {
    expect(rulesAt(HUD, 390, 664)[".ui:has(> .pad) > .tip"]["inset-block"]).toMatch(/safe-top.* auto$/);
    expect(rulesAt(HUD, 844, 390)[".ui:has(> .pad) > .tip"]["inset-block"]).toMatch(/^auto /);
  });
});
