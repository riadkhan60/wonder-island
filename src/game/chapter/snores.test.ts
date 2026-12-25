import { describe, expect, it } from "vitest";
import { PLANE } from "@/game/logic/plane";
import { GUEST_WORLDS } from "./cast";
import { ISLETS, LANDMARKS, SEA_SKY } from "./sea";
import { BREATH, NEAR, SNORING, breaths, near, risen, snoreAt, snoresOf } from "./snores";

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

describe("how a sleeping cloud breathes", () => {
  const CLOUDS = [...GUEST_WORLDS, "airfield"] as const;

  it("lies lowest as a breath begins, and highest half way through it", () => {
    for (const world of CLOUDS) {
      for (let now = 100; now < 112; now += 0.05) {
        const drawn = breaths(world, now) % 1;
        const high = risen(world, now);
        expect(Math.abs(high), world).toBeLessThanOrEqual(1);
        // It rises in the first half of it, and sinks in the second.
        const rises = risen(world, now + 0.01) > high;
        if (Math.abs(drawn - 0.5) > 0.02 && drawn > 0.02 && drawn < 0.98) expect(rises, `${world} ${drawn}`).toBe(drawn < 0.5);
        if (Math.abs(drawn - 0.5) < 0.02) expect(high, world).toBeGreaterThan(0.98);
        if (drawn < 0.02) expect(high, world).toBeLessThan(-0.98);
      }
    }
  });

  it("takes some four seconds over it, as whoever sleeps soundly does, and the great cloud longer", () => {
    for (const world of CLOUDS) {
      const breath = 1 / (breaths(world, 101) - breaths(world, 100));
      expect(breath, world).toBeCloseTo(world === "airfield" ? BREATH.time * BREATH.great : BREATH.time, 6);
    }
    expect(BREATH.time).toBeGreaterThan(4);
    expect(BREATH.time * BREATH.great).toBeLessThan(6.5);
  });

  it("never in step with the next one", () => {
    GUEST_WORLDS.forEach((world, i) => {
      if (i === 0) return;
      const apart = Math.abs(breaths(world, 100) - breaths(GUEST_WORLDS[i - 1], 100)) % 1;
      expect(Math.min(apart, 1 - apart), world).toBeGreaterThan(0.2);
    });
  });
});
