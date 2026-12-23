import { describe, expect, it } from "vitest";
import { CIRCUIT_TRACK, roadNearest } from "./circuit";
import { WORLD } from "./config";
import { CANAL, CIRCUIT, HILL, LEVEL_SITES, PATHS, SPAWN } from "./sites";
import { BASE_HEIGHT, canalDistance, coastRadius, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("the ground of Cogwheel City", () => {
  it("is level wherever anything stands or is played", () => {
    for (const site of LEVEL_SITES) {
      for (let a = 0; a < 12; a++) {
        const x = site.x + Math.cos((a * Math.PI) / 6) * site.radius;
        const z = site.z + Math.sin((a * Math.PI) / 6) * site.radius;
        expect(terrainHeight(x, z), `${site.x},${site.z} towards ${a}`).toBeCloseTo(BASE_HEIGHT, 5);
      }
    }
    expect(terrainHeight(SPAWN.x, SPAWN.z)).toBeCloseTo(BASE_HEIGHT, 5);
  });

  it("keeps every street dry and level from end to end", () => {
    for (const { points } of PATHS) {
      for (let i = 0; i + 1 < points.length; i++) {
        for (let t = 0; t <= 1; t += 0.05) {
          const x = points[i].x + (points[i + 1].x - points[i].x) * t;
          const z = points[i].z + (points[i + 1].z - points[i].z) * t;
          expect(terrainHeight(x, z), `${x},${z}`).toBeCloseTo(BASE_HEIGHT, 5);
          expect(pathDistance(x, z)).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  it("is level all over inside the race road, but for the canal and the one hill, and rolls a little on the green outside it", () => {
    let rolls = 0;
    for (let x = -86; x <= 86; x += 1.7) {
      for (let z = -86; z <= 86; z += 1.7) {
        if (Math.hypot(x, z) > 85 || canalDistance(x, z) < CANAL.bank || Math.hypot(x - HILL.x, z - HILL.z) < HILL.radius) continue;
        const off = Math.abs(terrainHeight(x, z) - BASE_HEIGHT);
        // The race goes round with the city on its left.
        if (roadNearest(x, z).side < 0) expect(off, `${x},${z}`).toBeLessThan(1e-6);
        expect(off, `${x},${z}`).toBeLessThan(0.2);
        if (off > 0.02) rolls++;
      }
    }
    expect(rolls).toBeGreaterThan(60);
  });

  it("has one round green hill to look out from, clear of the road and the streets, and gentle on every side", () => {
    expect(terrainHeight(HILL.x, HILL.z)).toBeCloseTo(BASE_HEIGHT + HILL.height, 5);
    for (let a = 0; a < 360; a += 10) {
      const x = Math.cos((a * Math.PI) / 180);
      const z = Math.sin((a * Math.PI) / 180);
      let before = Infinity;
      for (let r = 0; r <= HILL.radius; r += 0.3) {
        const height = terrainHeight(HILL.x + x * r, HILL.z + z * r);
        expect(height, `${a} at ${r}`).toBeLessThanOrEqual(before);
        before = height;
        expect(terrainSlopeDegrees(HILL.x + x * r, HILL.z + z * r), `${a} at ${r}`).toBeLessThan(35);
      }
      const foot = { x: HILL.x + x * HILL.radius, z: HILL.z + z * HILL.radius };
      expect(terrainHeight(foot.x, foot.z)).toBeCloseTo(BASE_HEIGHT, 5);
      expect(roadNearest(foot.x, foot.z).distance, `${a}`).toBeGreaterThan(CIRCUIT.halfWidth);
      expect(pathDistance(foot.x, foot.z), `${a}`).toBeGreaterThan(0);
    }
  });

  it("cuts a canal across the west, from the sea to the water wheel, that Milo can wade", () => {
    let wet = 0;
    for (let x = -88; x <= CANAL.end - 0.5; x += 0.5) {
      const bed = terrainHeight(x, CANAL.z);
      expect(bed, `${x}`).toBeLessThan(-0.35);
      expect(bed, `${x}`).toBeGreaterThan(WORLD.deepWaterLimit);
      wet++;
    }
    expect(wet).toBeGreaterThan(60);
    // It ends before the wheel's yard: the street there is dry.
    expect(terrainHeight(CANAL.end + 7, CANAL.z)).toBeCloseTo(BASE_HEIGHT, 5);
    expect(canalDistance(-60, CANAL.z)).toBeCloseTo(-CANAL.halfWidth, 5);
    expect(canalDistance(-60, CANAL.z + CANAL.halfWidth + 3)).toBeCloseTo(3, 5);
  });

  it("has banks and shores that can be walked up from the water everywhere", () => {
    let slopes = 0;
    for (let x = -100; x <= 100; x += 0.9) {
      for (let z = -100; z <= 100; z += 0.9) {
        const height = terrainHeight(x, z);
        if (height < WORLD.deepWaterLimit) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > 5) slopes++;
        // He can climb a slope of 52 degrees.
        expect(slope, `${x},${z}`).toBeLessThan(45);
      }
    }
    expect(slopes).toBeGreaterThan(1000);
  });

  it("lies in the sea on every side", () => {
    for (let a = 0; a < 360; a += 2) {
      const angle = (a * Math.PI) / 180;
      const coast = coastRadius(angle);
      expect(coast).toBeGreaterThan(87);
      expect(coast + 8, `${a}`).toBeLessThan(WORLD.size / 2 - 4);
      expect(terrainHeight(Math.cos(angle) * (coast + 8), Math.sin(angle) * (coast + 8)), `${a}`).toBeLessThan(WORLD.deepWaterLimit);
      // Shallow enough to stand in at the very edge, so nobody steps off a cliff into it.
      expect(terrainHeight(Math.cos(angle) * coast, Math.sin(angle) * coast), `${a}`).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });

  it("carries the race road round the city on level ground, but for where the canal crosses it", () => {
    const { xs, zs } = CIRCUIT_TRACK;
    let over = 0;
    for (let i = 0; i < xs.length - 1; i++) {
      const length = Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]);
      const rightX = -(zs[i + 1] - zs[i]) / length;
      const rightZ = (xs[i + 1] - xs[i]) / length;
      for (const side of [-CIRCUIT.halfWidth - 1, 0, CIRCUIT.halfWidth + 1]) {
        const x = xs[i] + rightX * side;
        const z = zs[i] + rightZ * side;
        if (canalDistance(x, z) < CANAL.bank) over++;
        else expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeCloseTo(BASE_HEIGHT, 5);
      }
    }
    // Once, on one stretch of road: about as many points of it as the canal is metres wide, three abreast.
    expect(over).toBeGreaterThan(24);
    expect(over).toBeLessThan(42);
  });

  it("can be walked all over from where Milo starts, wading where he must", () => {
    const step = 1.2;
    const cells = 170;
    const at = (i: number) => (i - cells / 2) * step;
    const seen = new Uint8Array(cells * cells);
    const stand = (ix: number, iz: number) => terrainHeight(at(ix), at(iz)) > WORLD.deepWaterLimit && terrainSlopeDegrees(at(ix), at(iz)) < 50;
    const start = Math.round(SPAWN.z / step + cells / 2) * cells + Math.round(SPAWN.x / step + cells / 2);
    const queue = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const cell = queue.pop()!;
      const ix = cell % cells;
      const iz = Math.floor(cell / cells);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = (iz + dz) * cells + ix + dx;
        if (ix + dx < 0 || iz + dz < 0 || ix + dx >= cells || iz + dz >= cells || seen[next] || !stand(ix + dx, iz + dz)) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    for (let ix = 0; ix < cells; ix++) {
      for (let iz = 0; iz < cells; iz++) {
        if (Math.hypot(at(ix), at(iz)) < 86 && stand(ix, iz)) expect(seen[iz * cells + ix], `${at(ix)},${at(iz)}`).toBe(1);
      }
    }
  });
});
