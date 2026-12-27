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
    for (const [wide, high] of [[640, 300], [390, 664], [1280, 720], [768, 1024]]) expect(rulesAt(SHEETS, wide, high)[".settings"], `${wide} × ${high}`).toBeUndefined();
  });
});

describe("bigger letters, as somebody has set them for all their pages", () => {
  const says = styleRules("theme.css").find(({ selector, says }) => selector === "html" && says["font-size"])!.says["font-size"];
  const [across, down] = [/100vw \/ ([\d.]+)/, /100dvh \/ ([\d.]+)/].map((part) => Number(part.exec(says)![1]));
  const letters = (wide: number, high: number, wished: number) => Math.min(wished, wide / across, high / down);

  it("are as big as the window can hold, and the usual ones are never made smaller", () => {
    for (const [wide, high] of [[320, 480], [360, 640], [390, 664], [844, 390], [844, 331], [1280, 720]]) {
      expect(letters(wide, high, 16), `${wide} × ${high}`).toBe(16);
      expect(letters(wide, high, 24), `${wide} × ${high}`).toBeGreaterThan(16);
    }
    expect(letters(390, 664, 24)).toBeLessThan(22);
    expect(letters(1280, 720, 24)).toBe(24);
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
