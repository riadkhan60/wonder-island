/** The sea from high up: no line where its floor ends, no stripes out to the horizon, and every shore as it was. */
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { DEEPEST, FLOOR_FADE, GLINTS, glintsAt, seaDepth } from "./seaSums";

describe("the sea", () => {
  it.each(WORLD_IDS)("is as deep as it gets all along the end of its floor, so that nothing shows where that is: %s", (id) => {
    const world = getWorld(id);
    const { size, segments, heights } = world.heightGrid();
    const n = segments + 1;
    for (let i = 0; i < n * n; i++) {
      const [x, z] = [-size / 2 + ((i % n) * size) / segments, -size / 2 + (Math.floor(i / n) * size) / segments];
      if (Math.max(Math.abs(x), Math.abs(z)) < size / 2 - 0.01) continue;
      expect(seaDepth(x, z, world.config.seaLevel - heights[i], size / 2)).toBeGreaterThanOrEqual(DEEPEST);
    }
  });

  it.each(WORLD_IDS)("gets there no faster than a shore falls away: %s", (id) => {
    const world = getWorld(id);
    const half = world.config.size / 2;
    for (let way = 0; way < 24; way++) {
      const [c, s] = [Math.cos((way / 24) * Math.PI * 2), Math.sin((way / 24) * Math.PI * 2)];
      const reach = half / Math.max(Math.abs(c), Math.abs(s));
      for (let r = reach - 30; r < reach; r += 1) {
        const real = (at: number) => world.config.seaLevel - world.groundHeight(c * at, s * at);
        const more = (at: number) => seaDepth(c * at, s * at, real(at), half) - real(at);
        expect(Math.abs(more(r + 1) - more(r))).toBeLessThan(0.6);
      }
    }
  });

  it("leaves shallows and foam as they are, however near the end of the floor", () => {
    for (const depth of [0, 0.1, 0.3, 0.5]) for (const x of [0, 60, 90, 109]) expect(seaDepth(x, 5, depth, 110)).toBe(depth);
    expect(seaDepth(20, 30, 1.6, 110)).toBe(1.6);
    expect(FLOOR_FADE).toBeGreaterThanOrEqual(30);
  });

  it("has glints near by, and none where they would run together to stripes", () => {
    expect(glintsAt(10)).toBe(1);
    expect(glintsAt(75)).toBeCloseTo(0.5, 6);
    expect(glintsAt(GLINTS.to)).toBe(0);
    expect(glintsAt(400)).toBe(0);
  });
});
