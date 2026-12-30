import { describe, expect, it } from "vitest";
import { endLine, GAME_ENDS, ROUND_ENDS } from "./roundEnds";

describe("the words at the end of a round", () => {
  it("take turns, so that the same ones do not come back for a good while", () => {
    const heard = Array.from({ length: 14 }, (_, before) => endLine(false, before));
    expect(new Set(heard.slice(0, 7)).size).toBe(7);
    expect(heard.slice(7)).toEqual(heard.slice(0, 7));
    expect(new Set([0, 1, 2].map((before) => endLine(true, before))).size).toBe(GAME_ENDS.length);
  });

  it("never sound as if Wonder Island itself were over", () => {
    for (const line of [...ROUND_ENDS, ...GAME_ENDS]) {
      expect(line).not.toMatch(/game|the end/i);
      expect(line.length).toBeLessThanOrEqual(52);
    }
  });
});
