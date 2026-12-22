import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { CHART, COTTAGE_SITES, HILL, LEVEL_DISCS, PATHS, ROCK, SPAWN } from "./sites";
import { BASE_HEIGHT, bayDistance, coastRadius, pathDistance, shoreDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("the land of Puffin Harbour", () => {
  it("is level round every building, every friend, the start and the balloon", () => {
    for (const disc of LEVEL_DISCS) {
      for (let a = 0; a < 8; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 4) * Math.min(disc.inner, 3.4);
        const z = disc.z + Math.sin((a * Math.PI) / 4) * Math.min(disc.inner, 3.4);
        expect(Math.abs(terrainHeight(x, z) - BASE_HEIGHT), `${disc.x},${disc.z}`).toBeLessThan(0.12);
      }
    }
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 3);
  });

  it("keeps every road dry and gentle from end to end", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (let t = 0; t <= 1; t += 0.05) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(1.3);
          expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(28);
          expect(pathDistance(x, z)).toBeCloseTo(0, 5);
        }
      }
    }
  });

  it("raises Cottage Hill, level on top where three cottages stand", () => {
    for (const cottage of COTTAGE_SITES.slice(0, 3)) {
      expect(terrainHeight(cottage.x, cottage.z)).toBeGreaterThan(5.5);
      expect(terrainSlopeDegrees(cottage.x, cottage.z)).toBeLessThan(4);
    }
    expect(terrainHeight(HILL.x, HILL.z)).toBeLessThan(6.2);
  });

  it("fills the bay with water deep enough to sail, in every square of the chart but Puffin Rock's", () => {
    for (const x of CHART.columns) {
      for (const z of CHART.rows) {
        if (Math.hypot(x - ROCK.x, z - ROCK.z) < 1) expect(Math.abs(terrainHeight(x, z) - BASE_HEIGHT)).toBeLessThan(0.1);
        else expect(terrainHeight(x, z), `${x},${z}`).toBeLessThan(-1.5);
      }
    }
  });

  it("slopes gently down to the water all round, never a wall", () => {
    for (let x = -60; x <= 60; x += 0.7) {
      for (let z = -70; z <= 40; z += 0.7) {
        if (terrainHeight(x, z) < 0.3) continue;
        expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(38);
      }
    }
  });

  it("lets Milo walk back out of the water from everywhere he can wade to", () => {
    let wet = 0;
    for (let x = -60; x <= 60; x += 0.7) {
      for (let z = -70; z <= 40; z += 0.7) {
        const height = terrainHeight(x, z);
        if (height > 0.3 || height < WORLD.deepWaterLimit - 0.2) continue;
        wet++;
        // He can climb a slope of 52 degrees.
        expect(terrainSlopeDegrees(x, z), `${x},${z}`).toBeLessThan(45);
      }
    }
    expect(wet).toBeGreaterThan(500);
  });

  it("opens the bay to the sea in the north and nowhere else", () => {
    for (let z = -50; z > -105; z -= 1) expect(terrainHeight(0, z), `${z}`).toBeLessThanOrEqual(WORLD.deepWaterLimit);
    // Walk out from the middle in every other direction: dry land lies between the bay and the sea.
    for (let a = 0; a < 360; a += 3) {
      const angle = (a * Math.PI) / 180;
      if (Math.sin(angle) < -0.97) continue;
      let highest = -Infinity;
      for (let r = 45; r < coastRadius(angle); r += 1) highest = Math.max(highest, terrainHeight(Math.cos(angle) * r, Math.sin(angle) * r));
      expect(highest, `${a}`).toBeGreaterThan(1.4);
    }
  });

  it("knows how far a point is from the water's edge, less than nothing in it", () => {
    expect(bayDistance(0, -15)).toBeCloseTo(-39, 5);
    expect(bayDistance(46, -15)).toBeCloseTo(2, 5);
    expect(shoreDistance(ROCK.x, ROCK.z)).toBeCloseTo(ROCK.radius, 5);
    expect(shoreDistance(0, -70)).toBeCloseTo(-8, 5);
    expect(shoreDistance(20, -70)).toBeGreaterThan(10);
  });
});
