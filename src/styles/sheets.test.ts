/** The cards that interrupt the game, in the lowest windows and with the biggest letters. */
import { describe, expect, it } from "vitest";
import { rulesAt, styleRules } from "@/test/styles";

const SHEETS = styleRules("sheets.css");

/** Letters half as big again are in their window as the usual ones are in a window of two thirds of its size. */
const buttonsAt = (wide: number, high: number, letters = 16) => rulesAt(SHEETS, (wide * 16) / letters, (high * 16) / letters)[".sheet__actions--grid"];

describe("a card with more on it than fits", () => {
  it("fades out softly at the end where there is more, above as well as below", () => {
    const body = rulesAt(SHEETS, 844, 390)[".sheet__body"];
    expect(body["mask-image"]).toBe("linear-gradient(transparent, #000 var(--rolled), #000 calc(100% - 1.5rem), transparent)");
    // How much is faded above grows as it is rolled, and is nothing while its first line is in view.
    expect(body["--rolled"]).toBe("0px");
    expect(body["animation-timeline"]).toBe("scroll(self)");
  });
});

describe("the settings", () => {
  it("stand in two columns in a low window that is wide enough, where one would hide the last of them", () => {
    for (const [wide, high] of [[844, 390], [844, 331], [740, 304]]) {
      const rules = rulesAt(SHEETS, wide, high);
      expect(rules[".settings"]?.["grid-template-columns"], `${wide} × ${high}`).toBe("1fr 1fr");
      // Each slider beside its switch, so that music and sounds are one row together.
      expect(rules[".settings .setting--volume"]["grid-template-columns"]).toBe("auto auto auto 1fr");
    }
    for (const [wide, high] of [[568, 320], [390, 664], [1280, 720], [768, 1024]]) expect(rulesAt(SHEETS, wide, high)[".settings"], `${wide} × ${high}`).toBeUndefined();
  });

  it("do so on small phones held sideways too, with each slider below its name, so that half of the next row shows there is more", () => {
    for (const [wide, high] of [[608, 340], [640, 360], [667, 375], [720, 360]]) {
      const rules = rulesAt(SHEETS, wide, high);
      expect(rules[".settings"]?.["grid-template-columns"], `${wide} × ${high}`).toBe("1fr 1fr");
      expect(rules[".settings .setting--volume"]?.["grid-template-columns"], `${wide} × ${high}`).toBeUndefined();
      expect(rules[".settings .setting"]["grid-template-columns"]).toBe("auto 1fr auto");
      expect(rules[".settings .setting--volume .slider, .settings .setting--choice .setting__wide"]["grid-column"]).toBe("1 / -1");
      // A little lower than elsewhere, and no lower than a finger is wide.
      expect(parseFloat(rules[".settings .setting__name"]["min-block-size"])).toBeLessThan(parseFloat(rules[".setting__name"]["min-block-size"]));
      expect(parseFloat(rules[".settings .setting__name"]["min-block-size"]) * 16).toBeGreaterThanOrEqual(44);
    }
    expect(rulesAt(SHEETS, 844, 390)[".settings .setting--volume .slider"]["grid-column"]).toBe("auto");
  });

  it("have music and sounds in one row each on the smallest phones held sideways, and the beginning of the third row in view", () => {
    for (const [wide, high] of [[480, 320], [568, 320], [600, 331]]) {
      const rules = rulesAt(SHEETS, wide, high);
      expect(rules[".settings"], `${wide} × ${high}`).toBeUndefined();
      expect(rules[".settings .setting--volume"]?.["grid-template-columns"], `${wide} × ${high}`).toBe("auto 5.5rem auto 1fr");
      expect(rules[".settings .setting--volume .slider"]["grid-column"]).toBe("auto");
      const name = parseFloat(rules[".settings .setting__name"]["min-block-size"]);
      expect(name * 16).toBeGreaterThanOrEqual(44);
      const row = Math.max(name, parseFloat(rules[".settings .setting__icon"]["block-size"])) + 2 * parseFloat(rules[".settings .setting"]["padding-block"]);
      // 132 px of them are in view there, and 1.25rem of the third row should be.
      expect(2 * row + 1.25).toBeLessThan(132 / 16);
    }
    // Upright there is room below each other.
    expect(rulesAt(SHEETS, 390, 664)[".settings .setting--volume"]).toBeUndefined();
  });
});

describe("the buttons of the pause card", () => {
  it.each([
    [568, 320, 24],
    [480, 320, 24],
    [844, 390, 24],
    [568, 320, 20],
    [1000, 250, 16],
    [320, 568, 24],
  ])("scroll in a window of %i × %i with letters of %i pixels, where they do not all fit, and none is squeezed", (wide, high, letters) => {
    expect(buttonsAt(wide, high, letters)).toMatchObject({ flex: "0 1 auto", "min-block-size": "0", "overflow-y": "auto", "grid-auto-rows": "max-content" });
  });

  it("stand in one column where two of their words do not fit side by side", () => {
    expect(buttonsAt(320, 568, 24)["grid-template-columns"]).toBe("minmax(0, 1fr)");
    expect(buttonsAt(320, 568)["grid-template-columns"]).toBe("1fr 1fr");
  });

  it("stand still wherever there is room for them", () => {
    for (const [wide, high] of [[568, 320], [480, 320], [844, 390], [390, 664], [320, 568], [1280, 720]]) expect(buttonsAt(wide, high)["overflow-y"], `${wide} × ${high}`).toBeUndefined();
  });
});
