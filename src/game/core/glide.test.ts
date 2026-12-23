import { describe, expect, it } from "vitest";
import { glideAt, glideTime } from "./glide";

describe("gliding from here to there", () => {
  it("gets going softly, goes on evenly, and comes softly to rest just there", () => {
    const time = glideTime(10, 2, 1);
    expect(time).toBe(6);
    expect(glideAt(0, 10, 2, 1)).toBe(0);
    expect(glideAt(time, 10, 2, 1)).toBe(10);
    expect(glideAt(time / 2, 10, 2, 1)).toBeCloseTo(5, 6);
    let before = 0;
    let quick = 0;
    for (let t = 0.01; t <= time; t += 0.01) {
      const at = glideAt(t, 10, 2, 1);
      expect(at).toBeGreaterThanOrEqual(before);
      quick = Math.max(quick, (at - before) / 0.01);
      before = at;
    }
    expect(quick).toBeCloseTo(2, 2);
    expect(glideAt(0.1, 10, 2, 1)).toBeCloseTo(0.01, 6);
  });

  it("stays where it is before it begins and after it is there, and takes no time to go nowhere", () => {
    expect(glideAt(-3, 10, 2, 1)).toBe(0);
    expect(glideAt(99, 10, 2, 1)).toBe(10);
    expect(glideTime(0, 2, 1)).toBe(0);
    expect(glideAt(1, 0, 2, 1)).toBe(0);
  });

  it("goes a way that is too short for its full speed in the same soft manner", () => {
    const time = glideTime(0.5, 2, 1);
    expect(time).toBeCloseTo(1, 6);
    expect(glideAt(time / 2, 0.5, 2, 1)).toBeCloseTo(0.25, 6);
    expect(glideAt(time, 0.5, 2, 1)).toBe(0.5);
  });
});
