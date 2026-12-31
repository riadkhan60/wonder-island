import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { CROWD_TOLERANCE, DETAIL_TOLERANCE, detailFor, sightOfCrowd, sightScale } from "./detail";

/** A model as made and two simpler shapes of it, moving up to a centimetre and three centimetres from it on the whole. */
const ERRORS = [0, 0.01, 0.03] as const;
/** A screen on which a metre one metre off covers 500 pixels, where a shape may move by a pixel before it shows. */
const SIGHT = { scale: 500, tolerance: 1 };
// So the first simpler shape is fine from 10 m off, where twice its error covers a pixel, and the second from 30 m.

describe("which shape to draw a model with, by how far off it is", () => {
  it("draws a model as it is made close up, and its simplest shape far off", () => {
    expect(detailFor(ERRORS, 0, SIGHT, 0)).toBe(0);
    expect(detailFor(ERRORS, 1, SIGHT, 0)).toBe(0);
    expect(detailFor(ERRORS, 1000, SIGHT, 2)).toBe(2);
  });

  it("goes simpler once twice the shape's error covers less on screen than the tolerance, with a tenth further to go first", () => {
    expect(detailFor(ERRORS, 10.9, SIGHT, 0)).toBe(0);
    expect(detailFor(ERRORS, 11.1, SIGHT, 0)).toBe(1);
    expect(detailFor(ERRORS, 32.9, SIGHT, 1)).toBe(1);
    expect(detailFor(ERRORS, 33.1, SIGHT, 1)).toBe(2);
  });

  it("comes back to more detail as soon as a shape would show, with no leeway", () => {
    expect(detailFor(ERRORS, 30.1, SIGHT, 2)).toBe(2);
    expect(detailFor(ERRORS, 29.9, SIGHT, 2)).toBe(1);
    expect(detailFor(ERRORS, 10.1, SIGHT, 1)).toBe(1);
    expect(detailFor(ERRORS, 9.9, SIGHT, 1)).toBe(0);
  });

  it("never flickers between two shapes, however a model hangs about where they change", () => {
    for (let distance = 10; distance < 11; distance += 0.05) {
      expect(detailFor(ERRORS, distance, SIGHT, 0), `${distance}`).toBe(0);
      expect(detailFor(ERRORS, distance, SIGHT, 1), `${distance}`).toBe(1);
    }
  });

  it("goes straight to the right shape, however far it has to jump", () => {
    expect(detailFor(ERRORS, 100, SIGHT, 0)).toBe(2);
    expect(detailFor(ERRORS, 1, SIGHT, 2)).toBe(0);
  });

  it("keeps detail further out on a bigger screen, and less far out where more is tolerated", () => {
    // Twice the pixels: the first simpler shape is fine only from 20 m off.
    expect(detailFor(ERRORS, 15, { scale: 1000, tolerance: 1 }, 0)).toBe(0);
    expect(detailFor(ERRORS, 22.1, { scale: 1000, tolerance: 1 }, 0)).toBe(1);
    // Twice the tolerance: from 5 m off.
    expect(detailFor(ERRORS, 6, { scale: 500, tolerance: 2 }, 0)).toBe(1);
  });

  it("works out how many pixels a metre covers a metre off from the screen's height and the camera's view angle", () => {
    expect(sightScale(800, 90)).toBeCloseTo(400, 6);
    expect(sightScale(800, 50)).toBeCloseTo(800 / (2 * Math.tan((25 * Math.PI) / 180)), 6);
  });

  it("tolerates more on lower graphics quality, a pixel at most on the highest", () => {
    expect(DETAIL_TOLERANCE.low).toBeGreaterThan(DETAIL_TOLERANCE.medium);
    expect(DETAIL_TOLERANCE.medium).toBeGreaterThan(DETAIL_TOLERANCE.high);
    expect(DETAIL_TOLERANCE.high).toBeLessThanOrEqual(1);
    expect(DETAIL_TOLERANCE.high).toBeGreaterThan(0);
  });

  it("is a little more for a crowd, of which there is so much to draw: the same of what a child sees on every setting", () => {
    // Counted in the page's pixels: on the lowest setting, which draws one dot for each, a little more than for anything else.
    expect(CROWD_TOLERANCE).toBeGreaterThan(DETAIL_TOLERANCE.low / QUALITY_PRESETS.low.maxDpr);
    expect(CROWD_TOLERANCE).toBeLessThanOrEqual(2.5);
    // And so a sharper screen gives a crowd no more to draw.
    for (const { tier, maxDpr } of Object.values(QUALITY_PRESETS)) expect(CROWD_TOLERANCE * maxDpr, tier).toBeGreaterThan(DETAIL_TOLERANCE[tier]);
  });

  it("shows a crowd no finer in a big window than in one 540 pixels high, and just as finely for its size in a smaller one", () => {
    for (const high of [320, 390, 540]) expect(sightOfCrowd(high, 50), `${high} high`).toEqual({ scale: sightScale(high, 50), tolerance: CROWD_TOLERANCE });
    for (const high of [541, 720, 1080, 2160]) expect(sightOfCrowd(high, 50), `${high} high`).toEqual({ scale: sightScale(540, 50), tolerance: CROWD_TOLERANCE });
  });
});
