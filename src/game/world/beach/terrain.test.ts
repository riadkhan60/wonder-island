import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { LAGOON, SANDBAR, STATIONS } from "./sites";
import { coastRadius, lagoonEdgeDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("the lagoon", () => {
  it("is under water, and shallow enough to wade through everywhere", () => {
    let wet = 0;
    for (let x = -30; x <= 30; x += 1) {
      for (let z = -40; z <= 0; z += 1) {
        if (lagoonEdgeDistance(x, z) > -1) continue;
        if (Math.hypot(x - SANDBAR.x, z - SANDBAR.z) < SANDBAR.radius + 2.5) continue;
        // The mouth runs on out to sea; only the part inside the island counts here.
        if (Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) - 1) continue;
        wet++;
        expect(terrainHeight(x, z), `${x},${z}`).toBeLessThan(-0.2);
        expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(WORLD.deepWaterLimit);
      }
    }
    expect(wet).toBeGreaterThan(250);
  });

  it("opens to the sea: north of its middle the water never stops", () => {
    for (let z = LAGOON.z; z >= -WORLD.size / 2 + 2; z -= 0.5) {
      expect(terrainHeight(LAGOON.x, z), `z=${z}`).toBeLessThan(-0.2);
    }
    // Far out it is the deep sea, where a little bunny cannot go.
    expect(terrainHeight(LAGOON.x, -WORLD.size / 2 + 2)).toBeLessThan(WORLD.deepWaterLimit);
  });

  it("has a beach that slopes gently into the water all the way round", () => {
    let steepest = 0;
    for (let x = -34; x <= 34; x += 0.5) {
      for (let z = -40; z <= 2; z += 0.5) {
        const edge = lagoonEdgeDistance(x, z);
        if (edge < 0 || edge > LAGOON.bank) continue;
        if (Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) - 1) continue;
        steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
      }
    }
    expect(steepest).toBeLessThan(26);
  });

  it("keeps a dry sandbar in the middle of the water", () => {
    expect(terrainHeight(SANDBAR.x, SANDBAR.z)).toBeGreaterThan(0.3);
    const ring = SANDBAR.radius + 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      expect(terrainHeight(SANDBAR.x + Math.cos(a) * ring, SANDBAR.z + Math.sin(a) * ring)).toBeLessThan(0);
    }
  });
});

describe("the island around it", () => {
  it("wraps two arms of land around the lagoon, west and east", () => {
    expect(terrainHeight(LAGOON.x - LAGOON.radiusX - LAGOON.bank - 4, LAGOON.z)).toBeGreaterThan(0.8);
    expect(terrainHeight(LAGOON.x + LAGOON.radiusX + LAGOON.bank + 4, LAGOON.z)).toBeGreaterThan(0.8);
  });

  it("gives every station flat, dry ground", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
    }
  });
});
