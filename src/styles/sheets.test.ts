/** The cards that interrupt the game, in the lowest windows and with the biggest letters. */
import { describe, expect, it } from "vitest";
import { rulesAt, styleRules } from "@/test/styles";

const SHEETS = styleRules("sheets.css");

/** Letters half as big again are in their window as the usual ones are in a window of two thirds of its size. */
const buttonsAt = (wide: number, high: number, letters = 16) => rulesAt(SHEETS, (wide * 16) / letters, (high * 16) / letters)[".sheet__actions--grid"];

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
