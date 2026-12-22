import { describe, expect, it } from "vitest";
import { CAMERA, viewAngle } from "./player";

describe("how much the camera takes in, on screens of every shape", () => {
  it("is the usual view, top to bottom, on a screen as wide as it is tall or wider", () => {
    for (const aspect of [1, 4 / 3, 16 / 9, 844 / 390, 3]) expect(viewAngle(aspect)).toBe(CAMERA.fov);
  });

  it("opens out steadily on a taller screen, to the upright view on one twice as tall as it is wide or taller", () => {
    expect(viewAngle(0.75)).toBeCloseTo((CAMERA.fov + CAMERA.portraitFov) / 2, 9);
    expect(viewAngle(0.5)).toBeCloseTo(CAMERA.portraitFov, 9);
    expect(viewAngle(390 / 844)).toBe(CAMERA.portraitFov);
    expect(viewAngle(0.9)).toBeGreaterThan(CAMERA.fov);
    expect(viewAngle(0.9)).toBeLessThan(viewAngle(0.75));
  });
});
