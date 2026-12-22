import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { HILLS, LAKE, MOUNTAIN, PATHS, RIVER, STATIONS } from "./sites";
import {
  RIVER_CENTERLINE,
  coastRadius,
  lakeDistance,
  mountainDistance,
  pathDistance,
  riverDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

/** True well inside the island, where the coast does not shape the ground yet. */
function inland(x: number, z: number): boolean {
  return Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.74;
}

describe("the river", () => {
  it("starts in the lake and runs all the way out to sea", () => {
    const first = RIVER_CENTERLINE[0];
    const last = RIVER_CENTERLINE[RIVER_CENTERLINE.length - 1];
    expect(Math.hypot(first.x - LAKE.x, first.z - LAKE.z)).toBeLessThan(LAKE.radius * 0.5);
    expect(Math.hypot(last.x, last.z)).toBeGreaterThan(coastRadius(Math.atan2(last.z, last.x)) + 5);
  });

  it("is under water along its whole course, and shallow enough to wade through", () => {
    let wet = 0;
    for (const p of RIVER_CENTERLINE) {
      if (Math.hypot(p.x, p.z) > coastRadius(Math.atan2(p.z, p.x)) - 1) continue;
      wet++;
      expect(terrainHeight(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(-0.2);
      expect(terrainHeight(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(WORLD.deepWaterLimit);
    }
    expect(wet).toBeGreaterThan(60);
  });

  it("is narrow: a few hops from one dry bank to the other", () => {
    let measured = 0;
    for (let i = 12; i < RIVER_CENTERLINE.length - 12; i += 5) {
      const p = RIVER_CENTERLINE[i];
      if (!inland(p.x, p.z) || lakeDistance(p.x, p.z) < LAKE.radius + LAKE.bank + 2) continue;
      const before = RIVER_CENTERLINE[i - 1];
      const after = RIVER_CENTERLINE[i + 1];
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const nx = -(after.z - before.z) / length;
      const nz = (after.x - before.x) / length;
      const reach = RIVER.halfWidth + RIVER.bank + 0.5;
      expect(reach * 2).toBeLessThan(14.5);
      measured++;
      for (const side of [-1, 1]) {
        expect(terrainHeight(p.x + nx * reach * side, p.z + nz * reach * side), `at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(0.6);
      }
    }
    expect(measured).toBeGreaterThan(8);
  });

  it("has banks gentle enough to walk down, all along it", () => {
    let steepest = 0;
    for (let x = -50; x <= 60; x += 0.5) {
      for (let z = -12; z <= 50; z += 0.5) {
        if (riverDistance(x, z) > RIVER.halfWidth + RIVER.bank || terrainHeight(x, z) < 0) continue;
        steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
      }
    }
    expect(steepest).toBeLessThan(32);
  });
});

describe("the lake", () => {
  it("is a wide, shallow pool that Milo can wade through", () => {
    let wet = 0;
    for (let x = LAKE.x - LAKE.radius; x <= LAKE.x + LAKE.radius; x += 0.5) {
      for (let z = LAKE.z - LAKE.radius; z <= LAKE.z + LAKE.radius; z += 0.5) {
        if (lakeDistance(x, z) > LAKE.radius * 0.7) continue;
        wet++;
        expect(terrainHeight(x, z), `${x},${z}`).toBeLessThan(-0.2);
        expect(terrainHeight(x, z), `${x},${z}`).toBeGreaterThan(WORLD.deepWaterLimit);
      }
    }
    expect(wet).toBeGreaterThan(300);
  });

  it("has dry land all the way round, except where the river leaves it", () => {
    const ring = LAKE.radius + LAKE.bank + 1.5;
    let dry = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = LAKE.x + Math.cos(a) * ring;
      const z = LAKE.z + Math.sin(a) * ring;
      if (riverDistance(x, z) < RIVER.halfWidth + RIVER.bank + 0.5) continue;
      dry++;
      expect(terrainHeight(x, z), `angle ${i}`).toBeGreaterThan(0.5);
    }
    expect(dry).toBeGreaterThanOrEqual(18);
  });
});

describe("Bubble Mountain", () => {
  const rimHeight = terrainHeight(MOUNTAIN.x + MOUNTAIN.crater.radius + 0.6, MOUNTAIN.z);

  it("is by far the highest place on the island", () => {
    let highestElsewhere = -Infinity;
    for (let x = -70; x <= 70; x += 1.5) {
      for (let z = -70; z <= 70; z += 1.5) {
        if (mountainDistance(x, z) > MOUNTAIN.radius) highestElsewhere = Math.max(highestElsewhere, terrainHeight(x, z));
      }
    }
    expect(rimHeight).toBeGreaterThan(8.5);
    expect(rimHeight - highestElsewhere).toBeGreaterThan(3);
  });

  it("has a shallow bowl in its top, flat in the middle", () => {
    const floor = terrainHeight(MOUNTAIN.x, MOUNTAIN.z);
    expect(rimHeight - floor).toBeGreaterThan(0.7);
    expect(rimHeight - floor).toBeLessThan(1.4);
    expect(terrainSlopeDegrees(MOUNTAIN.x, MOUNTAIN.z)).toBeLessThan(4);
    for (let a = 0; a < 12; a++) {
      const x = MOUNTAIN.x + Math.cos((a * Math.PI) / 6) * MOUNTAIN.crater.floorRadius * 0.6;
      const z = MOUNTAIN.z + Math.sin((a * Math.PI) / 6) * MOUNTAIN.crater.floorRadius * 0.6;
      expect(Math.abs(terrainHeight(x, z) - floor)).toBeLessThan(0.1);
    }
  });

  it("can be walked up from every side, and down into the bowl", () => {
    let steepest = 0;
    let where = "";
    for (let x = MOUNTAIN.x - MOUNTAIN.radius; x <= MOUNTAIN.x + MOUNTAIN.radius; x += 0.5) {
      for (let z = MOUNTAIN.z - MOUNTAIN.radius; z <= MOUNTAIN.z + MOUNTAIN.radius; z += 0.5) {
        if (mountainDistance(x, z) > MOUNTAIN.radius || terrainHeight(x, z) < 0.3) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(36);
  });

  it("rises steadily: every step towards the top is a step up, until the rim", () => {
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      let previous = -Infinity;
      for (let d = MOUNTAIN.radius - 2; d >= MOUNTAIN.topRadius + 0.5; d -= 2) {
        const x = MOUNTAIN.x + Math.cos(angle) * d;
        const z = MOUNTAIN.z + Math.sin(angle) * d;
        // The north side dips to the sea; there the climb starts on the beach.
        if (!inland(x, z)) continue;
        const height = terrainHeight(x, z);
        expect(height, `angle ${a}, ${d} from the top`).toBeGreaterThan(previous - 0.05);
        previous = height;
      }
    }
  });

  it("keeps clear of the river, the lake and every clearing", () => {
    expect(riverDistance(MOUNTAIN.x, MOUNTAIN.z)).toBeGreaterThan(MOUNTAIN.radius + RIVER.halfWidth + RIVER.bank);
    expect(lakeDistance(MOUNTAIN.x, MOUNTAIN.z)).toBeGreaterThan(MOUNTAIN.radius + LAKE.radius + LAKE.bank);
    for (const station of Object.values(STATIONS)) {
      expect(mountainDistance(station.x, station.z), station.id).toBeGreaterThan(MOUNTAIN.radius + station.outer);
    }
  });

  it("has a trail that leads from its foot up to the rim", () => {
    const up = PATHS.find((path) => mountainDistance(path[path.length - 1].x, path[path.length - 1].z) < MOUNTAIN.topRadius + 1.5);
    expect(up).toBeDefined();
    const foot = up![0];
    expect(mountainDistance(foot.x, foot.z)).toBeGreaterThan(MOUNTAIN.radius - 2);
    let previous = -Infinity;
    for (const point of up!) {
      const height = terrainHeight(point.x, point.z);
      expect(height).toBeGreaterThan(previous);
      previous = height;
    }
  });
});

describe("the island around them", () => {
  it("gives every station flat, dry ground, well away from the water", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
      expect(riverDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + RIVER.halfWidth);
      expect(lakeDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + LAKE.radius);
      // Flat right across the middle, so a play mat lies level on it.
      for (let a = 0; a < 8; a++) {
        const x = station.x + Math.cos((a * Math.PI) / 4) * (station.inner - 0.3);
        const z = station.z + Math.sin((a * Math.PI) / 4) * (station.inner - 0.3);
        expect(Math.abs(terrainHeight(x, z) - station.height), `${station.id} edge ${a}`).toBeLessThan(0.12);
      }
    }
  });

  it("raises two little hills, both clear of the water and far lower than the mountain", () => {
    expect(HILLS.map((hill) => hill.id)).toEqual(["lookout-hill", "sunrise-hill"]);
    for (const hill of HILLS) {
      const top = terrainHeight(hill.x, hill.z);
      expect(top, hill.id).toBeGreaterThan(3.2);
      expect(top, hill.id).toBeLessThan(5.6);
      expect(riverDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + RIVER.halfWidth);
      expect(lakeDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + LAKE.radius);
      expect(mountainDistance(hill.x, hill.z), hill.id).toBeGreaterThan(MOUNTAIN.radius + hill.radius);
    }
  });

  it("leads a trail from the egg house to the edge of every friend's clearing and to the musical stones", () => {
    for (const station of Object.values(STATIONS)) {
      let nearest = Infinity;
      for (let a = 0; a < 48; a++) {
        const x = station.x + Math.cos((a * Math.PI) / 24) * station.inner;
        const z = station.z + Math.sin((a * Math.PI) / 24) * station.inner;
        nearest = Math.min(nearest, pathDistance(x, z));
      }
      expect(nearest, station.id).toBeLessThan(1.6);
    }
  });

  it("joins every trail to the others, so no trail starts nowhere", () => {
    const [main, ...others] = PATHS;
    const joined = new Set<number>([0]);
    // Keep adding trails that begin (or end) on one that is joined already.
    for (let pass = 0; pass < PATHS.length; pass++) {
      for (const [i, path] of others.entries()) {
        if (joined.has(i + 1)) continue;
        const ends = [path[0], path[path.length - 1]];
        const known = PATHS.filter((_, j) => joined.has(j));
        if (ends.some((end) => known.some((other) => other !== path && distanceToPath(other, end) < 1.2))) joined.add(i + 1);
      }
    }
    expect(main.length).toBeGreaterThan(3);
    expect(joined.size).toBe(PATHS.length);
  });

  it("keeps the trails on dry ground, except where a bridge carries them over the river", () => {
    for (const path of PATHS) {
      for (let i = 0; i < path.length - 1; i++) {
        for (let t = 0; t <= 1; t += 0.1) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          if (riverDistance(x, z) < RIVER.halfWidth + RIVER.bank + 0.3) continue;
          expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThan(0.9);
        }
      }
    }
  });
});

function distanceToPath(path: readonly { x: number; z: number }[], point: { x: number; z: number }): number {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(point.x - (a.x + dx * t), point.z - (a.z + dz * t)));
  }
  return best;
}
