import { describe, expect, it } from "vitest";
import { evenly, popped } from "./coming";

describe("what comes and goes", () => {
  it("is there after the same time at any number of pictures a second, and goes as it came", () => {
    for (const fps of [24, 60, 144]) {
      let [value, frames] = [0, 0];
      while (value < 1 && frames < 1000) {
        value = evenly(value, true, 0.5, 1 / fps);
        frames++;
      }
      expect(value).toBe(1);
      expect(Math.abs(frames / fps - 0.5)).toBeLessThanOrEqual(1 / fps + 1e-9);
      expect(evenly(1, false, 0.5, 0.25)).toBeCloseTo(0.5, 9);
      expect(evenly(0.1, false, 0.5, 1)).toBe(0);
    }
  });

  it("springs a little past its size before it is there, but not for whoever wants less motion", () => {
    const sizes = (calm: boolean) => Array.from({ length: 101 }, (_, i) => popped(i / 100, calm));
    for (const calm of [true, false]) {
      const all = sizes(calm);
      expect(all[0]).toBe(0);
      expect(all[100]).toBe(1);
      expect([popped(-1, calm), popped(2, calm)]).toEqual([0, 1]);
      all.forEach((size, i) => i > 0 && expect(Math.abs(size - all[i - 1])).toBeLessThan(0.03));
    }
    expect(Math.max(...sizes(true))).toBe(1);
    expect(Math.max(...sizes(false))).toBeGreaterThan(1.04);
    expect(Math.max(...sizes(false))).toBeLessThan(1.12);
  });
});
