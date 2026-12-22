import { describe, expect, it } from "vitest";
import { buildHeightGrid, sampleHeightGrid, toRapierHeights } from "../heights";
import { WORLD } from "./config";
import { POND, SPAWN, STATIONS } from "./sites";
import { RIVER_CENTERLINE, isWalkable, riverDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("terrainHeight", () => {
  it("is a pure function of position", () => {
    expect(terrainHeight(12.5, -7.25)).toBe(terrainHeight(12.5, -7.25));
  });

  it("keeps the spawn point on dry land", () => {
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeGreaterThan(0.8);
  });

  it("drops below sea level outside the island on every side", () => {
    const far = WORLD.size / 2 - 2;
    for (const [x, z] of [
      [far, 0],
      [-far, 0],
      [0, far],
      [0, -far],
      [far, far],
      [-far, -far],
    ]) {
      expect(terrainHeight(x, z)).toBeLessThan(-1);
    }
  });

  it("never rises above a child-friendly maximum height", () => {
    let max = -Infinity;
    for (let x = -60; x <= 60; x += 1.5) {
      for (let z = -60; z <= 60; z += 1.5) max = Math.max(max, terrainHeight(x, z));
    }
    expect(max).toBeGreaterThan(4);
    expect(max).toBeLessThan(9);
  });
});

describe("river and pond", () => {
  it("river runs under water all the way across the island", () => {
    const inside = RIVER_CENTERLINE.filter((p) => Math.hypot(p.x, p.z) < WORLD.islandRadius);
    expect(inside.length).toBeGreaterThan(20);
    for (const p of inside) {
      // The pond islet is the one intended bump in the river.
      if (Math.hypot(p.x - POND.x, p.z - POND.z) < POND.isletRadius + 1.5) continue;
      expect(terrainHeight(p.x, p.z)).toBeLessThan(-0.3);
    }
  });

  it("river is shallow enough to wade through everywhere", () => {
    for (const p of RIVER_CENTERLINE) {
      if (Math.hypot(p.x, p.z) > WORLD.islandRadius * 0.8) continue;
      expect(terrainHeight(p.x, p.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });

  it("riverDistance is zero on the centerline and grows away from it", () => {
    const mid = RIVER_CENTERLINE[Math.floor(RIVER_CENTERLINE.length / 2)];
    expect(riverDistance(mid.x, mid.z)).toBeCloseTo(0, 5);
    expect(riverDistance(SPAWN.x, SPAWN.z)).toBeGreaterThan(15);
  });

  it("pond has water around a dry islet", () => {
    expect(terrainHeight(POND.x, POND.z)).toBeGreaterThan(0.2);
    const ring = POND.isletRadius + 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      expect(terrainHeight(POND.x + Math.cos(a) * ring, POND.z + Math.sin(a) * ring)).toBeLessThan(0);
    }
  });
});

describe("walkability", () => {
  it("lets Milo wade in the river but not swim out to sea", () => {
    expect(isWalkable(SPAWN.x, SPAWN.z)).toBe(true);
    const mid = RIVER_CENTERLINE[Math.floor(RIVER_CENTERLINE.length / 2)];
    expect(isWalkable(mid.x, mid.z)).toBe(true);
    expect(isWalkable(WORLD.size / 2 - 2, 0)).toBe(false);
  });

  it("keeps every slope on dry inland ground gentle enough to climb", () => {
    let steepest = 0;
    let where = "";
    for (let x = -50; x <= 50; x += 1) {
      for (let z = -50; z <= 50; z += 1) {
        if (terrainHeight(x, z) < 0.3) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest slope at ${where}`).toBeLessThan(40);
  });

  it("gives every station flat, dry ground", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
    }
  });
});

describe("height grid", () => {
  const grid = buildHeightGrid(terrainHeight, WORLD.size, WORLD.segments);

  it("has one height per vertex", () => {
    expect(grid.heights.length).toBe((WORLD.segments + 1) * (WORLD.segments + 1));
  });

  it("matches the analytic height exactly on grid vertices", () => {
    const cell = WORLD.size / WORLD.segments;
    for (const [ix, iz] of [
      [0, 0],
      [64, 64],
      [70, 91],
      [WORLD.segments, WORLD.segments],
    ]) {
      const x = -WORLD.size / 2 + ix * cell;
      const z = -WORLD.size / 2 + iz * cell;
      expect(sampleHeightGrid(grid, x, z)).toBeCloseTo(terrainHeight(x, z), 5);
    }
  });

  it("interpolates between vertices close to the analytic surface", () => {
    for (let i = 0; i < 200; i++) {
      const x = -40 + ((i * 37) % 80) + 0.37;
      const z = -40 + ((i * 53) % 80) + 0.61;
      expect(Math.abs(sampleHeightGrid(grid, x, z) - terrainHeight(x, z))).toBeLessThan(0.2);
    }
  });

  it("clamps samples outside the world instead of returning NaN", () => {
    expect(Number.isFinite(sampleHeightGrid(grid, 9999, -9999))).toBe(true);
  });

  it("interpolates along the same diagonal as the render mesh", () => {
    // 1x1 cell: heights a=(0,0) b=(0,1) c=(1,1) d=(1,0); diagonal a-c.
    const tiny = { size: 1, segments: 1, heights: new Float32Array([0, 0, 0, 10]) };
    // Vertex order is row-major: [a(ix0,iz0), d(ix1,iz0), b(ix0,iz1), c(ix1,iz1)].
    // Point near corner d (u=0.9, v=0.1) lies in triangle a-c-d: only c is raised,
    // so the height there is hc * v = 10 * 0.1.
    expect(sampleHeightGrid(tiny, -0.5 + 0.9, -0.5 + 0.1)).toBeCloseTo(1, 5);
    // Point near corner b (u=0.1, v=0.9) lies in triangle a-b-c: height is hc * u.
    expect(sampleHeightGrid(tiny, -0.5 + 0.1, -0.5 + 0.9)).toBeCloseTo(1, 5);
  });
});

describe("toRapierHeights", () => {
  it("transposes row-major (z rows) heights into column-major order", () => {
    // 2x2 cells => 3x3 vertices, value = 10 * iz + ix.
    const rowMajor = new Float32Array([0, 1, 2, 10, 11, 12, 20, 21, 22]);
    expect(Array.from(toRapierHeights(rowMajor, 2))).toEqual([0, 10, 20, 1, 11, 21, 2, 12, 22]);
  });
});
