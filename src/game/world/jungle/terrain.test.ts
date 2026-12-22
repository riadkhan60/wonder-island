import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { WORLD } from "./config";
import { HILLS, PATHS, PLATEAU, POOL, RIVER, SKY_POOL, STATIONS } from "./sites";
import {
  BASE_HEIGHT,
  RIVER_CENTERLINE,
  coastRadius,
  pathDistance,
  plateauDistance,
  plateauRun,
  poolDistance,
  riverDistance,
  skyPoolDistance,
  terrainHeight,
  terrainSlopeDegrees,
} from "./terrain";

/** True well inside the island, where the coast does not shape the ground yet. */
function inland(x: number, z: number): boolean {
  return Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.74;
}

/** The trail behind the waterfall, along the foot of the cliff. */
const WALKWAY = PATHS[2];
const JUMP_HEIGHT = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);

describe("the river", () => {
  it("starts in the plunge pool and runs all the way out to sea in the south-east", () => {
    const start = RIVER_CENTERLINE[0];
    const end = RIVER_CENTERLINE[RIVER_CENTERLINE.length - 1];
    expect(poolDistance(start.x, start.z)).toBeLessThan(1);
    expect(Math.hypot(end.x, end.z)).toBeGreaterThan(coastRadius(Math.atan2(end.z, end.x)) + 10);
    expect(end.x).toBeGreaterThan(0);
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
      if (!inland(p.x, p.z) || poolDistance(p.x, p.z) < POOL.radius + POOL.bank + 2) continue;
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
    for (let x = -4; x <= 70; x += 0.5) {
      for (let z = -16; z <= 44; z += 0.5) {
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

describe("the plunge pool", () => {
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

  it("has dry land all the way round, except where the river leaves it", () => {
    let dry = 0;
    for (let a = 0; a < 36; a++) {
      const x = POOL.x + Math.cos((a * Math.PI) / 18) * (POOL.radius + POOL.bank + 1);
      const z = POOL.z + Math.sin((a * Math.PI) / 18) * (POOL.radius + POOL.bank + 1);
      if (terrainHeight(x, z) > 0.8) dry++;
    }
    expect(dry).toBeGreaterThanOrEqual(32);
  });

  it("has gentle banks to wade in from, and a steeper one under the falls that Milo can still climb out on", () => {
    const steepest = { gentle: 0, falls: 0 };
    const where = { gentle: "", falls: "" };
    const reach = POOL.radius + POOL.bank + 1;
    for (let x = POOL.x - reach; x <= POOL.x + reach; x += 0.5) {
      for (let z = POOL.z - reach; z <= POOL.z + reach; z += 0.5) {
        const d = poolDistance(x, z);
        // The face of the cliff begins just behind the path under the falls.
        if (d > reach || plateauDistance(x, z) < PLATEAU.topRadius + PLATEAU.faceRun) continue;
        if (terrainHeight(x, z) < WORLD.seaLevel - 0.2) continue;
        const side = (POOL.z - z) / d > 0.5 ? "falls" : "gentle";
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest[side]) {
          steepest[side] = slope;
          where[side] = `${x},${z}`;
        }
      }
    }
    expect(steepest.gentle, `steepest at ${where.gentle}`).toBeLessThan(30);
    expect(steepest.falls, `steepest at ${where.falls}`).toBeLessThan(34);
  });
});

describe("Falls Plateau", () => {
  const top = terrainHeight(PLATEAU.x, PLATEAU.z);

  it("is by far the highest place on the island", () => {
    let highestElsewhere = -Infinity;
    for (let x = -85; x <= 85; x += 1.5) {
      for (let z = -90; z <= 85; z += 1.5) {
        if (plateauDistance(x, z) > PLATEAU.topRadius + PLATEAU.run) highestElsewhere = Math.max(highestElsewhere, terrainHeight(x, z));
      }
    }
    expect(top).toBeGreaterThan(8);
    expect(top - highestElsewhere).toBeGreaterThan(3);
  });

  it("has a flat top, wide enough to play on, with Toby's clearing on it", () => {
    expect(terrainSlopeDegrees(PLATEAU.x, PLATEAU.z)).toBeLessThan(2);
    for (let a = 0; a < 12; a++) {
      const x = PLATEAU.x + Math.cos((a * Math.PI) / 6) * (PLATEAU.topRadius - 0.5);
      const z = PLATEAU.z + Math.sin((a * Math.PI) / 6) * (PLATEAU.topRadius - 0.5);
      if (skyPoolDistance(x, z) < SKY_POOL.radius + 1.5) continue;
      expect(Math.abs(terrainHeight(x, z) - top), `${a}`).toBeLessThan(0.15);
    }
    expect(plateauDistance(STATIONS.toby.x, STATIONS.toby.z) + STATIONS.toby.inner).toBeLessThan(PLATEAU.topRadius);
  });

  it("can be walked up from every side, even the steep face under the falls", () => {
    let steepest = 0;
    let where = "";
    const reach = PLATEAU.topRadius + PLATEAU.run;
    for (let x = PLATEAU.x - reach; x <= PLATEAU.x + reach; x += 0.5) {
      for (let z = PLATEAU.z - reach; z <= PLATEAU.z + reach; z += 0.5) {
        if (plateauDistance(x, z) > reach || terrainHeight(x, z) < 0.3) continue;
        const slope = terrainSlopeDegrees(x, z);
        if (slope > steepest) {
          steepest = slope;
          where = `${x},${z}`;
        }
      }
    }
    expect(steepest, `steepest at ${where}`).toBeLessThan(38);
  });

  it("rises steadily: every step towards the top is a step up", () => {
    for (let a = 0; a < 16; a++) {
      const angle = (a * Math.PI) / 8;
      let previous = -Infinity;
      const foot = PLATEAU.topRadius + plateauRun(PLATEAU.x + Math.cos(angle) * 20, PLATEAU.z + Math.sin(angle) * 20);
      for (let d = foot - 1; d >= PLATEAU.topRadius + 0.5; d -= 1) {
        const x = PLATEAU.x + Math.cos(angle) * d;
        const z = PLATEAU.z + Math.sin(angle) * d;
        if (!inland(x, z) && Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) * 0.8) continue;
        const height = terrainHeight(x, z);
        expect(height, `angle ${a}, ${d} from the middle`).toBeGreaterThan(previous - 0.05);
        previous = height;
      }
    }
  });

  it("drops steeply on the south, where the waterfall leaps off it", () => {
    const rim = { x: PLATEAU.x, z: PLATEAU.z + PLATEAU.topRadius };
    const below = WALKWAY[2];
    expect(terrainHeight(rim.x, rim.z) - terrainHeight(below.x, below.z)).toBeGreaterThan(6.5);
    expect(below.z - rim.z).toBeLessThan(14);
    // The other sides take far longer to come down.
    expect(PLATEAU.run).toBeGreaterThan(PLATEAU.faceRun + 4);
  });

  it("keeps clear of the river, the plunge pool and every clearing but Toby's", () => {
    const reach = PLATEAU.topRadius + PLATEAU.run;
    expect(riverDistance(PLATEAU.x, PLATEAU.z)).toBeGreaterThan(PLATEAU.topRadius + PLATEAU.faceRun + RIVER.halfWidth);
    expect(poolDistance(PLATEAU.x, PLATEAU.z)).toBeGreaterThan(PLATEAU.topRadius + PLATEAU.faceRun + POOL.radius);
    for (const station of Object.values(STATIONS)) {
      if (station.id === "toby") continue;
      expect(plateauDistance(station.x, station.z), station.id).toBeGreaterThan(reach + station.outer);
    }
  });

  it("has a trail up each side, from an end of the path behind the waterfall to Toby", () => {
    for (const [up, start] of [
      [PATHS[3], WALKWAY[0]],
      [PATHS[4], WALKWAY[WALKWAY.length - 1]],
    ] as const) {
      const foot = up[0];
      const end = up[up.length - 1];
      expect(Math.hypot(foot.x - start.x, foot.z - start.z)).toBeLessThan(0.01);
      expect(Math.hypot(end.x - STATIONS.toby.x, end.z - STATIONS.toby.z)).toBeLessThan(STATIONS.toby.inner + 0.5);
      // After the first bend, every turn of the trail is higher than the one before.
      let previous = -Infinity;
      for (const point of up.slice(1)) {
        const height = terrainHeight(point.x, point.z);
        expect(height, `${point.x},${point.z}`).toBeGreaterThan(previous);
        previous = height;
      }
      expect(previous - terrainHeight(foot.x, foot.z)).toBeGreaterThan(PLATEAU.height - 0.5);
    }
  });
});

describe("the sky pool on top of the plateau", () => {
  it("sits in a shallow dip near the south rim, wholly on the flat top", () => {
    expect(plateauDistance(SKY_POOL.x, SKY_POOL.z) + SKY_POOL.radius).toBeLessThan(PLATEAU.topRadius - 0.5);
    expect(SKY_POOL.z).toBeGreaterThan(PLATEAU.z);
    const rim = terrainHeight(SKY_POOL.x - SKY_POOL.radius - 1.5, SKY_POOL.z);
    const bottom = terrainHeight(SKY_POOL.x, SKY_POOL.z);
    expect(rim - bottom).toBeGreaterThan(SKY_POOL.depth - 0.15);
    expect(rim - bottom).toBeLessThan(SKY_POOL.depth + 0.15);
  });

  it("is easy to step down into and out of again", () => {
    for (let r = 0; r <= SKY_POOL.radius + 1.5; r += 0.25) {
      for (let a = 0; a < 8; a++) {
        const x = SKY_POOL.x + Math.cos((a * Math.PI) / 4) * r;
        const z = SKY_POOL.z + Math.sin((a * Math.PI) / 4) * r;
        expect(terrainSlopeDegrees(x, z, 0.3), `${r} out, ${a}`).toBeLessThan(25);
      }
    }
  });
});

describe("the path behind the waterfall", () => {
  it("is level from end to end, at the height of the jungle floor", () => {
    for (let i = 0; i < WALKWAY.length - 1; i++) {
      for (let t = 0; t <= 1; t += 0.125) {
        const x = WALKWAY[i].x + (WALKWAY[i + 1].x - WALKWAY[i].x) * t;
        const z = WALKWAY[i].z + (WALKWAY[i + 1].z - WALKWAY[i].z) * t;
        expect(Math.abs(terrainHeight(x, z) - BASE_HEIGHT), `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(0.15);
        expect(terrainSlopeDegrees(x, z, 0.3), `${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(6);
      }
    }
  });

  it("runs between the foot of the cliff and the edge of the pool", () => {
    for (const p of WALKWAY.slice(1, -1)) {
      // The cliff rises right behind it: six steps back, the ground is already higher than Milo can jump...
      expect(terrainHeight(p.x, p.z - 6), `${p.x}`).toBeGreaterThan(BASE_HEIGHT + JUMP_HEIGHT);
      // ...and the water is a few steps in front.
      let water = Infinity;
      for (let s = 0; s <= 8; s += 0.25) {
        if (terrainHeight(p.x, p.z + s) < WORLD.seaLevel) {
          water = s;
          break;
        }
      }
      // The pool is round and the path straight, so the water is furthest from the path's ends.
      expect(water, `${p.x}`).toBeGreaterThan(3);
      expect(water, `${p.x}`).toBeLessThan(Math.abs(p.x) < 1 ? 6.5 : 8);
    }
  });

  it("is wide enough to walk along without slipping off", () => {
    for (const p of WALKWAY.slice(1, -1)) {
      for (const s of [-1, 1]) expect(Math.abs(terrainHeight(p.x, p.z + s) - BASE_HEIGHT), `${p.x} ${s}`).toBeLessThan(0.3);
    }
  });
});

describe("the island around them", () => {
  it("gives every station flat, dry ground, well away from the water", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
      expect(riverDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + RIVER.halfWidth);
      expect(poolDistance(station.x, station.z), station.id).toBeGreaterThan(station.outer + POOL.radius);
      // Flat right across the middle, so a play mat lies level on it.
      for (let a = 0; a < 8; a++) {
        const x = station.x + Math.cos((a * Math.PI) / 4) * (station.inner - 0.3);
        const z = station.z + Math.sin((a * Math.PI) / 4) * (station.inner - 0.3);
        expect(Math.abs(terrainHeight(x, z) - station.height), `${station.id} edge ${a}`).toBeLessThan(0.12);
      }
    }
  });

  it("raises two little hills, both clear of the water and far lower than the plateau", () => {
    expect(HILLS.map((hill) => hill.id)).toEqual(["lookout-hill", "sunrise-hill"]);
    for (const hill of HILLS) {
      const top = terrainHeight(hill.x, hill.z);
      expect(top, hill.id).toBeGreaterThan(3.2);
      expect(top, hill.id).toBeLessThan(5.6);
      expect(riverDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + RIVER.halfWidth);
      expect(poolDistance(hill.x, hill.z), hill.id).toBeGreaterThan(hill.radius + POOL.radius);
      expect(plateauDistance(hill.x, hill.z), hill.id).toBeGreaterThan(PLATEAU.topRadius + PLATEAU.run + hill.radius);
    }
  });

  it("leads a trail to the edge of every friend's clearing, to the singing logs and to the hut", () => {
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
    const clearingAt = (p: { x: number; z: number }) =>
      stations.find((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.inner + 1)?.id;
    const reaches = (path: readonly { x: number; z: number }[], id: string) =>
      [path[0], path[path.length - 1]].some((end) => clearingAt(end) === id);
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

  it("keeps the trails on dry ground, except where a rope bridge carries them over the river", () => {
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

  it("lets Milo walk right round the plunge pool on a trail: west, north behind the falls, and east", () => {
    for (const angle of [Math.PI, -Math.PI / 2, -Math.PI / 4, Math.PI / 2]) {
      let nearest = Infinity;
      for (let d = POOL.radius; d < POOL.radius + POOL.bank + 16; d += 0.5) {
        nearest = Math.min(nearest, pathDistance(POOL.x + Math.cos(angle) * d, POOL.z + Math.sin(angle) * d));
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
