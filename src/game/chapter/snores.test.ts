import { describe, expect, it } from "vitest";
import { PLANE } from "@/game/logic/plane";
import { GUEST_WORLDS } from "./cast";
import { ISLETS, LANDMARKS, SEA_SKY } from "./sea";
import { NEAR, SNORING, near, snoreAt, snoresOf } from "./snores";

describe("the snores of a sleeping cloud", () => {
  it("are five on the first islands, four on the next and three on the last: the more help he has, the sooner a cloud wakes", () => {
    expect(GUEST_WORLDS.map(snoresOf)).toEqual([5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3]);
  });

  it("float in one of three arrangements, never the same on two islands one after the other", () => {
    expect(new Set(GUEST_WORLDS.map((world) => SNORING[world]))).toEqual(new Set(["ring", "garland", "stairs"]));
    GUEST_WORLDS.forEach((world, i) => i > 0 && expect(SNORING[world], world).not.toBe(SNORING[GUEST_WORLDS[i - 1]]));
  });

  it("float beside the cloud, where she can fly right through each of them", () => {
    for (const islet of ISLETS) {
      for (let i = 0; i < snoresOf(islet.world); i++) {
        for (let time = 0; time < 12; time += 0.7) {
          const at = snoreAt(islet.world, i, time);
          const name = `${islet.world} ${i} at ${time.toFixed(1)}`;
          const mark = LANDMARKS[islet.world];
          expect(Math.hypot(at.x - islet.x, at.z - islet.z), name).toBeGreaterThan(22);
          expect(Math.hypot(at.x - islet.x, at.z - islet.z), name).toBeLessThan(SNORING[islet.world] === "garland" ? 52 : 28);
          expect(Math.hypot(at.x - islet.x - mark.x, at.z - islet.z - mark.z), name).toBeGreaterThan(mark.radius + PLANE.berth + 2);
          // As low as she can be there she is under it, and as high as she can be over it.
          expect(at.y, name).toBeGreaterThan(SEA_SKY.top(at.x, at.z) + PLANE.air + 0.9);
          expect(at.y, name).toBeLessThan(SEA_SKY.ceiling - 12);
        }
      }
    }
  });

  it("are far enough from each other that each pops by itself", () => {
    for (const world of GUEST_WORLDS) {
      const all = Array.from({ length: snoresOf(world) }, (_, i) => snoreAt(world, i, 3));
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), world).toBeGreaterThan(2 * NEAR.reach + 2)));
    }
  });

  it("bob up and down, slowly and without a jump", () => {
    for (const world of ["forest", "snow", "beach"] as const) {
      let low = Infinity;
      let high = -Infinity;
      for (let time = 0; time < 10; time += 0.1) {
        const [a, b] = [snoreAt(world, 1, time), snoreAt(world, 1, time + 0.1)];
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.12);
        low = Math.min(low, a.y);
        high = Math.max(high, a.y);
      }
      expect(high - low).toBeGreaterThan(0.8);
    }
  });

  it("are met by flying near them; a little too high or too low is near enough", () => {
    const plane = { x: 10, y: 5, z: 20 };
    expect(near(plane, { x: 10, y: 5.9, z: 20 })).toBeCloseTo(0, 5);
    expect(near(plane, { x: 13, y: 5.9, z: 24 })).toBeCloseTo(5, 5);
    expect(near(plane, { x: 16, y: 5.9, z: 20 })).toBeGreaterThan(NEAR.reach);
    expect(near(plane, { x: 10, y: 5.9 + 6, z: 20 })).toBeLessThan(NEAR.reach);
    expect(near(plane, { x: 10, y: 5.9 + 9, z: 20 })).toBeGreaterThan(NEAR.reach);
  });
});
