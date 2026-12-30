import { describe, expect, it } from "vitest";
import { styleRules } from "@/test/styles";

const HARBOUR = styleRules("harbour.css");
const says = (selector: string) => Object.assign({}, ...HARBOUR.filter((rule) => rule.selector === selector && rule.screens.length === 0).map((rule) => rule.says)) as Record<string, string>;

describe("the buttons of the games on the quay", () => {
  it("measure what is on them by the whole button, and not by the picture itself", () => {
    // Every button keeps what is on it in the middle, which leaves a grid no wider than its picture: a share of that is a tiny picture.
    const buttons = styleRules("controls.css").find((rule) => rule.selector === ".btn")!.says;
    expect(buttons["justify-content"]).toBe("center");
    const pick = says(".btn.quay__pick");
    expect(pick.display).toBe("grid");
    expect(pick["place-content"]).toBe("stretch");
  });

  it("show an arrow as big as a coin's number, or bigger", () => {
    for (const side of ["inline-size", "block-size"]) {
      expect(parseFloat(says(".btn.quay__pick .icon")[side]), side).toBeGreaterThan(50);
      expect(parseFloat(says(".quay__art")[side]), side).toBeGreaterThan(80);
    }
  });
});
