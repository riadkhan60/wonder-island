import { describe, expect, it } from "vitest";
import { polylineDistance } from "../curves";
import { WORLD } from "./config";
import { LEVEL_DISCS, PATHS, PAVED, POND, QUARRY, SPAWN, STREAM, STREET, STREETS } from "./sites";
import { BASE_HEIGHT, coastRadius, drivingSurface, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Points along a polyline, every `step` units, with the direction of travel at each. */
function along(points: readonly { x: number; z: number }[], step: number): { x: number; z: number; dirX: number; dirZ: number }[] {
  const out: { x: number; z: number; dirX: number; dirZ: number }[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const dirX = (b.x - a.x) / length;
    const dirZ = (b.z - a.z) / length;
    for (let s = 0; s <= length; s += step) out.push({ x: a.x + dirX * s, z: a.z + dirZ * s, dirX, dirZ });
  }
  return out;
}

describe("the land of Builder's Town", () => {
  it("is the same height at a point however often, and in whatever order, it is asked about", () => {
    const points: [number, number][] = [];
    for (let i = 0; i < 60; i++) {
      const x = -80 + i * 2.7;
      const z = 50 - i * 1.9;
      points.push([x, z], [x, z + 7.5], [x + 7.5, z], [x, z]);
    }
    const alone = points.map(([x, z]) => {
      terrainHeight(x + 101, z - 57);
      return terrainHeight(x, z);
    });
    const together = points.map(([x, z]) => terrainHeight(x, z));
    const twice = points.map(([x, z]) => (terrainHeight(x, z), terrainHeight(x, z)));
    expect(together).toEqual(alone);
    expect(twice).toEqual(alone);
    expect(new Set(alone).size).toBeGreaterThan(100);
  });

  it("is level under every street and its verges, from end to end", () => {
    const reach = STREET.halfWidth + STREET.verge;
    for (const street of STREETS) {
      for (const point of along(street, 1.5)) {
        for (const across of [-reach, -reach / 2, 0, reach / 2, reach]) {
          const x = point.x - point.dirZ * across;
          const z = point.z + point.dirX * across;
          expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeCloseTo(BASE_HEIGHT, 6);
        }
      }
    }
  });

  it("is level on the square and on the ground of every game", () => {
    for (const rect of PAVED) {
      for (let x = rect.west; x <= rect.east; x += 1.5) {
        for (let z = rect.north; z <= rect.south; z += 1.5) expect(terrainHeight(x, z), `${x},${z}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("is level round the hut, the houses, the lodge, the music corner and every friend", () => {
    for (const disc of LEVEL_DISCS) {
      for (let a = 0; a < 8; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 4) * disc.inner * 0.95;
        const z = disc.z + Math.sin((a * Math.PI) / 4) * disc.inner * 0.95;
        expect(terrainHeight(x, z), `${disc.x},${disc.z}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("rolls a little on the open grass, never more than a step up or down", () => {
    let lowest = Infinity;
    let highest = -Infinity;
    // A patch of open grass between the building plot, the new road and the lane to the road bridge.
    for (let x = 37; x <= 41; x += 0.25) {
      for (let z = -29; z <= -23; z += 0.25) {
        lowest = Math.min(lowest, terrainHeight(x, z));
        highest = Math.max(highest, terrainHeight(x, z));
      }
    }
    expect(highest - lowest).toBeGreaterThan(0.03);
    expect(highest - BASE_HEIGHT).toBeLessThan(0.25);
    expect(BASE_HEIGHT - lowest).toBeLessThan(0.25);
  });

  it("heaps up a sand hill behind the quarry, gentle enough to climb", () => {
    const top = terrainHeight(QUARRY.hill.x, QUARRY.hill.z);
    expect(top).toBeGreaterThan(6);
    expect(top).toBeLessThan(10);
    let steepest = 0;
    for (let x = QUARRY.hill.x - QUARRY.hill.radius; x <= QUARRY.hill.x + QUARRY.hill.radius; x += 0.5) {
      for (let z = QUARRY.hill.z - QUARRY.hill.radius; z <= QUARRY.hill.z + QUARRY.hill.radius; z += 0.5) {
        steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
      }
    }
    expect(steepest).toBeGreaterThan(20);
    expect(steepest).toBeLessThan(36);
  });

  it("carves Bea's pond too deep to wade in the middle, and dry on its shore", () => {
    expect(terrainHeight(POND.x, POND.z)).toBeLessThan(WORLD.deepWaterLimit);
    for (let a = 0; a < 12; a++) {
      const angle = (a * Math.PI) / 6;
      const x = POND.x + Math.cos(angle) * (POND.radius + POND.shore);
      const z = POND.z + Math.sin(angle) * (POND.radius + POND.shore);
      // Except where the stream leaves the pond.
      if (polylineDistance(STREAM.points, x, z) < STREAM.halfWidth + STREAM.bank) continue;
      expect(terrainHeight(x, z), `${a}`).toBeGreaterThan(BASE_HEIGHT - 0.3);
    }
  });

  it("runs the stream from the pond to the sea, too deep to wade in the middle, dry two steps past the water and level at the top of each bank", () => {
    const [first] = STREAM.points;
    expect(Math.hypot(first.x - POND.x, first.z - POND.z)).toBeLessThan(POND.radius);
    const last = STREAM.points[STREAM.points.length - 1];
    expect(Math.hypot(last.x, last.z)).toBeGreaterThan(coastRadius(Math.atan2(last.z, last.x)));
    const checks = [
      { from: STREAM.halfWidth + 2, above: 0.5 },
      { from: STREAM.halfWidth + STREAM.bank, above: BASE_HEIGHT - 0.3 },
    ];
    for (const point of along(STREAM.points, 2)) {
      // Out where the stream meets the sea the shore takes over.
      if (Math.hypot(point.x, point.z) > 0.8 * coastRadius(Math.atan2(point.z, point.x))) continue;
      expect(terrainHeight(point.x, point.z), `${point.x.toFixed(1)},${point.z.toFixed(1)}`).toBeLessThan(WORLD.deepWaterLimit);
      for (const side of [-1, 1]) {
        for (const { from, above } of checks) {
          const x = point.x - point.dirZ * from * side;
          const z = point.z + point.dirX * from * side;
          // Only where that spot is not nearer another part of the stream or the pond.
          if (polylineDistance(STREAM.points, x, z) < from - 0.01) continue;
          if (Math.hypot(x - POND.x, z - POND.z) < POND.radius + POND.shore) continue;
          expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)} at ${from}`).toBeGreaterThan(above);
        }
      }
    }
  });

  it("slopes the stream's grassy banks gently down to the water's edge, gentle enough to climb", () => {
    for (const point of along(STREAM.points, 1)) {
      if (Math.hypot(point.x, point.z) > 0.8 * coastRadius(Math.atan2(point.z, point.x))) continue;
      for (const side of [-1, 1]) {
        const at = (from: number) => ({ x: point.x - point.dirZ * from * side, z: point.z + point.dirX * from * side });
        const edge = at(STREAM.halfWidth);
        if (Math.hypot(edge.x - POND.x, edge.z - POND.z) < POND.radius + POND.shore + 2) continue;
        if (polylineDistance(STREAM.points, edge.x, edge.z) < STREAM.halfWidth - 0.01) continue;
        // The bank comes down to the water at the stream's edge.
        expect(Math.abs(terrainHeight(edge.x, edge.z)), `edge ${edge.x.toFixed(1)},${edge.z.toFixed(1)}`).toBeLessThan(0.15);
        for (let from = STREAM.halfWidth + 0.5; from <= STREAM.halfWidth + STREAM.bank + 1; from += 0.25) {
          const spot = at(from);
          expect(terrainSlopeDegrees(spot.x, spot.z), `${spot.x.toFixed(1)},${spot.z.toFixed(1)}`).toBeLessThan(38);
        }
      }
    }
  });

  it("is an island: dry at the start and under the sea all round its edge", () => {
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 6);
    for (let a = 0; a < 64; a++) {
      const angle = (a * Math.PI) / 32;
      const coast = coastRadius(angle);
      expect(coast, `${a}`).toBeGreaterThan(WORLD.islandRadius - 6);
      expect(coast, `${a}`).toBeLessThan(WORLD.islandRadius + 18);
      expect(terrainHeight(Math.cos(angle) * (coast + 0.5), Math.sin(angle) * (coast + 0.5)), `${a}`).toBeLessThan(-0.5);
      const inland = { x: Math.cos(angle) * coast * 0.78, z: Math.sin(angle) * coast * 0.78 };
      if (polylineDistance(STREAM.points, inland.x, inland.z) < STREAM.halfWidth + 3) continue;
      expect(terrainHeight(inland.x, inland.z), `${a}`).toBeGreaterThan(0.8);
    }
    expect(WORLD.size / 2).toBeGreaterThan(WORLD.islandRadius + 18);
  });

  it("has no step in it anywhere along the coast, where the stream runs out to sea as much as on the beaches", () => {
    for (let i = 0; i < 7200; i++) {
      const angle = (i * Math.PI) / 3600;
      const coast = coastRadius(angle);
      const at = (from: number) => terrainHeight(Math.cos(angle) * from, Math.sin(angle) * from);
      expect(Math.abs(at(coast + 0.01) - at(coast - 0.01)), `at ${(i / 20).toFixed(2)} degrees`).toBeLessThan(0.1);
    }
  });

  it("measures how far a spot is from the nearest street or footpath", () => {
    const [start] = STREETS[0];
    expect(pathDistance(start.x, start.z)).toBeCloseTo(0, 9);
    // Beside the main street, a little way north of the hut.
    expect(pathDistance(6, 30)).toBeCloseTo(4, 1);
    expect(pathDistance(PATHS[0][0].x, PATHS[0][0].z)).toBeCloseTo(0, 9);
    expect(pathDistance(-70, -50)).toBeGreaterThan(20);
  });
});

describe("what the digger's wheels are on", () => {
  it("is road on every street, on the square and on the ground of every game", () => {
    for (const street of STREETS) {
      for (const point of along(street, 3)) expect(drivingSurface(point.x, point.z), `${point.x},${point.z}`).toBe("road");
    }
    for (const rect of PAVED) expect(drivingSurface((rect.west + rect.east) / 2, (rect.north + rect.south) / 2)).toBe("road");
  });

  it("is water in the pond, the stream and the edge of the sea", () => {
    expect(drivingSurface(POND.x, POND.z)).toBe("water");
    const middle = STREAM.points[2];
    expect(drivingSurface(middle.x, middle.z)).toBe("water");
    expect(drivingSurface(coastRadius(0) - 1, 0)).toBe("water");
    expect(drivingSurface(0, coastRadius(Math.PI / 2) - 1)).toBe("water");
  });

  it("is grass everywhere else, which slows a digger down like sand", () => {
    expect(drivingSurface(39, -26)).toBe("sand");
    expect(drivingSurface(QUARRY.hill.x, QUARRY.hill.z)).toBe("sand");
    expect(drivingSurface(STREET.halfWidth + 0.5, 30)).toBe("sand");
  });
});
