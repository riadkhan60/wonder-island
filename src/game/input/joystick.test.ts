import { describe, expect, it } from "vitest";
import { STICK_DEAD_ZONE, stickFromOffset } from "./joystick";

const RADIUS = 60;

describe("stickFromOffset", () => {
  it("rests at zero when the thumb is on the centre", () => {
    expect(stickFromOffset(0, 0, RADIUS)).toEqual({ x: 0, y: 0, knobX: 0, knobY: 0 });
  });

  it("ignores tiny wobbles inside the dead zone, but still lets the knob follow the thumb", () => {
    const wobble = RADIUS * STICK_DEAD_ZONE * 0.9;
    const stick = stickFromOffset(wobble, 0, RADIUS);
    expect(stick.x).toBe(0);
    expect(stick.y).toBe(0);
    expect(stick.knobX).toBeCloseTo(wobble);
  });

  it("pushes fully right when the thumb is at the right edge", () => {
    const stick = stickFromOffset(RADIUS, 0, RADIUS);
    expect(stick.x).toBeCloseTo(1);
    expect(stick.y).toBeCloseTo(0);
  });

  it("treats dragging up the screen as forward", () => {
    const stick = stickFromOffset(0, -RADIUS, RADIUS);
    expect(stick.x).toBeCloseTo(0);
    expect(stick.y).toBeCloseTo(1);
  });

  it("treats dragging down the screen as backward", () => {
    expect(stickFromOffset(0, RADIUS, RADIUS).y).toBeCloseTo(-1);
  });

  it("never pushes harder than 1, however far the thumb strays", () => {
    const stick = stickFromOffset(RADIUS * 3, -RADIUS * 4, RADIUS);
    expect(Math.hypot(stick.x, stick.y)).toBeCloseTo(1);
    expect(stick.x).toBeCloseTo(0.6);
    expect(stick.y).toBeCloseTo(0.8);
  });

  it("keeps the knob inside the base when the thumb strays outside", () => {
    const stick = stickFromOffset(RADIUS * 3, -RADIUS * 4, RADIUS);
    expect(Math.hypot(stick.knobX, stick.knobY)).toBeCloseTo(RADIUS);
    expect(stick.knobX).toBeCloseTo(RADIUS * 0.6);
    expect(stick.knobY).toBeCloseTo(-RADIUS * 0.8);
  });

  it("starts gently just outside the dead zone, without a sudden jump", () => {
    const justOutside = RADIUS * (STICK_DEAD_ZONE + 0.01);
    const stick = stickFromOffset(justOutside, 0, RADIUS);
    expect(stick.x).toBeGreaterThan(0);
    expect(stick.x).toBeLessThan(0.05);
  });

  it("grows steadily from the dead zone to the edge", () => {
    const half = stickFromOffset(RADIUS * (STICK_DEAD_ZONE + (1 - STICK_DEAD_ZONE) / 2), 0, RADIUS);
    expect(half.x).toBeCloseTo(0.5);
  });

  it("is safe with a base that has no size yet", () => {
    expect(stickFromOffset(10, 10, 0)).toEqual({ x: 0, y: 0, knobX: 0, knobY: 0 });
  });
});
