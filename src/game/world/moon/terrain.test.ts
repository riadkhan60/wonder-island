import { describe, expect, it } from "vitest";
import { jumpHeightIn } from "@/game/logic/locomotion";
import { GRAVITY, WORLD } from "./config";
import { BIG_CRATER, CRATER_FLOOR, CRATER_SKIRT, CRATERS, GATE, HILLS, PATHS, POOL, STATIONS } from "./sites";
import {
  BASE_HEIGHT,
  coastRadius,
  craterDistance,
  craterLift,
  crestHeight,
  dip,
  gateShare,
  pathDistance,
  poolDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

type Spot = { x: number; z: number };

/** True well inside the moon's land, where the coast does not shape the ground yet. */
function inland(x: number, z: number): boolean {
  return Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.78;
}

/** A point on the Big Crater's ring, `d` from its middle, at a turn round it (0 = east, a quarter turn = south). */
function onRing(d: number, angle: number): Spot {
  return { x: BIG_CRATER.x + Math.cos(angle) * d, z: BIG_CRATER.z + Math.sin(angle) * d };
}

const SOUTH = Math.PI / 2;
const MOON_JUMP = jumpHeightIn({ gravity: GRAVITY });

describe("the coast of the sea of stars", () => {
  it("is nearly round, like a moon should be", () => {
    let nearest = Infinity;
    let farthest = 0;
    for (let a = 0; a < 360; a++) {
      const r = coastRadius((a * Math.PI) / 180);
      nearest = Math.min(nearest, r);
      farthest = Math.max(farthest, r);
    }
    expect(nearest).toBeGreaterThan(WORLD.islandRadius - 4);
    expect(farthest).toBeLessThan(WORLD.islandRadius + 8);
    expect(farthest / nearest).toBeLessThan(1.14);
  });

  it("slopes gently down into the shallows all the way round, and then drops away", () => {
    for (let a = 0; a < 36; a++) {
      const angle = (a * Math.PI) / 18;
      const coast = coastRadius(angle);
      const at = (share: number) => terrainHeight(Math.cos(angle) * coast * share, Math.sin(angle) * coast * share);
      expect(at(0.999), `angle ${a}`).toBeLessThan(WORLD.seaLevel);
      expect(at(0.999), `angle ${a}`).toBeGreaterThan(WORLD.deepWaterLimit);
      expect(at(1.1), `angle ${a}`).toBeLessThan(WORLD.deepWaterLimit - 0.5);
    }
  });
});

describe("the Big Crater", () => {
  const floor = terrainHeight(BIG_CRATER.x, BIG_CRATER.z);

  it("has a wall that is by far the highest ground on the moon", () => {
    let highestElsewhere = -Infinity;
    for (let x = -90; x <= 90; x += 1.5) {
      for (let z = -92; z <= 92; z += 1.5) {
        if (craterDistance(x, z) > BIG_CRATER.footRadius) highestElsewhere = Math.max(highestElsewhere, terrainHeight(x, z));
      }
    }
    const crest = onRing(BIG_CRATER.crestRadius, -SOUTH);
    const top = terrainHeight(crest.x, crest.z);
    expect(top).toBeGreaterThan(5.7);
    expect(top - highestElsewhere).toBeGreaterThan(1);
  });

  it("has a flat floor inside, wide enough to play on, higher than the plain and far below the top of the wall", () => {
    expect(terrainSlopeDegrees(BIG_CRATER.x, BIG_CRATER.z)).toBeLessThan(2);
    for (let a = 0; a < 12; a++) {
      const p = onRing(BIG_CRATER.floorRadius - 0.5, (a * Math.PI) / 6);
      expect(Math.abs(terrainHeight(p.x, p.z) - floor), `${a}`).toBeLessThan(0.15);
    }
    expect(floor - BASE_HEIGHT).toBeCloseTo(BIG_CRATER.floorHeight, 1);
    const crest = onRing(BIG_CRATER.crestRadius, 0);
    expect(terrainHeight(crest.x, crest.z) - floor).toBeGreaterThan(2.2);
    expect(STATIONS.cosmo.inner).toBeLessThan(BIG_CRATER.floorRadius - 2);
  });

  it("is a ring: from the plain the ground climbs to the top of the wall, then drops to the floor", () => {
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      if (gateShare(onRing(10, angle).x, onRing(10, angle).z) > 0) continue;
      let previous = -Infinity;
      for (let d = BIG_CRATER.footRadius - 1; d >= BIG_CRATER.crestRadius; d -= 1) {
        const p = onRing(d, angle);
        if (!inland(p.x, p.z)) continue;
        const height = terrainHeight(p.x, p.z);
        expect(height, `outside, angle ${a}, ${d} out`).toBeGreaterThan(previous - 0.05);
        previous = height;
      }
      previous = Infinity;
      for (let d = BIG_CRATER.crestRadius; d >= BIG_CRATER.floorRadius; d -= 0.5) {
        const p = onRing(d, angle);
        const height = terrainHeight(p.x, p.z);
        expect(height, `inside, angle ${a}, ${d} out`).toBeLessThan(previous + 0.01);
        previous = height;
      }
    }
  });

  it("can be walked up and down on every side, inside and out", () => {
    let steepest = 0;
    let where = "";
    for (let x = BIG_CRATER.x - BIG_CRATER.footRadius; x <= BIG_CRATER.x + BIG_CRATER.footRadius; x += 0.5) {
      for (let z = BIG_CRATER.z - BIG_CRATER.footRadius; z <= BIG_CRATER.z + BIG_CRATER.footRadius; z += 0.5) {
        if (craterDistance(x, z) > BIG_CRATER.footRadius || terrainHeight(x, z) < 0.3) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(36);
  });

  it("is too tall to hop over, even on the moon: the way in is over the top, or through the gap", () => {
    expect(BIG_CRATER.wallHeight).toBeGreaterThan(MOON_JUMP + 0.8);
  });

  it("has a gap in its wall on the south side, where the trail walks in nearly level with the floor", () => {
    const gap = onRing(BIG_CRATER.crestRadius, SOUTH);
    expect(gateShare(gap.x, gap.z)).toBe(1);
    expect(crestHeight(gap.x, gap.z)).toBeCloseTo(BIG_CRATER.wallHeight * (1 - GATE.lowered), 5);
    const sill = terrainHeight(gap.x, gap.z);
    expect(sill - floor).toBeGreaterThan(0);
    expect(sill - floor).toBeLessThan(0.4);
    // The wall on either side of the gap stands much higher...
    for (const turn of [-0.9, 0.9]) {
      const beside = onRing(BIG_CRATER.crestRadius, SOUTH + turn);
      expect(terrainHeight(beside.x, beside.z) - sill, `${turn}`).toBeGreaterThan(2);
    }
    // ...and everywhere else it stands whole.
    for (const angle of [0, Math.PI, -SOUTH, -0.6, Math.PI + 0.6]) {
      const p = onRing(BIG_CRATER.crestRadius, angle);
      expect(gateShare(p.x, p.z), `${angle}`).toBe(0);
    }
    expect(pathDistance(gap.x, gap.z)).toBeLessThan(0.5);
  });

  it("is wide enough at the gap to walk through without climbing", () => {
    // Three steps either side of the trail the sill is still low.
    const gap = onRing(BIG_CRATER.crestRadius, SOUTH);
    for (const side of [-3, 3]) expect(terrainHeight(gap.x + side, gap.z) - terrainHeight(gap.x, gap.z), `${side}`).toBeLessThan(0.45);
  });

  it("lifts the ground nowhere outside its foot", () => {
    for (let a = 0; a < 16; a++) {
      const p = onRing(BIG_CRATER.footRadius + 0.01, (a * Math.PI) / 8);
      expect(craterLift(p.x, p.z)).toBe(0);
    }
  });

  it("keeps clear of the Star Pool, the hills and every clearing but Cosmo's", () => {
    expect(poolDistance(BIG_CRATER.x, BIG_CRATER.z)).toBeGreaterThan(BIG_CRATER.footRadius + POOL.radius + POOL.bank);
    for (const hill of HILLS) expect(craterDistance(hill.x, hill.z), hill.id).toBeGreaterThan(BIG_CRATER.footRadius + hill.radius * 0.5);
    for (const station of Object.values(STATIONS)) {
      if (station.id === "cosmo") continue;
      expect(craterDistance(station.x, station.z), station.id).toBeGreaterThan(BIG_CRATER.footRadius + station.outer);
    }
  });

  it("has a trail from the plain, through the gap, to the edge of Cosmo's clearing: uphill all the way to the gap", () => {
    const trail = PATHS[2];
    const end = trail[trail.length - 1];
    expect(Math.hypot(end.x - STATIONS.cosmo.x, end.z - STATIONS.cosmo.z)).toBeLessThan(STATIONS.cosmo.inner + 0.5);
    const foot = trail.findIndex((p) => craterDistance(p.x, p.z) <= BIG_CRATER.footRadius + 0.01);
    expect(foot).toBeGreaterThan(0);
    let previous = -Infinity;
    for (const point of trail.slice(foot)) {
      if (craterDistance(point.x, point.z) < BIG_CRATER.crestRadius - 0.01) break;
      const height = terrainHeight(point.x, point.z);
      expect(height, `${point.x},${point.z}`).toBeGreaterThan(previous);
      previous = height;
    }
  });
});

describe("the little craters", () => {
  it("dots nine over the moon, each with a name of its own", () => {
    expect(CRATERS).toHaveLength(9);
    expect(new Set(CRATERS.map((c) => c.id)).size).toBe(9);
  });

  it("makes each a round dip with a flat floor and a low rim all the way round", () => {
    for (const c of CRATERS) {
      const floor = terrainHeight(c.x, c.z);
      for (let a = 0; a < 8; a++) {
        const cos = Math.cos((a * Math.PI) / 4);
        const sin = Math.sin((a * Math.PI) / 4);
        const rim = terrainHeight(c.x + cos * c.radius, c.z + sin * c.radius);
        const outside = terrainHeight(c.x + cos * c.radius * CRATER_SKIRT, c.z + sin * c.radius * CRATER_SKIRT);
        expect(rim - floor, `${c.id} rim ${a}`).toBeGreaterThan(c.depth + c.rim - 0.7);
        expect(rim - outside, `${c.id} outside ${a}`).toBeGreaterThan(-0.35);
        // The flat floor.
        const inner = terrainHeight(c.x + cos * c.radius * CRATER_FLOOR * 0.9, c.z + sin * c.radius * CRATER_FLOOR * 0.9);
        expect(Math.abs(inner - floor), `${c.id} floor ${a}`).toBeLessThan(0.15);
      }
    }
  });

  it("shapes one exactly: down by its depth in the middle, up by its rim at its edge, and nothing outside its skirt", () => {
    const c = CRATERS[0];
    expect(dip(c, c.x, c.z)).toBeCloseTo(-c.depth, 6);
    expect(dip(c, c.x + c.radius, c.z)).toBeCloseTo(c.rim, 6);
    expect(dip(c, c.x, c.z + c.radius * CRATER_SKIRT)).toBeCloseTo(0, 6);
    expect(dip(c, c.x, c.z + c.radius * CRATER_SKIRT + 0.01)).toBe(0);
    expect(dip(c, c.x + 40, c.z)).toBe(0);
  });

  it("keeps every floor dry: no little crater fills with the sea of stars", () => {
    for (const c of CRATERS) expect(terrainHeight(c.x, c.z), c.id).toBeGreaterThan(0.4);
  });

  it("is easy to walk down into and out of again", () => {
    for (const c of CRATERS) {
      let steepest = 0;
      for (let r = 0; r <= c.radius * CRATER_SKIRT; r += 0.25) {
        for (let a = 0; a < 12; a++) {
          steepest = Math.max(steepest, terrainSlopeDegrees(c.x + Math.cos((a * Math.PI) / 6) * r, c.z + Math.sin((a * Math.PI) / 6) * r));
        }
      }
      expect(steepest, c.id).toBeLessThan(31);
    }
  });

  it("keeps them apart from one another, off the trails and clear of every clearing, hill, the Big Crater and the pool", () => {
    for (const [i, c] of CRATERS.entries()) {
      const skirt = c.radius * CRATER_SKIRT;
      for (const other of CRATERS.slice(i + 1)) {
        expect(Math.hypot(c.x - other.x, c.z - other.z), `${c.id} vs ${other.id}`).toBeGreaterThan(skirt + other.radius * CRATER_SKIRT);
      }
      expect(pathDistance(c.x, c.z), c.id).toBeGreaterThan(c.radius + 1.5);
      for (const station of Object.values(STATIONS)) {
        expect(Math.hypot(c.x - station.x, c.z - station.z), `${c.id} vs ${station.id}`).toBeGreaterThan(c.radius + station.outer);
      }
      for (const hill of HILLS) expect(Math.hypot(c.x - hill.x, c.z - hill.z), `${c.id} vs ${hill.id}`).toBeGreaterThan(skirt + hill.radius);
      expect(craterDistance(c.x, c.z), c.id).toBeGreaterThan(BIG_CRATER.footRadius + c.radius);
      expect(poolDistance(c.x, c.z), c.id).toBeGreaterThan(POOL.radius + POOL.bank + skirt);
      // Inland, where the shore does not tip them over.
      expect(inland(c.x, c.z), c.id).toBe(true);
    }
  });
});

describe("the Star Pool", () => {
  it("is a wide, shallow pool that Milo can wade through", () => {
    const middle = terrainHeight(POOL.x, POOL.z);
    expect(middle).toBeLessThan(WORLD.seaLevel - 0.3);
    expect(middle).toBeGreaterThan(WORLD.deepWaterLimit);
    let wet = 0;
    for (let s = -POOL.radius - 4; s <= POOL.radius + 4; s += 0.5) {
      if (terrainHeight(POOL.x + s, POOL.z) < WORLD.seaLevel) wet += 0.5;
    }
    expect(wet).toBeGreaterThan(POOL.radius * 1.2);
  });

  it("has dry land all the way round", () => {
    for (let a = 0; a < 36; a++) {
      const x = POOL.x + Math.cos((a * Math.PI) / 18) * (POOL.radius + POOL.bank + 1);
      const z = POOL.z + Math.sin((a * Math.PI) / 18) * (POOL.radius + POOL.bank + 1);
      expect(terrainHeight(x, z), `${a}`).toBeGreaterThan(0.8);
    }
  });

  it("has gentle banks to wade in from, all the way round", () => {
    let steepest = 0;
    let where = "";
    const reach = POOL.radius + POOL.bank + 1;
    for (let x = POOL.x - reach; x <= POOL.x + reach; x += 0.5) {
      for (let z = POOL.z - reach; z <= POOL.z + reach; z += 0.5) {
        if (poolDistance(x, z) > reach || terrainHeight(x, z) < WORLD.seaLevel - 0.2) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(30);
  });

  it("has a trail along its west bank, on dry ground", () => {
    let nearest = Infinity;
    for (let d = POOL.radius; d < POOL.radius + POOL.bank + 6; d += 0.5) nearest = Math.min(nearest, pathDistance(POOL.x - d, POOL.z));
    expect(nearest).toBeLessThan(1.5);
  });
});

describe("the moon around them", () => {
  it("gives every station flat, dry ground, well away from the pool", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
      expect(poolDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + POOL.radius);
      // Flat right across the middle, so a play mat lies level on it.
      for (let a = 0; a < 8; a++) {
        const x = station.x + Math.cos((a * Math.PI) / 4) * (station.inner - 0.3);
        const z = station.z + Math.sin((a * Math.PI) / 4) * (station.inner - 0.3);
        expect(Math.abs(terrainHeight(x, z) - station.height), `${station.id} edge ${a}`).toBeLessThan(0.12);
      }
    }
  });

  it("raises two hills: Flag Hill in the middle of the moon, and a smaller one near the rocket", () => {
    expect(HILLS.map((hill) => hill.id)).toEqual(["flag-hill", "earthrise-hill"]);
    const [flag, earthrise] = HILLS;
    expect(Math.hypot(flag.x, flag.z)).toBeLessThan(12);
    expect(terrainHeight(flag.x, flag.z)).toBeGreaterThan(4);
    expect(terrainHeight(flag.x, flag.z)).toBeLessThan(5.2);
    expect(terrainHeight(earthrise.x, earthrise.z)).toBeGreaterThan(3.2);
    expect(terrainHeight(earthrise.x, earthrise.z)).toBeLessThan(terrainHeight(flag.x, flag.z));
    for (const hill of HILLS) {
      expect(poolDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + POOL.radius + POOL.bank);
      for (const station of Object.values(STATIONS)) {
        expect(Math.hypot(hill.x - station.x, hill.z - station.z), `${hill.id} vs ${station.id}`).toBeGreaterThan(hill.radius + station.inner);
      }
    }
  });

  it("leads a trail right up Flag Hill, to the flag", () => {
    const up = PATHS[1];
    const top = up[up.length - 1];
    expect(Math.hypot(top.x - HILLS[0].x, top.z - HILLS[0].z)).toBeLessThan(0.01);
    let previous = -Infinity;
    for (const point of up.slice(1)) {
      const height = terrainHeight(point.x, point.z);
      expect(height, `${point.x},${point.z}`).toBeGreaterThan(previous);
      previous = height;
    }
  });

  it("leads a trail to the edge of every friend's clearing, to the singing crystals and to the rocket", () => {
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

  it("joins every trail to the others, end to trail or across a friend's clearing", () => {
    const stations = Object.values(STATIONS);
    /** The clearing a trail's end opens onto, if any: crossing it leads on to every trail that reaches it. */
    const clearingAt = (p: Spot) => stations.find((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.inner + 1)?.id;
    const reaches = (path: readonly Spot[], id: string) => [path[0], path[path.length - 1]].some((end) => clearingAt(end) === id);
    const joined = new Set<number>([0]);
    for (let pass = 0; pass < PATHS.length; pass++) {
      for (const [i, path] of PATHS.entries()) {
        if (joined.has(i)) continue;
        const known = PATHS.filter((_, j) => joined.has(j));
        const ends = [path[0], path[path.length - 1]];
        const byTrail = ends.some((end) => known.some((other) => distanceToPath(other, end) < 1.2));
        const byClearing = ends.some((end) => {
          const id = clearingAt(end);
          return id !== undefined && known.some((other) => reaches(other, id));
        });
        if (byTrail || byClearing) joined.add(i);
      }
    }
    expect(PATHS[0].length).toBeGreaterThan(3);
    expect([...joined].sort((a, b) => a - b)).toEqual(PATHS.map((_, i) => i));
  });

  it("keeps the trails on dry ground, out of every little crater and the pool", () => {
    for (const path of PATHS) {
      for (let i = 0; i < path.length - 1; i++) {
        for (let t = 0; t <= 1; t += 0.1) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThan(0.9);
          for (const c of CRATERS) expect(Math.hypot(x - c.x, z - c.z), `${x.toFixed(1)},${z.toFixed(1)} vs ${c.id}`).toBeGreaterThan(c.radius);
        }
      }
    }
  });

  it("keeps the trails gentle: only the way up Flag Hill and the way into the Big Crater climb", () => {
    for (const [index, path] of PATHS.entries()) {
      let steepest = 0;
      for (let i = 0; i < path.length - 1; i++) {
        for (let t = 0; t <= 1; t += 0.1) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
        }
      }
      expect(steepest, `trail ${index}`).toBeLessThan(index === 1 ? 31 : index === 2 ? 16 : 9);
    }
  });
});

function distanceToPath(path: readonly Spot[], point: Spot): number {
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
