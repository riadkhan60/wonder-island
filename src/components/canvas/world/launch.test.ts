import { describe, expect, it } from "vitest";
import { LAUNCH, launchLift, launchTremble, rocketShown, starGlow } from "./launch";

/** When the rocket arrives where its star will shine. */
const ARRIVAL = LAUNCH.rumble + LAUNCH.climb;

describe("how a toy rocket leaves its pad", () => {
  it("stays on its pad while it trembles, then climbs to where its star will be and no further", () => {
    expect(launchLift(0)).toBe(0);
    expect(launchLift(LAUNCH.rumble / 2)).toBe(0);
    expect(launchLift(LAUNCH.rumble)).toBe(0);
    expect(launchLift(ARRIVAL)).toBeCloseTo(LAUNCH.height, 9);
    expect(launchLift(ARRIVAL + 5)).toBe(LAUNCH.height);
    expect(launchLift(Infinity)).toBe(LAUNCH.height);
  });

  it("only ever goes up, slowly at first and then faster and faster", () => {
    let last = 0;
    let lastStep = 0;
    for (let k = 1; k <= 40; k++) {
      const lift = launchLift(LAUNCH.rumble + (k / 40) * LAUNCH.climb);
      expect(lift, `step ${k}`).toBeGreaterThan(last);
      expect(lift - last, `step ${k}`).toBeGreaterThan(lastStep);
      lastStep = lift - last;
      last = lift;
    }
    // Half way through the climb it is still well under half way up.
    expect(launchLift(LAUNCH.rumble + LAUNCH.climb / 2)).toBeLessThan(LAUNCH.height * 0.3);
  });

  it("takes long enough to watch and is over before a child looks away", () => {
    expect(LAUNCH.rumble).toBeGreaterThanOrEqual(0.25);
    expect(LAUNCH.rumble).toBeLessThanOrEqual(0.6);
    expect(LAUNCH.climb).toBeGreaterThanOrEqual(1.5);
    expect(ARRIVAL).toBeLessThanOrEqual(3.5);
  });

  it("climbs high above everything on the moon, and not out of sight", () => {
    expect(LAUNCH.height).toBeGreaterThanOrEqual(12);
    expect(LAUNCH.height).toBeLessThanOrEqual(24);
  });

  it("trembles a little from side to side before it lifts off, and flies straight after", () => {
    let widest = 0;
    let turns = 0;
    let before = 0;
    for (let k = 1; k < 200; k++) {
      const tremble = launchTremble((k / 200) * LAUNCH.rumble);
      widest = Math.max(widest, Math.abs(tremble));
      if (tremble * before < 0) turns++;
      if (tremble !== 0) before = tremble;
    }
    expect(widest).toBeGreaterThan(0.008);
    expect(widest).toBeLessThan(0.03);
    // To and fro several times: a tremble, not a lean.
    expect(turns).toBeGreaterThanOrEqual(4);
    expect(launchTremble(0)).toBe(0);
    for (const age of [LAUNCH.rumble, LAUNCH.rumble + 0.3, ARRIVAL, ARRIVAL + 1, Infinity]) expect(launchTremble(age)).toBe(0);
  });

  it("is there to be seen until it arrives, and never again after", () => {
    expect(rocketShown(0)).toBe(true);
    expect(rocketShown(LAUNCH.rumble)).toBe(true);
    expect(rocketShown(ARRIVAL - 0.01)).toBe(true);
    expect(rocketShown(ARRIVAL)).toBe(false);
    expect(rocketShown(ARRIVAL + 10)).toBe(false);
    // A rocket launched on an earlier visit.
    expect(rocketShown(Infinity)).toBe(false);
  });
});

describe("the star a launched rocket becomes", () => {
  it("is dark until the rocket arrives, then lights up and stays lit", () => {
    expect(starGlow(0)).toBe(0);
    expect(starGlow(LAUNCH.rumble + LAUNCH.climb / 2)).toBe(0);
    expect(starGlow(ARRIVAL)).toBe(0);
    let last = 0;
    for (let k = 1; k <= 10; k++) {
      const glow = starGlow(ARRIVAL + (k / 10) * LAUNCH.kindle);
      expect(glow, `step ${k}`).toBeGreaterThan(last);
      expect(glow).toBeLessThanOrEqual(1);
      last = glow;
    }
    expect(starGlow(ARRIVAL + LAUNCH.kindle)).toBe(1);
    expect(starGlow(ARRIVAL + 60)).toBe(1);
  });

  it("is already shining when Milo comes back another day", () => {
    expect(starGlow(Infinity)).toBe(1);
  });

  it("lights up quickly, so the rocket seems to turn into it", () => {
    expect(LAUNCH.kindle).toBeGreaterThan(0);
    expect(LAUNCH.kindle).toBeLessThanOrEqual(0.8);
  });
});
