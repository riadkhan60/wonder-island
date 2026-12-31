import { describe, expect, it } from "vitest";
import { WARM_POOL } from "./jungle/layout";
import { KNEE_DEEP, poolAt, sunkInPool } from "./pools";
import { MUD_POOL } from "./savanna/layout";

describe("the pools on level ground", () => {
  it("are wet in the middle, dry on their rim and beside it, and on their own island only", () => {
    expect(poolAt("jungle", WARM_POOL.x, WARM_POOL.z)?.kind).toBe("water");
    expect(poolAt("savanna", MUD_POOL.x + 1, MUD_POOL.z)?.kind).toBe("mud");
    expect(poolAt("jungle", WARM_POOL.x + WARM_POOL.radius, WARM_POOL.z)).toBeNull();
    expect(poolAt("savanna", WARM_POOL.x, WARM_POOL.z)).toBeNull();
    expect(poolAt("forest", MUD_POOL.x, MUD_POOL.z)).toBeNull();
  });

  it("have Milo in them to his knees, deeper by and by, and never with a jump in the picture", () => {
    const { x, y, z, radius } = MUD_POOL;
    expect(sunkInPool("savanna", x, y, z)).toBeCloseTo(KNEE_DEEP, 5);
    let last = 0;
    for (let at = x - radius - 0.5; at <= x; at += 0.05) {
      const sunk = sunkInPool("savanna", at, y, z);
      expect(sunk).toBeGreaterThanOrEqual(last);
      expect(sunk - last).toBeLessThan(0.06);
      last = sunk;
    }
    for (let up = 0; up < 1; up += 0.05) expect(sunkInPool("savanna", x, y + up, z) - sunkInPool("savanna", x, y + up + 0.05, z)).toBeLessThan(0.05);
    expect(sunkInPool("savanna", x, y + 0.5, z)).toBe(0);
  });
});
