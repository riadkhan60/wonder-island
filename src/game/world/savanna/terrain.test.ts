import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { HILLS, LAKE, PATHS, RIVER, STATIONS, TABLE_ROCK } from "./sites";
import {
  RIVER_CENTERLINE,
  coastRadius,
  lakeDistance,
  pathDistance,
  riverDistance,
  rockDistance,
  rockRise,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

/** True well inside the island, where the coast does not shape the ground yet. */
function inland(x: number, z: number): boolean {
  return Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.74;
}

/** Where Table Rock's ledge is, on the side facing `angle`. */
function onLedge(angle: number): { x: number; z: number } {
  return { x: TABLE_ROCK.x + Math.cos(angle) * TABLE_ROCK.ledge.radius, z: TABLE_ROCK.z + Math.sin(angle) * TABLE_ROCK.ledge.radius };
}

describe("the river", () => {
  it("starts in the watering hole and runs all the way out to sea in the south-west", () => {
    const start = RIVER_CENTERLINE[0];
    const end = RIVER_CENTERLINE[RIVER_CENTERLINE.length - 1];
    expect(lakeDistance(start.x, start.z)).toBeLessThan(1);
    expect(Math.hypot(end.x, end.z)).toBeGreaterThan(coastRadius(Math.atan2(end.z, end.x)) + 10);
    expect(end.x).toBeLessThan(0);
    expect(end.z).toBeGreaterThan(0);
  });

  it("is under water along its whole course, and shallow enough to wade through", () => {
    for (const p of RIVER_CENTERLINE) {
      if (!inland(p.x, p.z)) continue;
      const h = terrainHeight(p.x, p.z);
      expect(h, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(WORLD.seaLevel - 0.3);
      expect(h, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });

  it("is narrow: a few hops from one dry bank to the other", () => {
    for (let i = 4; i < RIVER_CENTERLINE.length - 4; i += 3) {
      const p = RIVER_CENTERLINE[i];
      if (!inland(p.x, p.z) || lakeDistance(p.x, p.z) < LAKE.radius + LAKE.bank + 2) continue;
      const next = RIVER_CENTERLINE[i + 1];
      const length = Math.hypot(next.x - p.x, next.z - p.z);
      const sideX = -(next.z - p.z) / length;
      const sideZ = (next.x - p.x) / length;
      let wet = 0;
      for (let s = -12; s <= 12; s += 0.25) {
        if (terrainHeight(p.x + sideX * s, p.z + sideZ * s) < WORLD.seaLevel) wet += 0.25;
      }
      expect(wet, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(2.5);
      expect(wet, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(7);
    }
  });

  it("has banks gentle enough to walk down, all along it", () => {
    let steepest = 0;
    let where = "";
    for (let x = -64; x <= 34; x += 0.5) {
      for (let z = -22; z <= 46; z += 0.5) {
        if (riverDistance(x, z) > RIVER.halfWidth + RIVER.bank || terrainHeight(x, z) < 0) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(32);
  });
});

describe("the watering hole", () => {
  it("is a wide, shallow pool that Milo can wade through", () => {
    const middle = terrainHeight(LAKE.x, LAKE.z);
    expect(middle).toBeLessThan(WORLD.seaLevel - 0.3);
    expect(middle).toBeGreaterThan(WORLD.deepWaterLimit);
    let wet = 0;
    for (let s = -LAKE.radius - 4; s <= LAKE.radius + 4; s += 0.5) {
      if (terrainHeight(LAKE.x + s, LAKE.z) < WORLD.seaLevel) wet += 0.5;
    }
    expect(wet).toBeGreaterThan(LAKE.radius * 1.2);
  });

  it("has dry land all the way round, except where the river leaves it", () => {
    let dry = 0;
    for (let a = 0; a < 36; a++) {
      const x = LAKE.x + Math.cos((a * Math.PI) / 18) * (LAKE.radius + LAKE.bank + 1);
      const z = LAKE.z + Math.sin((a * Math.PI) / 18) * (LAKE.radius + LAKE.bank + 1);
      if (terrainHeight(x, z) > 0.8) dry++;
    }
    expect(dry).toBeGreaterThanOrEqual(32);
  });
});

describe("Table Rock", () => {
  const top = terrainHeight(TABLE_ROCK.x, TABLE_ROCK.z);

  it("is by far the highest place on the island", () => {
    let highestElsewhere = -Infinity;
    for (let x = -80; x <= 80; x += 1.5) {
      for (let z = -80; z <= 80; z += 1.5) {
        if (rockDistance(x, z) > TABLE_ROCK.radius) highestElsewhere = Math.max(highestElsewhere, terrainHeight(x, z));
      }
    }
    expect(top).toBeGreaterThan(8);
    expect(top - highestElsewhere).toBeGreaterThan(3);
  });

  it("has a flat top, wide enough to play on", () => {
    expect(terrainSlopeDegrees(TABLE_ROCK.x, TABLE_ROCK.z)).toBeLessThan(2);
    for (let a = 0; a < 12; a++) {
      const x = TABLE_ROCK.x + Math.cos((a * Math.PI) / 6) * (TABLE_ROCK.topRadius - 0.5);
      const z = TABLE_ROCK.z + Math.sin((a * Math.PI) / 6) * (TABLE_ROCK.topRadius - 0.5);
      expect(Math.abs(terrainHeight(x, z) - top), `${a}`).toBeLessThan(0.12);
    }
  });

  it("has a ledge all the way round, half-way up, flat enough to stand on", () => {
    for (let a = 0; a < 16; a++) {
      const { x, z } = onLedge((a * Math.PI) / 8);
      expect(rockRise(x, z), `${a}`).toBeCloseTo(TABLE_ROCK.ledge.share, 2);
      expect(terrainSlopeDegrees(x, z, 0.3), `${a}`).toBeLessThan(8);
    }
  });

  it("can be walked up from every side", () => {
    let steepest = 0;
    let where = "";
    for (let x = TABLE_ROCK.x - TABLE_ROCK.radius; x <= TABLE_ROCK.x + TABLE_ROCK.radius; x += 0.5) {
      for (let z = TABLE_ROCK.z - TABLE_ROCK.radius; z <= TABLE_ROCK.z + TABLE_ROCK.radius; z += 0.5) {
        if (rockDistance(x, z) > TABLE_ROCK.radius || terrainHeight(x, z) < 0.3) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(36);
  });

  it("rises steadily: every step towards the top is a step up, or along the ledge", () => {
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      let previous = -Infinity;
      for (let d = TABLE_ROCK.radius - 2; d >= TABLE_ROCK.topRadius + 0.5; d -= 1) {
        const x = TABLE_ROCK.x + Math.cos(angle) * d;
        const z = TABLE_ROCK.z + Math.sin(angle) * d;
        if (!inland(x, z)) continue;
        const height = terrainHeight(x, z);
        expect(height, `angle ${a}, ${d} from the top`).toBeGreaterThan(previous - 0.05);
        previous = height;
      }
    }
  });

  it("keeps clear of the river, the watering hole and every clearing", () => {
    expect(riverDistance(TABLE_ROCK.x, TABLE_ROCK.z)).toBeGreaterThan(TABLE_ROCK.radius + RIVER.halfWidth + RIVER.bank);
    expect(lakeDistance(TABLE_ROCK.x, TABLE_ROCK.z)).toBeGreaterThan(TABLE_ROCK.radius + LAKE.radius + LAKE.bank);
    for (const station of Object.values(STATIONS)) {
      expect(rockDistance(station.x, station.z), station.id).toBeGreaterThan(TABLE_ROCK.radius + station.outer);
    }
  });

  it("has a trail that leads from its foot over the ledge to the top", () => {
    const up = PATHS.find((path) => rockDistance(path[path.length - 1].x, path[path.length - 1].z) < TABLE_ROCK.topRadius + 1);
    expect(up).toBeDefined();
    const foot = up![0];
    expect(rockDistance(foot.x, foot.z)).toBeGreaterThan(TABLE_ROCK.radius - 2);
    expect(up!.some((p) => Math.abs(rockDistance(p.x, p.z) - TABLE_ROCK.ledge.radius) < 0.5)).toBe(true);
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

  it("raises two little hills, both clear of the water and far lower than Table Rock", () => {
    expect(HILLS.map((hill) => hill.id)).toEqual(["lookout-hill", "sunrise-hill"]);
    for (const hill of HILLS) {
      const top = terrainHeight(hill.x, hill.z);
      expect(top, hill.id).toBeGreaterThan(3.2);
      expect(top, hill.id).toBeLessThan(5.6);
      expect(riverDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + RIVER.halfWidth);
      expect(lakeDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + LAKE.radius);
      expect(rockDistance(hill.x, hill.z), hill.id).toBeGreaterThan(TABLE_ROCK.radius + hill.radius);
    }
  });

  it("leads a trail from the grass hut to the edge of every friend's clearing and to the little drums", () => {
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

  it("lets Milo walk right round the watering hole on a trail, so the north can be reached without a bridge", () => {
    // Somewhere on a trail on every side of it: west, north, east and south-east.
    for (const angle of [Math.PI, -Math.PI / 2, 0, Math.PI / 4]) {
      let nearest = Infinity;
      for (let d = LAKE.radius + LAKE.bank; d < LAKE.radius + LAKE.bank + 16; d += 0.5) {
        nearest = Math.min(nearest, pathDistance(LAKE.x + Math.cos(angle) * d, LAKE.z + Math.sin(angle) * d));
      }
      expect(nearest, `angle ${angle.toFixed(2)}`).toBeLessThan(1.5);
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
