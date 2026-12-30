/** The stick comes to the thumb: where it may land, what it says then, and whose stick it is. */
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { STICK_DEAD_ZONE } from "./joystick";
import { createThumbStick, onThumbLand, STICK_TRAVEL } from "./thumbStick";

const SCREEN = { width: 844, height: 390, rim: 62 };
const TRAVEL = SCREEN.rim * STICK_TRAVEL;

function held(x = 200, y = 250) {
  const stick = createThumbStick();
  stick.down(1, x, y, SCREEN, true);
  return stick;
}

describe("the stick under the thumb", () => {
  it("may be anywhere in the left 45 % and the lower 65 % of the screen", () => {
    expect(onThumbLand(10, 380, 844, 390)).toBe(true);
    expect(onThumbLand(844 * 0.44, 390 * 0.36, 844, 390)).toBe(true);
    expect(onThumbLand(844 * 0.46, 300, 844, 390)).toBe(false);
    expect(onThumbLand(100, 390 * 0.34, 844, 390)).toBe(false);
  });

  it("has its middle where the thumb lands, and is at rest there", () => {
    expect(held().move(1, 200, 250)).toEqual({ x: 0, y: 0, knobX: 0, knobY: 0, middleX: 200, middleY: 250 });
  });

  it("is pushed from there: up the screen is forwards", () => {
    const place = held().move(1, 200, 250 - TRAVEL);
    expect(place?.y).toBeCloseTo(1);
    expect(place?.x).toBeCloseTo(0);
    expect(place?.middleY).toBe(250);
  });

  it("makes him run from three quarters of the way out, and not before", () => {
    const push = (part: number) => Math.hypot(held().move(1, 200, 250 - TRAVEL * part)?.y ?? 0);
    expect(push(0.76)).toBeGreaterThanOrEqual(PLAYER.runThreshold);
    expect(push(0.73)).toBeLessThan(PLAYER.runThreshold);
    expect(push(STICK_DEAD_ZONE)).toBeCloseTo(0);
  });

  it("follows a thumb that goes past the rim, so that turning back is a short way", () => {
    const stick = held();
    const out = stick.move(1, 320, 250);
    expect(out?.x).toBeCloseTo(1);
    expect(out?.middleX).toBeCloseTo(320 - SCREEN.rim);
    const back = stick.move(1, 320 - SCREEN.rim - TRAVEL, 250);
    expect(back?.x).toBeCloseTo(-1);
  });

  it("lets him run towards an edge the thumb has landed next to, and keeps all of the ring on the screen", () => {
    const stick = held(24, 372);
    expect(stick.move(1, 24, 372)).toMatchObject({ x: 0, y: 0, middleX: SCREEN.rim, middleY: SCREEN.height - SCREEN.rim });
    expect(stick.move(1, 6, 372)?.x).toBeCloseTo(-1);
    expect(stick.move(1, 24, 388)?.y).toBeCloseTo(-1);
    // Only towards the edge: the other way it is a push as anywhere else.
    expect(stick.move(1, 24 + TRAVEL / 2, 372)?.knobX).toBeCloseTo(TRAVEL / 2);
  });

  it("stays with the finger that took it until that one is lifted", () => {
    const stick = held();
    expect(stick.down(2, 100, 300, SCREEN, false)).toBe(false);
    expect(stick.move(2, 100, 200)).toBeNull();
    expect(stick.up(2)).toBe(false);
    expect(stick.finger).toBe(1);
    expect(stick.move(1, 200 + TRAVEL, 250)?.x).toBeCloseTo(1);
    expect(stick.up(1)).toBe(true);
    expect(stick.finger).toBeNull();
    expect(stick.down(2, 100, 300, SCREEN, false)).toBe(true);
  });

  it("goes to a finger that is known to be the only one, for then the other's lift was never told", () => {
    const stick = held();
    expect(stick.down(7, 100, 300, SCREEN, true)).toBe(true);
    expect(stick.finger).toBe(7);
    expect(stick.move(1, 0, 0)).toBeNull();
  });
});
