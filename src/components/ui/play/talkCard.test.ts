import { describe, expect, it } from "vitest";
import { coveredByTalk } from "./talkCard";

describe("how much of the screen a friend's words cover", () => {
  it("is what lies under the card's upper edge on a screen wider than it is tall: the friend's picture at its corner is out of the way there", () => {
    expect(coveredByTalk({ wide: 844, high: 390 }, 250, -42)).toBeCloseTo(140 / 390);
    expect(coveredByTalk({ wide: 1280, high: 720 }, 490, -50)).toBeCloseTo(230 / 720);
  });

  it("starts at the friend's picture on an upright screen, where the two who talk stand right over it", () => {
    expect(coveredByTalk({ wide: 390, high: 664 }, 440, -50)).toBeCloseTo((664 - 390) / 664);
  });

  it("is a share of the screen, whatever is measured", () => {
    expect(coveredByTalk({ wide: 390, high: 0 }, 0, 0)).toBe(0);
    expect(coveredByTalk({ wide: 390, high: 600 }, -20, -50)).toBe(1);
    expect(coveredByTalk({ wide: 390, high: 600 }, 700, -50)).toBe(0);
  });
});
