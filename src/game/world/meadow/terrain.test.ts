import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { BROOK, HILLS, POND, STATIONS } from "./sites";
import { BROOK_CENTERLINE, brookDistance, coastRadius, pondDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** True well inside the island, where the coast does not shape the ground yet. */
function inland(x: number, z: number): boolean {
  return Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.7;
}

describe("the brook", () => {
  it("starts in the pond and runs all the way out to sea", () => {
    const first = BROOK_CENTERLINE[0];
    const last = BROOK_CENTERLINE[BROOK_CENTERLINE.length - 1];
    expect(Math.hypot(first.x - POND.x, first.z - POND.z)).toBeLessThan(POND.radius * 0.5);
    expect(Math.hypot(last.x, last.z)).toBeGreaterThan(coastRadius(Math.atan2(last.z, last.x)) + 5);
  });

  it("is under water along its whole course, and shallow enough to wade through", () => {
    let wet = 0;
    for (const p of BROOK_CENTERLINE) {
      if (Math.hypot(p.x, p.z) > coastRadius(Math.atan2(p.z, p.x)) - 1) continue;
      wet++;
      expect(terrainHeight(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(-0.2);
      expect(terrainHeight(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(WORLD.deepWaterLimit);
    }
    expect(wet).toBeGreaterThan(30);
  });

  it("is narrow: a few hops from one dry bank to the other", () => {
    for (let i = 12; i < BROOK_CENTERLINE.length - 12; i += 6) {
      const p = BROOK_CENTERLINE[i];
      if (!inland(p.x, p.z) || pondDistance(p.x, p.z) < POND.radius + POND.bank + 2) continue;
      const before = BROOK_CENTERLINE[i - 1];
      const after = BROOK_CENTERLINE[i + 1];
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const nx = -(after.z - before.z) / length;
      const nz = (after.x - before.x) / length;
      const reach = BROOK.halfWidth + BROOK.bank + 0.5;
      expect(reach * 2).toBeLessThan(13);
      for (const side of [-1, 1]) {
        expect(terrainHeight(p.x + nx * reach * side, p.z + nz * reach * side), `at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(0.6);
      }
    }
  });

  it("has banks gentle enough to walk down, all along it", () => {
    let steepest = 0;
    for (let x = -40; x <= 44; x += 0.5) {
      for (let z = -40; z <= 30; z += 0.5) {
        const fromBrook = brookDistance(x, z);
        if (fromBrook > BROOK.halfWidth + BROOK.bank || terrainHeight(x, z) < 0) continue;
        steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
      }
    }
    expect(steepest).toBeLessThan(32);
  });
});

describe("the pond", () => {
  it("is a shallow pool that Milo can wade through", () => {
    let wet = 0;
    for (let x = POND.x - POND.radius; x <= POND.x + POND.radius; x += 0.5) {
      for (let z = POND.z - POND.radius; z <= POND.z + POND.radius; z += 0.5) {
        if (pondDistance(x, z) > POND.radius * 0.7) continue;
        wet++;
        expect(terrainHeight(x, z), `${x},${z}`).toBeLessThan(-0.2);
        expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(WORLD.deepWaterLimit);
      }
    }
    expect(wet).toBeGreaterThan(100);
  });

  it("has dry land all the way round, except where the brook leaves it", () => {
    const ring = POND.radius + POND.bank + 1.5;
    let dry = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = POND.x + Math.cos(a) * ring;
      const z = POND.z + Math.sin(a) * ring;
      if (brookDistance(x, z) < BROOK.halfWidth + BROOK.bank + 0.5) continue;
      dry++;
      expect(terrainHeight(x, z), `angle ${i}`).toBeGreaterThan(0.5);
    }
    expect(dry).toBeGreaterThanOrEqual(16);
  });
});

describe("the island around them", () => {
  it("gives every station flat, dry ground, well away from the water", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
      expect(brookDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + BROOK.halfWidth);
      expect(pondDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + POND.radius);
    }
  });

  it("raises a hill for the windmill and a smaller one for the scarecrow, both clear of the water", () => {
    const [windmillHill, knoll] = HILLS;
    expect(windmillHill.id).toBe("windmill-hill");
    expect(knoll.id).toBe("scarecrow-knoll");
    expect(terrainHeight(windmillHill.x, windmillHill.z)).toBeGreaterThan(4.2);
    expect(terrainHeight(knoll.x, knoll.z)).toBeGreaterThan(3);
    expect(terrainHeight(knoll.x, knoll.z)).toBeLessThan(terrainHeight(windmillHill.x, windmillHill.z));
    for (const hill of HILLS) {
      expect(brookDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + BROOK.halfWidth);
      expect(pondDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + POND.radius);
    }
  });
});
