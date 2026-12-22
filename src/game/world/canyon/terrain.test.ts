import { describe, expect, it } from "vitest";
import { poseAt } from "../track";
import { WORLD } from "./config";
import { CIRCUIT_TRACK, LAP_LENGTH } from "./circuit";
import { CANYON_BANKS, CIRCUIT, DUNES, HOUSES, LEVEL_DISCS, OASIS, PATHS, PAVED, SPAWN } from "./sites";
import { BASE_HEIGHT, coastRadius, drivingSurface, pathDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

describe("the land of Turbo Canyon", () => {
  it("is the same height at a point however often, and in whatever order, it is asked about", () => {
    // Pairs of points that share one of their two coordinates, asked about one after the other and in turn.
    const points: [number, number][] = [];
    for (let i = 0; i < 60; i++) {
      const x = -90 + i * 3.1;
      const z = 40 - i * 1.7;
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

  it("is level under the road and its verges, all the way round", () => {
    const reach = CIRCUIT.halfWidth + CIRCUIT.verge;
    for (let s = 0; s < LAP_LENGTH; s += 1.5) {
      const pose = poseAt(CIRCUIT_TRACK, s);
      for (const across of [-reach, -reach / 2, 0, reach / 2, reach]) {
        const x = pose.x - pose.dirZ * across;
        const z = pose.z + pose.dirX * across;
        expect(terrainHeight(x, z), `${s} ${across}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("is level where the games are played and in the pit lane", () => {
    for (const rect of PAVED) {
      for (let x = rect.west; x <= rect.east; x += 1.5) {
        for (let z = rect.north; z <= rect.south; z += 1.5) expect(terrainHeight(x, z), `${x},${z}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("is level round the village, the post office, the houses and the friends", () => {
    for (const disc of LEVEL_DISCS) {
      for (let a = 0; a < 8; a++) {
        const x = disc.x + Math.cos((a * Math.PI) / 4) * disc.inner * 0.95;
        const z = disc.z + Math.sin((a * Math.PI) / 4) * disc.inner * 0.95;
        expect(terrainHeight(x, z), `${disc.x},${disc.z}`).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("ripples a little everywhere else, like sand the wind has combed", () => {
    let lowest = Infinity;
    let highest = -Infinity;
    // A patch of open desert in the south-east, between the village and its dune.
    for (let x = 22; x <= 24; x += 0.25) {
      for (let z = 74; z <= 80; z += 0.25) {
        lowest = Math.min(lowest, terrainHeight(x, z));
        highest = Math.max(highest, terrainHeight(x, z));
      }
    }
    expect(highest - lowest).toBeGreaterThan(0.03);
    expect(highest - BASE_HEIGHT).toBeLessThan(0.25);
    expect(BASE_HEIGHT - lowest).toBeLessThan(0.25);
  });

  it("raises a bank either side of the road through the canyon", () => {
    for (const bank of CANYON_BANKS) {
      const [a, b] = bank.ridge;
      for (let t = 0; t <= 1; t += 0.125) {
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        expect(terrainHeight(x, z), `${bank.id} ${t}`).toBeGreaterThan(BASE_HEIGHT + bank.height - 0.3);
        expect(terrainHeight(x, z), `${bank.id} ${t}`).toBeLessThan(BASE_HEIGHT + bank.height + 0.3);
      }
    }
    // The road runs between them, a good way below both.
    expect(terrainHeight(0, -60)).toBeCloseTo(BASE_HEIGHT, 6);
    const [inner, outer] = CANYON_BANKS;
    expect(inner.ridge[0].z).toBeGreaterThan(-60);
    expect(outer.ridge[0].z).toBeLessThan(-60);
  });

  it("keeps the banks gentle enough to walk up", () => {
    let steepest = 0;
    for (let x = -36; x <= 36; x += 0.5) {
      for (let z = -88; z <= -36; z += 0.5) steepest = Math.max(steepest, terrainSlopeDegrees(x, z));
    }
    expect(steepest).toBeGreaterThan(20);
    expect(steepest).toBeLessThan(36);
  });

  it("heaps up low round dunes, none of them in the way of the road or a game", () => {
    for (const dune of DUNES) {
      const top = terrainHeight(dune.x, dune.z);
      expect(top, dune.id).toBeGreaterThan(BASE_HEIGHT + dune.height - 0.2);
      expect(top, dune.id).toBeLessThan(BASE_HEIGHT + dune.height + 0.2);
      for (let a = 0; a < 12; a++) {
        const x = dune.x + Math.cos((a * Math.PI) / 6) * (dune.radius + 0.01);
        const z = dune.z + Math.sin((a * Math.PI) / 6) * (dune.radius + 0.01);
        expect(Math.abs(terrainHeight(x, z) - BASE_HEIGHT), dune.id).toBeLessThan(0.2);
      }
    }
  });

  it("carves a shallow pool at the oasis, never too deep to wade", () => {
    const bed = terrainHeight(OASIS.x, OASIS.z);
    expect(bed).toBeLessThan(-0.2);
    expect(bed).toBeGreaterThan(WORLD.deepWaterLimit);
    for (let a = 0; a < 12; a++) {
      const angle = (a * Math.PI) / 6;
      // Under water a little way out from the middle, and dry again on the shore.
      expect(terrainHeight(OASIS.x + Math.cos(angle) * (OASIS.radius - 2.5), OASIS.z + Math.sin(angle) * (OASIS.radius - 2.5))).toBeLessThan(0);
      const shore = terrainHeight(OASIS.x + Math.cos(angle) * (OASIS.radius + OASIS.shore), OASIS.z + Math.sin(angle) * (OASIS.radius + OASIS.shore));
      expect(Math.abs(shore - BASE_HEIGHT)).toBeLessThan(0.15);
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
      expect(terrainHeight(Math.cos(angle) * coast * 0.8, Math.sin(angle) * coast * 0.8), `${a}`).toBeGreaterThan(0.8);
    }
    expect(WORLD.size / 2).toBeGreaterThan(WORLD.islandRadius + 18);
  });

  it("reaches furthest in the south, where the village is", () => {
    expect(coastRadius(Math.PI / 2)).toBeGreaterThan(coastRadius(0));
    expect(coastRadius(Math.PI / 2)).toBeGreaterThan(coastRadius(-Math.PI / 2));
  });

  it("has dry, level ground under every house, even the ones nearest the sea", () => {
    for (const [point, house] of Object.entries(HOUSES)) {
      for (let a = 0; a < 8; a++) {
        const x = house.x + Math.cos((a * Math.PI) / 4) * 4;
        const z = house.z + Math.sin((a * Math.PI) / 4) * 4;
        expect(terrainHeight(x, z), point).toBeCloseTo(BASE_HEIGHT, 6);
      }
    }
  });

  it("measures how far a spot is from the nearest trail", () => {
    const first = PATHS[0][1];
    expect(pathDistance(first.x, first.z)).toBeCloseTo(0, 9);
    // Beside the straight stretch of trail north of the caravan.
    const beside = { x: (PATHS[0][0].x + first.x) / 2, z: (PATHS[0][0].z + first.z) / 2 };
    expect(pathDistance(beside.x - 3, beside.z)).toBeCloseTo(3, 1);
    expect(pathDistance(70, -70)).toBeGreaterThan(40);
  });
});

describe("what a kart's wheels are on", () => {
  it("is road on the circuit and wherever a game is played", () => {
    expect(drivingSurface(0, 46)).toBe("road");
    expect(drivingSurface(62, 4)).toBe("road");
    for (const rect of PAVED) expect(drivingSurface((rect.west + rect.east) / 2, (rect.north + rect.south) / 2)).toBe("road");
  });

  it("is sand off the road, which slows a kart down", () => {
    expect(drivingSurface(62 + CIRCUIT.halfWidth + 0.5, 4)).toBe("sand");
    expect(drivingSurface(22, 76)).toBe("sand");
    expect(drivingSurface(DUNES[0].x, DUNES[0].z)).toBe("sand");
  });

  it("is water in the pool of the oasis and at the edge of the sea", () => {
    expect(drivingSurface(OASIS.x, OASIS.z)).toBe("water");
    const coast = coastRadius(0);
    expect(drivingSurface(coast - 1, 0)).toBe("water");
  });
});
