import { describe, expect, it } from "vitest";
import { createOrbitGesture } from "./orbitGesture";

describe("orbit gesture", () => {
  it("turns one finger sliding across the screen into a drag", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    expect(gesture.move(1, 130, 90)).toEqual({ dragX: 30, dragY: -10, zoom: 0 });
  });

  it("measures each drag from the last position, not from where the finger went down", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.move(1, 130, 90);
    expect(gesture.move(1, 135, 95)).toEqual({ dragX: 5, dragY: 5, zoom: 0 });
  });

  it("ignores movement from a pointer that never went down", () => {
    const gesture = createOrbitGesture();
    expect(gesture.move(7, 50, 50)).toEqual({ dragX: 0, dragY: 0, zoom: 0 });
  });

  it("stops dragging once the finger lifts", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.up(1);
    expect(gesture.move(1, 200, 200)).toEqual({ dragX: 0, dragY: 0, zoom: 0 });
    expect(gesture.active).toBe(false);
  });

  it("zooms in when two fingers spread apart", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.down(2, 200, 100);
    const result = gesture.move(2, 260, 100);
    expect(result.zoom).toBeLessThan(0);
    expect(result.dragX).toBe(0);
    expect(result.dragY).toBe(0);
  });

  it("zooms out when two fingers pinch together", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.down(2, 300, 100);
    expect(gesture.move(2, 240, 100).zoom).toBeGreaterThan(0);
  });

  it("zooms by the same amount whichever finger moves", () => {
    const first = createOrbitGesture();
    first.down(1, 100, 100);
    first.down(2, 200, 100);
    const second = createOrbitGesture();
    second.down(1, 100, 100);
    second.down(2, 200, 100);
    expect(first.move(1, 60, 100).zoom).toBeCloseTo(second.move(2, 240, 100).zoom, 6);
  });

  it("carries on orbiting with the remaining finger, without a jump, after a pinch", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.down(2, 300, 300);
    gesture.move(2, 320, 320);
    gesture.up(1);
    expect(gesture.move(2, 325, 318)).toEqual({ dragX: 5, dragY: -2, zoom: 0 });
  });

  it("forgets every finger when cancelled", () => {
    const gesture = createOrbitGesture();
    gesture.down(1, 100, 100);
    gesture.down(2, 200, 200);
    gesture.cancel();
    expect(gesture.active).toBe(false);
    expect(gesture.move(1, 150, 150)).toEqual({ dragX: 0, dragY: 0, zoom: 0 });
  });
});
