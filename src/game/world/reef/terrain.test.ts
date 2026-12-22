import { describe, expect, it } from "vitest";
import { jumpHeightIn } from "@/game/logic/locomotion";
import { GRAVITY, SWIM, WORLD } from "./config";
import { HILLS, KELP_FOREST, PATHS, RIDGE, SHIP_BED, STATIONS } from "./sites";
import { BASE_HEIGHT, coastRadius, pathDistance, ridgeDistance, ridgeLift, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

const REEF_JUMP = jumpHeightIn({ gravity: GRAVITY, swim: SWIM });

/** Every clearing on the reef: the friends', the singing shells', the submarine's and the wide bed the ship lies on. */
const CLEARINGS = [...Object.values(STATIONS), SHIP_BED];

/** Points along the top of the coral ridge, a step apart. */
function alongCrest(): Spot[] {
  const points: Spot[] = [];
  for (let i = 0; i < RIDGE.line.length - 1; i++) {
    const a = RIDGE.line[i];
    const b = RIDGE.line[i + 1];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
    for (let s = 0; s <= steps; s++) points.push({ x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps });
  }
  return points;
}

/** Walks every trail a little at a time. */
function alongTrail(path: readonly Spot[], visit: (x: number, z: number) => void): void {
  for (let i = 0; i < path.length - 1; i++) {
    for (let t = 0; t <= 1; t += 0.1) visit(path[i].x + (path[i + 1].x - path[i].x) * t, path[i].z + (path[i + 1].z - path[i].z) * t);
  }
}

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

describe("the edge of the reef", () => {
  it("is a wobbly round shape that reaches furthest out in the north-west, behind the coral ridge", () => {
    let nearest = Infinity;
    let farthest = 0;
    let farthestAt = 0;
    for (let a = 0; a < 360; a++) {
      const r = coastRadius((a * Math.PI) / 180);
      nearest = Math.min(nearest, r);
      if (r > farthest) {
        farthest = r;
        farthestAt = a;
      }
    }
    expect(nearest).toBeGreaterThan(WORLD.islandRadius - 7);
    expect(farthest).toBeLessThan(WORLD.islandRadius + 10);
    // North is -z and west is -x: the north-west lies between a half turn and three quarters of one.
    expect(farthestAt).toBeGreaterThan(195);
    expect(farthestAt).toBeLessThan(255);
    // The whole reef, and a wide strip of deep water round it, fits on the ground that is drawn.
    expect(farthest).toBeLessThan(WORLD.size / 2 - 15);
  });

  it("slopes down to the drop-off all the way round, and then falls away into the deep", () => {
    for (let a = 0; a < 36; a++) {
      const angle = (a * Math.PI) / 18;
      const coast = coastRadius(angle);
      const at = (share: number) => terrainHeight(Math.cos(angle) * coast * share, Math.sin(angle) * coast * share);
      expect(at(0.999), `angle ${a}`).toBeLessThan(WORLD.seaLevel);
      expect(at(1.1), `angle ${a}`).toBeLessThan(-1.2);
      expect(at(1.6), `angle ${a}`).toBeLessThan(-3.5);
    }
  });

  it("stops Milo on the sand, before the blue of the deep begins", () => {
    // Everywhere else the sea is something to wade into. Here the deep is a haze that the sand
    // slopes down into, and Milo turns back while his feet are still above it.
    expect(WORLD.deepWaterLimit).toBeGreaterThan(WORLD.seaLevel + 0.2);
    expect(WORLD.deepWaterLimit).toBeLessThan(BASE_HEIGHT - 1);
  });
});

describe("the water above", () => {
  it("leaves deep water over even the highest ground: room for a jump and a good swim on top of it", () => {
    let highest = -Infinity;
    for (let x = -95; x <= 95; x += 1.5) {
      for (let z = -95; z <= 95; z += 1.5) highest = Math.max(highest, terrainHeight(x, z));
    }
    expect(SWIM.ceiling - highest).toBeGreaterThan(REEF_JUMP + 3.5);
    expect(SWIM.ceiling - BASE_HEIGHT).toBeLessThan(14);
  });

  it("pulls gently, so a jump off the sand is slow and floaty", () => {
    expect(GRAVITY).toBe(0.5);
    expect(REEF_JUMP / jumpHeightIn({})).toBeCloseTo(2, 5);
  });
});

describe("the coral ridge", () => {
  const crest = alongCrest();

  it("is by far the highest ground on the reef", () => {
    const lowestOnCrest = Math.min(...crest.map((p) => terrainHeight(p.x, p.z)));
    expect(lowestOnCrest).toBeGreaterThan(BASE_HEIGHT + RIDGE.height - 1);
    let highestElsewhere = -Infinity;
    for (let x = -90; x <= 90; x += 2) {
      for (let z = -90; z <= 90; z += 2) {
        if (ridgeDistance(x, z) < RIDGE.footWidth) continue;
        highestElsewhere = Math.max(highestElsewhere, terrainHeight(x, z));
      }
    }
    expect(highestElsewhere).toBeLessThan(lowestOnCrest - 0.3);
  });

  it("is a long curve round the north-west of the reef, well back from the edge", () => {
    expect(RIDGE.line.length).toBeGreaterThanOrEqual(4);
    for (const p of RIDGE.line) {
      expect(p.x).toBeLessThan(-15);
      expect(p.z).toBeLessThan(-15);
      expect(Math.hypot(p.x, p.z) / coastRadius(Math.atan2(p.z, p.x))).toBeLessThan(0.76);
    }
    const first = RIDGE.line[0];
    const last = RIDGE.line[RIDGE.line.length - 1];
    expect(Math.hypot(first.x - last.x, first.z - last.z)).toBeGreaterThan(40);
  });

  it("can be walked up and down on both sides, and along its top", () => {
    for (const p of crest) {
      for (let dx = -RIDGE.footWidth; dx <= RIDGE.footWidth; dx += 1) {
        for (let dz = -RIDGE.footWidth; dz <= RIDGE.footWidth; dz += 3) {
          expect(terrainSlopeDegrees(p.x + dx, p.z + dz), `${(p.x + dx).toFixed(1)},${(p.z + dz).toFixed(1)}`).toBeLessThan(36);
        }
      }
    }
  });

  it("lifts the ground nowhere outside its foot, and by its full height along its top", () => {
    for (let x = -90; x <= 90; x += 3) {
      for (let z = -90; z <= 90; z += 3) {
        const lift = ridgeLift(x, z);
        if (ridgeDistance(x, z) >= RIDGE.footWidth) expect(lift, `${x},${z}`).toBe(0);
        else expect(lift, `${x},${z}`).toBeGreaterThanOrEqual(0);
      }
    }
    for (const p of crest) expect(ridgeLift(p.x, p.z)).toBeCloseTo(RIDGE.height, 5);
  });

  it("keeps clear of every clearing and of the kelp forest's middle", () => {
    for (const clearing of CLEARINGS) {
      expect(ridgeDistance(clearing.x, clearing.z), clearing.id).toBeGreaterThan(RIDGE.footWidth + clearing.outer);
    }
    expect(ridgeDistance(KELP_FOREST.x, KELP_FOREST.z)).toBeGreaterThan(RIDGE.footWidth + KELP_FOREST.clearing);
  });

  it("has a trail that climbs it from Opal's garden, uphill all the way to the top", () => {
    const up = PATHS[PATHS.length - 1];
    const top = up[up.length - 1];
    expect(ridgeDistance(top.x, top.z)).toBeLessThan(0.5);
    expect(Math.hypot(up[0].x - STATIONS.opal.x, up[0].z - STATIONS.opal.z)).toBeLessThan(STATIONS.opal.inner + 1);
    let previous = -Infinity;
    for (const point of up.slice(1)) {
      const height = terrainHeight(point.x, point.z);
      expect(height, `${point.x},${point.z}`).toBeGreaterThan(previous);
      previous = height;
    }
  });
});

describe("the sand the ship lies on", () => {
  it("is flat and wide, in the middle of the reef, so the whole ship rests level", () => {
    expect(Math.hypot(SHIP_BED.x, SHIP_BED.z)).toBeLessThan(16);
    expect(SHIP_BED.inner).toBeGreaterThanOrEqual(11);
    for (let a = 0; a < 16; a++) {
      for (const share of [0.3, 0.7, 0.97]) {
        const x = SHIP_BED.x + Math.cos((a * Math.PI) / 8) * SHIP_BED.inner * share;
        const z = SHIP_BED.z + Math.sin((a * Math.PI) / 8) * SHIP_BED.inner * share;
        expect(Math.abs(terrainHeight(x, z) - SHIP_BED.height), `turn ${a} at ${share}`).toBeLessThan(0.08);
      }
    }
  });
});

describe("the reef around them", () => {
  it("gives every station flat ground, well above the deep", () => {
    for (const station of Object.values(STATIONS)) {
      expect(terrainHeight(station.x, station.z), station.id).toBeGreaterThan(1.2);
      expect(terrainSlopeDegrees(station.x, station.z), station.id).toBeLessThan(6);
      // Flat right across the middle, so a play mat lies level on it.
      for (let a = 0; a < 8; a++) {
        const x = station.x + Math.cos((a * Math.PI) / 4) * (station.inner - 0.3);
        const z = station.z + Math.sin((a * Math.PI) / 4) * (station.inner - 0.3);
        expect(Math.abs(terrainHeight(x, z) - station.height), `${station.id} edge ${a}`).toBeLessThan(0.12);
      }
    }
  });

  it("keeps the clearings apart from one another", () => {
    for (const [i, a] of CLEARINGS.entries()) {
      for (const b of CLEARINGS.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} vs ${b.id}`).toBeGreaterThan(a.outer + b.outer);
      }
    }
  });

  it("raises two sandy mounds: one near the submarine and one in the north-east", () => {
    expect(HILLS.map((hill) => hill.id)).toEqual(["sandy-mound", "far-mound"]);
    const [sandy, far] = HILLS;
    expect(Math.hypot(sandy.x - STATIONS.home.x, sandy.z - STATIONS.home.z)).toBeLessThan(36);
    expect(far.x).toBeGreaterThan(20);
    expect(far.z).toBeLessThan(-40);
    for (const hill of HILLS) {
      expect(terrainHeight(hill.x, hill.z), hill.id).toBeGreaterThan(BASE_HEIGHT + hill.height - 0.9);
      expect(terrainHeight(hill.x, hill.z), hill.id).toBeLessThan(BASE_HEIGHT + RIDGE.height - 0.6);
      for (const clearing of CLEARINGS) {
        expect(Math.hypot(hill.x - clearing.x, hill.z - clearing.z), `${hill.id} vs ${clearing.id}`).toBeGreaterThan(hill.radius + clearing.inner);
      }
    }
  });

  it("grows the kelp forest in the west, in the shelter of the ridge, with a clearing in its middle", () => {
    expect(KELP_FOREST.x).toBeLessThan(-25);
    expect(KELP_FOREST.z).toBeLessThan(-10);
    expect(KELP_FOREST.clearing).toBeGreaterThanOrEqual(3);
    expect(KELP_FOREST.radius).toBeGreaterThan(KELP_FOREST.clearing + 6);
    expect(ridgeDistance(KELP_FOREST.x, KELP_FOREST.z)).toBeLessThan(RIDGE.footWidth + KELP_FOREST.radius);
    expect(terrainSlopeDegrees(KELP_FOREST.x, KELP_FOREST.z)).toBeLessThan(8);
    for (const station of Object.values(STATIONS)) {
      expect(Math.hypot(station.x - KELP_FOREST.x, station.z - KELP_FOREST.z), station.id).toBeGreaterThan(KELP_FOREST.radius + station.inner + 2);
    }
  });

  it("leads a trail to the edge of every friend's clearing, to the singing shells and to the submarine", () => {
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

  it("leads trails to the ship's gangplank and into the kelp forest", () => {
    // The gangplank comes down on the south side of the ship, in the middle of its bed.
    expect(pathDistance(SHIP_BED.x, SHIP_BED.z + SHIP_BED.inner - 4)).toBeLessThan(4);
    expect(pathDistance(KELP_FOREST.x, KELP_FOREST.z + KELP_FOREST.clearing + 1)).toBeLessThan(2.5);
  });

  it("joins every trail to the others, end to trail or across a clearing", () => {
    /** The clearing a trail's end opens onto, if any: crossing it leads on to every trail that reaches it. */
    const clearingAt = (p: Spot) => CLEARINGS.find((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.inner + 1)?.id;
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

  it("keeps the trails on the reef, well above the deep", () => {
    for (const path of PATHS) {
      alongTrail(path, (x, z) => expect(terrainHeight(x, z), `${x.toFixed(1)},${z.toFixed(1)}`).toBeGreaterThan(1));
    }
  });

  it("keeps the trails gentle: only the way up the coral ridge climbs", () => {
    for (const [index, path] of PATHS.entries()) {
      let steepest = 0;
      alongTrail(path, (x, z) => {
        steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
      });
      expect(steepest, `trail ${index}`).toBeLessThan(index === PATHS.length - 1 ? 34 : 9);
    }
  });
});
