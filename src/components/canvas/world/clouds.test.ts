import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { buildPuffs, CLOUD_RING, inTheWay } from "./clouds";

describe("the clouds that drift round an island", () => {
  it("are each four or five balls in a row, the biggest in the middle, and always the same for the same island", () => {
    for (const world of ALL_WORLDS) {
      const puffs = buildPuffs(11, world.config.seed);
      expect(puffs.length).toBeGreaterThanOrEqual(44);
      expect(puffs.length).toBeLessThanOrEqual(55);
      expect(buildPuffs(11, world.config.seed)).toEqual(puffs);
    }
    expect(buildPuffs(0, 7)).toEqual([]);
  });

  it("stand in a ring of the usual size where an island does not ask for another", () => {
    expect(buildPuffs(8, 5)).toEqual(buildPuffs(8, 5, CLOUD_RING));
    const middles = buildPuffs(40, 5);
    for (const puff of middles) {
      const far = Math.hypot(puff.x, puff.z);
      expect(far).toBeGreaterThan(CLOUD_RING.near - CLOUD_RING.big * 1.5);
      expect(far).toBeLessThan(CLOUD_RING.far + CLOUD_RING.big * 1.5);
      expect(puff.y).toBeGreaterThan(CLOUD_RING.low - 1);
      expect(puff.y).toBeLessThan(CLOUD_RING.high + CLOUD_RING.big * 0.25 + 1);
    }
  });

  it("stand further off, higher or lower, and grow, where the island asks for it", () => {
    const ring = { near: 300, far: 320, low: 10, high: 12, small: 20, big: 22 };
    for (const puff of buildPuffs(9, 5, ring)) {
      expect(Math.hypot(puff.x, puff.z)).toBeGreaterThan(300 - 33);
      expect(Math.hypot(puff.x, puff.z)).toBeLessThan(320 + 33);
      expect(puff.y).toBeGreaterThan(9);
      expect(puff.y).toBeLessThan(19);
      expect(puff.sx).toBeGreaterThan(20 * 0.6 * 1.25 * 0.64);
      expect(puff.sx).toBeLessThan(22 * 1.25 + 0.01);
    }
  });
});

describe("the clouds in a view from above", () => {
  it("are out of the way when the camera is up among them or over them and looks well down, and there whenever it looks across", () => {
    expect(inTheWay(48, 0.95)).toBe(true);
    expect(inTheWay(30, 0.7)).toBe(true);
    expect(inTheWay(48, 0.2)).toBe(false);
    expect(inTheWay(48, -0.4)).toBe(false);
    expect(inTheWay(12, 0.95)).toBe(false);
  });

  it("are never between such a camera and the ground when they stay: every ball of every cloud is above a camera that keeps them", () => {
    for (let seed = 1; seed < 40; seed++) for (const puff of buildPuffs(12, seed)) expect(puff.y - puff.sy).toBeGreaterThan(CLOUD_RING.low - CLOUD_RING.big);
  });
});
