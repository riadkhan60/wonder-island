import { describe, expect, it } from "vitest";
import {
  angleDelta,
  clamp,
  dampAngle,
  distanceToSegment2D,
  expDamp,
  inverseLerp,
  lerp,
  smoothstep,
  wrapAngle,
} from "./math";

const DEG = Math.PI / 180;

describe("clamp / lerp / inverseLerp", () => {
  it("clamps below, inside and above the range", () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(0.25, 0, 1)).toBe(0.25);
    expect(clamp(7, 0, 1)).toBe(1);
  });

  it("interpolates linearly", () => {
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });

  it("inverseLerp recovers the interpolation factor", () => {
    expect(inverseLerp(10, 20, 12.5)).toBe(0.25);
  });

  it("inverseLerp of a zero-width range is 0 instead of NaN", () => {
    expect(inverseLerp(5, 5, 5)).toBe(0);
  });
});

describe("smoothstep", () => {
  it("matches the hermite curve 3t^2 - 2t^3", () => {
    expect(smoothstep(0, 1, 0.25)).toBeCloseTo(0.15625, 10);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 10);
  });

  it("clamps outside the edges", () => {
    expect(smoothstep(2, 4, 1)).toBe(0);
    expect(smoothstep(2, 4, 9)).toBe(1);
  });

  it("supports descending edges (1 near edge1, 0 near edge0)", () => {
    expect(smoothstep(1, 0, 0.25)).toBeCloseTo(0.84375, 10);
    expect(smoothstep(1, 0, 2)).toBe(0);
    expect(smoothstep(1, 0, -1)).toBe(1);
  });
});

describe("expDamp", () => {
  it("is frame-rate independent: one big step equals two half steps", () => {
    const oneStep = expDamp(0, 10, 4, 0.1);
    const twoSteps = expDamp(expDamp(0, 10, 4, 0.05), 10, 4, 0.05);
    expect(twoSteps).toBeCloseTo(oneStep, 9);
  });

  it("moves toward the target without overshooting, even with a huge dt", () => {
    expect(expDamp(0, 10, 4, 0.1)).toBeGreaterThan(0);
    expect(expDamp(0, 10, 4, 0.1)).toBeLessThan(10);
    expect(expDamp(0, 10, 4, 1000)).toBeCloseTo(10, 6);
  });
});

describe("angles", () => {
  it("wraps angles into (-PI, PI]", () => {
    expect(wrapAngle(190 * DEG)).toBeCloseTo(-170 * DEG, 10);
    expect(wrapAngle(-190 * DEG)).toBeCloseTo(170 * DEG, 10);
    expect(wrapAngle(45 * DEG)).toBeCloseTo(45 * DEG, 10);
  });

  it("angleDelta takes the short way across the +-180 seam", () => {
    expect(angleDelta(170 * DEG, -170 * DEG)).toBeCloseTo(20 * DEG, 10);
    expect(angleDelta(-170 * DEG, 170 * DEG)).toBeCloseTo(-20 * DEG, 10);
  });

  it("dampAngle turns the short way, not the long way round", () => {
    const next = dampAngle(170 * DEG, -170 * DEG, 5, 0.1);
    // Short way increases past 170deg toward 190deg (== -170deg).
    const travelled = angleDelta(170 * DEG, next);
    expect(travelled).toBeGreaterThan(0);
    expect(travelled).toBeLessThan(20 * DEG);
  });
});

describe("distanceToSegment2D", () => {
  it("returns the perpendicular distance beside the segment", () => {
    expect(distanceToSegment2D(5, 3, 0, 0, 10, 0)).toBeCloseTo(3, 10);
  });

  it("returns the distance to the nearest endpoint beyond the ends", () => {
    expect(distanceToSegment2D(13, 4, 0, 0, 10, 0)).toBeCloseTo(5, 10);
    expect(distanceToSegment2D(-3, -4, 0, 0, 10, 0)).toBeCloseTo(5, 10);
  });

  it("handles a zero-length segment as a point", () => {
    expect(distanceToSegment2D(3, 4, 0, 0, 0, 0)).toBeCloseTo(5, 10);
  });
});
