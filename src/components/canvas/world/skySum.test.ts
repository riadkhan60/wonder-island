/** The sky's colour is one sum for whoever needs it: the dome that is painted with it, and the water that mirrors it. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { given, worksOut } from "@/test/glsl";
import { skyFragment } from "./Sky";
import { SKY_SUM } from "./skySum";

describe("the sum of the sky's colour", () => {
  it("leaves the dome of the sky painted by the very words it always was", () => {
    // Whoever changes the look of the sky on purpose takes the fingerprint of the new text.
    expect(createHash("sha256").update(skyFragment).digest("hex")).toBe("744dbb45c7d6d6e9b232fe5d4f30ffe0ddc45d875453d19dd72844bcbcdeddc0");
    expect(skyFragment).toContain(SKY_SUM);
  });

  it("goes from the horizon over the middle to the top of the sky", () => {
    const low = worksOut(given(SKY_SUM, "color"), "height", "uHorizon", "uMiddle");
    const high = worksOut(/\n\s+color = ([^;]+);/.exec(SKY_SUM)![1], "height", "color", "uTop");
    const at = (height: number) => high(height, low(height, 1, 2), 3);
    expect(at(-0.1)).toBe(1);
    expect(at(0.12)).toBeGreaterThan(1);
    expect(at(0.12)).toBeLessThan(2);
    expect(at(0.9)).toBe(3);
  });
});
