import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { onRun } from "./run";
import { DISH, HELTER_SITE, LAKE, LEVEL_DISCS, PATHS, SPAWN } from "./sites";
import { BASE_HEIGHT, coastRadius, lakeDistance, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("the land of Lantern Fair", () => {
  it("is level round everything that stands on it", () => {
    for (const disc of LEVEL_DISCS) {
      const middle = terrainHeight(disc.x, disc.z);
      for (let a = 0; a < 12; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 6) * (disc.inner - 1);
        const z = disc.z + Math.sin((a * Math.PI) / 6) * (disc.inner - 1);
        // The helter-skelter alone stands with its back to the bank of the run.
        const most = Math.hypot(disc.x - HELTER_SITE.x, disc.z - HELTER_SITE.z) < 1 ? 1.4 : 0.3;
        expect(Math.abs(terrainHeight(x, z) - middle), `${disc.x},${disc.z} ${a}`).toBeLessThan(most);
      }
    }
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 1);
  });

  it("keeps every path dry and gentle from end to end, down into the run and up again too", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (let t = 0; t <= 1; t += 0.04) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(1.3);
          expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(32);
          expect(pathDistance(x, z)).toBeCloseTo(0, 5);
        }
      }
    }
  });

  it("is nowhere a wall: Milo can walk up any slope there is, and few are steep", () => {
    let steep = 0;
    let dry = 0;
    for (let x = -96; x <= 96; x += 0.9) {
      for (let z = -96; z <= 96; z += 0.9) {
        if (terrainHeight(x, z) < 0.3) continue;
        dry++;
        const slope = terrainSlopeDegrees(x, z);
        expect(slope, `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(45);
        if (slope > 37) steep++;
      }
    }
    expect(steep / dry).toBeLessThan(0.004);
  }, 60000);

  it("has a lake in the middle, too deep to wade across and easy to walk out of", () => {
    expect(terrainHeight(LAKE.x, LAKE.z)).toBeLessThan(WORLD.deepWaterLimit - 0.5);
    for (let a = 0; a < 48; a++) {
      const dirX = Math.cos((a * Math.PI) / 24);
      const dirZ = Math.sin((a * Math.PI) / 24);
      const at = (d: number) => terrainHeight(LAKE.x + dirX * (LAKE.radius + d), LAKE.z + dirZ * (LAKE.radius + d));
      expect(at(0), `${a}`).toBeCloseTo(0, 5);
      expect(at(4.5), `${a}`).toBeGreaterThan(1.4);
      for (let d = -4; d < 4; d += 0.4) {
        expect(at(d + 0.4), `${a} ${d}`).toBeGreaterThan(at(d) - 1e-6);
        expect(terrainSlopeDegrees(LAKE.x + dirX * (LAKE.radius + d), LAKE.z + dirZ * (LAKE.radius + d)), `${a} ${d}`).toBeLessThan(40);
      }
    }
    expect(lakeDistance(LAKE.x, LAKE.z)).toBeCloseTo(-LAKE.radius, 5);
    expect(lakeDistance(LAKE.x + LAKE.radius + 3, LAKE.z)).toBeCloseTo(3, 5);
  });

  it("has a dish to roll about in: lowest in its middle and highest at its rim, the same all round", () => {
    const at = (r: number, a: number) => terrainHeight(DISH.x + Math.cos(a) * r, DISH.z + Math.sin(a) * r);
    for (let a = 0; a < 6; a += 0.5) {
      for (let r = 1; r < DISH.radius - 1; r += 1) expect(at(r + 1, a), `${a} ${r}`).toBeGreaterThan(at(r, a));
      expect(Math.abs(at(DISH.radius, a) - BASE_HEIGHT - DISH.rim)).toBeLessThan(0.2);
      // In the south the bank of the run comes down to it; everywhere else its rim stands up from the meadow.
      if (Math.sin(a) < 0.3) expect(at(DISH.radius, a), `${a}`).toBeGreaterThan(at(DISH.radius + 4, a) + 0.4);
    }
    expect(terrainHeight(DISH.x, DISH.z)).toBeGreaterThan(0.5);
  });

  it("is an island: the sea lies all round it, and nowhere does it cut into the run", () => {
    for (let a = 0; a < 360; a += 3) {
      const angle = (a * Math.PI) / 180;
      const coast = coastRadius(angle);
      expect(terrainHeight(Math.cos(angle) * (coast + 1), Math.sin(angle) * (coast + 1)), `${a}`).toBeLessThan(0);
      for (let r = 100; r <= WORLD.size / 2; r += 2) if (r > coast + 2) expect(terrainHeight(Math.cos(angle) * r, Math.sin(angle) * r)).toBeLessThan(WORLD.deepWaterLimit + 0.2);
      expect(coast).toBeLessThan(WORLD.size / 2 - 2);
    }
    // The meadow outside the run is wide enough to wander in: from the beach a good way in, all round.
    for (let a = 0; a < 360; a += 3) {
      const angle = (a * Math.PI) / 180;
      const r = coastRadius(angle) - 9;
      expect(onRun(Math.cos(angle) * r, Math.sin(angle) * r), `${a}`).toBe(false);
      expect(terrainHeight(Math.cos(angle) * r, Math.sin(angle) * r), `${a}`).toBeGreaterThan(0.4);
    }
  });
});
