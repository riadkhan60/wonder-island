import { describe, expect, it } from "vitest";
import { polylineDistance } from "../curves";
import { WORLD } from "./config";
import { DEW_LEAVES, FRIEND_SPOTS, HILL, ISLET, LEAF_RADIUS, LEAF_SPOTS, LEVEL_DISCS, PAD_LINE, PATCH, PATHS, POND, SPAWN, STREAM } from "./sites";
import { BASE_HEIGHT, coastRadius, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** Points along a line, every `step` units, with the direction of travel at each. */
function along(points: readonly { x: number; z: number }[], step: number) {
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

const fromPond = (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z);

describe("the land of Dewdrop Garden", () => {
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
    expect(points.map(([x, z]) => terrainHeight(x, z))).toEqual(alone);
    expect(new Set(alone).size).toBeGreaterThan(100);
  });

  it("is level on the vegetable patch, and round everything that stands or waits", () => {
    const { west, east, north, south } = PATCH.ground;
    for (let x = west; x <= east; x += 2) for (let z = north; z <= south; z += 2) expect(terrainHeight(x, z), `${x},${z}`).toBeCloseTo(BASE_HEIGHT, 6);
    for (const disc of LEVEL_DISCS) {
      for (let a = 0; a < 8; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 4) * disc.inner * 0.95;
        const z = disc.z + Math.sin((a * Math.PI) / 4) * disc.inner * 0.95;
        expect(terrainHeight(x, z), `${disc.x},${disc.z}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("rolls a little on the open grass, and never by more than a step", () => {
    let lowest = Infinity;
    let highest = -Infinity;
    for (let x = -6; x <= 6; x += 0.5) {
      for (let z = 34; z <= 46; z += 0.5) {
        lowest = Math.min(lowest, terrainHeight(x, z));
        highest = Math.max(highest, terrainHeight(x, z));
      }
    }
    expect(highest - lowest).toBeGreaterThan(0.05);
    expect(highest - BASE_HEIGHT).toBeLessThan(0.35);
    expect(BASE_HEIGHT - lowest).toBeLessThan(0.35);
  });

  it("raises a mossy hill in the west, gentle enough to climb", () => {
    expect(terrainHeight(HILL.x, HILL.z)).toBeGreaterThan(5);
    let steepest = 0;
    for (let x = HILL.x - HILL.radius; x <= HILL.x + HILL.radius; x += 0.5) {
      for (let z = HILL.z - HILL.radius; z <= HILL.z + HILL.radius; z += 0.5) steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
    }
    expect(steepest).toBeGreaterThan(18);
    expect(steepest).toBeLessThan(36);
  });

  it("fills a pond as big as a lake, too deep to wade, and dry on its shore", () => {
    let deep = 0;
    let all = 0;
    for (let x = POND.x - POND.radius; x <= POND.x + POND.radius; x += 1) {
      for (let z = POND.z - POND.radius; z <= POND.z + POND.radius; z += 1) {
        if (fromPond(x, z) > POND.radius - 2) continue;
        all++;
        if (terrainHeight(x, z) < WORLD.deepWaterLimit) deep++;
      }
    }
    expect(deep / all).toBeGreaterThan(0.75);
    for (let a = 0; a < 24; a++) {
      const angle = (a * Math.PI) / 12;
      const x = POND.x + Math.cos(angle) * (POND.radius + POND.shore);
      const z = POND.z + Math.sin(angle) * (POND.radius + POND.shore);
      if (polylineDistance(STREAM.points, x, z) < STREAM.halfWidth + STREAM.bank) continue;
      expect(terrainHeight(x, z), `${a}`).toBeGreaterThan(BASE_HEIGHT - 0.35);
    }
  });

  it("lets Milo stand, knee deep, all the way along the lily pads, and dry on the islet they lead to", () => {
    for (const point of along(PAD_LINE.points, 0.5)) {
      for (const across of [-1.4, 0, 1.4]) {
        const h = terrainHeight(point.x - point.dirZ * across, point.z + point.dirX * across);
        expect(h, `${point.x.toFixed(1)},${point.z.toFixed(1)}`).toBeGreaterThan(WORLD.deepWaterLimit + 0.15);
      }
    }
    const [last] = PAD_LINE.points.slice(-1);
    for (let t = 0; t <= 1; t += 0.05) {
      const x = last.x + (ISLET.x - last.x) * t;
      const z = last.z + (ISLET.z - last.z) * t;
      expect(terrainHeight(x, z), `${t}`).toBeGreaterThan(WORLD.deepWaterLimit + 0.15);
    }
    expect(terrainHeight(ISLET.x, ISLET.z)).toBeGreaterThan(0.9);
    // Off to the side of the pads it is deep again.
    expect(terrainHeight(2, -20)).toBeLessThan(WORLD.deepWaterLimit);
  });

  it("runs the stream from the pond to the sea, too deep to wade, with banks gentle enough to climb", () => {
    const [first] = STREAM.points;
    expect(fromPond(first.x, first.z)).toBeLessThan(POND.radius);
    const [last] = STREAM.points.slice(-1);
    expect(Math.hypot(last.x, last.z)).toBeGreaterThan(coastRadius(Math.atan2(last.z, last.x)));
    for (const point of along(STREAM.points, 1)) {
      if (Math.hypot(point.x, point.z) > 0.8 * coastRadius(Math.atan2(point.z, point.x))) continue;
      expect(terrainHeight(point.x, point.z), `${point.x.toFixed(1)}`).toBeLessThan(WORLD.deepWaterLimit);
      for (const side of [-1, 1]) {
        for (let from = STREAM.halfWidth + 0.5; from <= STREAM.halfWidth + STREAM.bank + 1; from += 0.25) {
          const x = point.x - point.dirZ * from * side;
          const z = point.z + point.dirX * from * side;
          if (fromPond(x, z) < POND.radius + POND.shore + 2) continue;
          expect(terrainSlopeDegrees(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(38);
        }
      }
    }
  });

  it("is an island: dry at the start, at every friend, leaf and path, and under the sea all round its edge", () => {
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 6);
    for (const spot of [...Object.values(FRIEND_SPOTS), ...LEAF_SPOTS, DEW_LEAVES]) expect(terrainHeight(spot.x, spot.z)).toBeCloseTo(BASE_HEIGHT, 6);
    for (const path of PATHS) for (const p of along(path, 1)) expect(terrainHeight(p.x, p.z), `${p.x},${p.z}`).toBeGreaterThan(1);
    for (let a = 0; a < 64; a++) {
      const angle = (a * Math.PI) / 32;
      const coast = coastRadius(angle);
      expect(coast, `${a}`).toBeGreaterThan(WORLD.islandRadius - 6);
      expect(coast, `${a}`).toBeLessThan(WORLD.islandRadius + 18);
      expect(terrainHeight(Math.cos(angle) * (coast + 0.5), Math.sin(angle) * (coast + 0.5)), `${a}`).toBeLessThan(-0.5);
    }
    // Every landing leaf lies well inland.
    for (const leaf of LEAF_SPOTS) expect(Math.hypot(leaf.x, leaf.z) + LEAF_RADIUS, leaf.id).toBeLessThan(0.82 * coastRadius(Math.atan2(leaf.z, leaf.x)));
  });

  it("measures how far a spot is from the nearest path", () => {
    expect(pathDistance(PATHS[0][0].x, PATHS[0][0].z)).toBeCloseTo(0, 9);
    expect(pathDistance(6, 40)).toBeCloseTo(6, 1);
    expect(pathDistance(-70, -50)).toBeGreaterThan(20);
  });
});
