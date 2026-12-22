import { describe, expect, it } from "vitest";
import { SNOW_LINE, WORLD } from "./config";
import { onRun } from "./run";
import { LAKE, MOUNTAIN, SPAWN, STATIONS, type StationId } from "./sites";
import { coastRadius, crestDistance, groundAt, lakeDistance, snowCover, terrainHeight, terrainSlopeDegrees } from "./terrain";

type Spot = { x: number; z: number };

/** Every point of dry land, `step` apart. */
function dryLand(step: number): Spot[] {
  const land: Spot[] = [];
  for (let x = -96; x <= 96; x += step) {
    for (let z = -96; z <= 96; z += step) if (terrainHeight(x, z) > 0.3) land.push({ x, z });
  }
  return land;
}

const LAND = dryLand(1.5);

describe("the shape of Breezy Peaks", () => {
  it("rises to one mountain in the north, its crest the highest place on the island", () => {
    let top = { x: 0, z: 0, y: -Infinity };
    for (const p of LAND) {
      const y = terrainHeight(p.x, p.z);
      if (y > top.y) top = { ...p, y };
    }
    expect(top.y).toBeGreaterThan(19);
    expect(top.y).toBeLessThan(22);
    // The top is the flat crest, in the north: a ridge to walk along, not a point.
    expect(top.z).toBeLessThan(-20);
    expect(crestDistance(top.x, top.z)).toBeLessThan(MOUNTAIN.crestWidth + 1);
    for (const x of [-12, 0, 12]) expect(terrainHeight(x, -26), `the crest at ${x}`).toBeCloseTo(top.y, 1);
    // The village in the south is low and gentle.
    for (const p of LAND.filter((q) => q.z > 30)) expect(terrainHeight(p.x, p.z), `${p.x}, ${p.z}`).toBeLessThan(4);
  });

  it("can be walked up anywhere: no slope on land is steeper than 40 degrees, well within the 52 Milo can climb", () => {
    let steepest = 0;
    for (const p of LAND) steepest = Math.max(steepest, terrainSlopeDegrees(p.x, p.z));
    expect(steepest).toBeGreaterThan(25);
    expect(steepest).toBeLessThan(40);
  });

  it("keeps the ground flat where Milo starts, where a friend waits or a game starts, by the bells and at the cable car", () => {
    for (const key of Object.keys(STATIONS) as StationId[]) {
      const station = STATIONS[key];
      for (let a = 0; a < 360; a += 30) {
        for (const r of [0, station.inner * 0.5, station.inner * 0.9]) {
          const x = station.x + Math.cos((a * Math.PI) / 180) * r;
          const z = station.z + Math.sin((a * Math.PI) / 180) * r;
          expect(terrainSlopeDegrees(x, z), `${key} at ${a} degrees, ${r.toFixed(1)} out`).toBeLessThan(3);
        }
      }
    }
    expect(terrainSlopeDegrees(SPAWN.x, SPAWN.z)).toBeLessThan(3);
  });

  it("is green in the village and white at the top, with a snow line that wanders up and down", () => {
    expect(groundAt(SPAWN.x, SPAWN.z)).toBe("grass");
    expect(groundAt(0, -26)).toBe("snow");
    const heights = { snowBelowLine: 0, grassAboveLine: 0 };
    for (const p of LAND) {
      const y = terrainHeight(p.x, p.z);
      if (y > SNOW_LINE + 4) expect(groundAt(p.x, p.z), `${p.x}, ${p.z}`).toBe("snow");
      if (y < SNOW_LINE - 4 && !onRun(p.x, p.z)) expect(snowCover(p.x, p.z), `${p.x}, ${p.z}`).toBeLessThan(0.5);
      if (y < SNOW_LINE - 0.5 && groundAt(p.x, p.z) === "snow" && !onRun(p.x, p.z)) heights.snowBelowLine++;
      if (y > SNOW_LINE + 0.5 && groundAt(p.x, p.z) === "grass") heights.grassAboveLine++;
    }
    // The edge of the snow is not a straight line round the mountain.
    expect(heights.snowBelowLine).toBeGreaterThan(10);
    expect(heights.grassAboveLine).toBeGreaterThan(10);
  });

  it("fills the lake with water shallow enough to wade into, and keeps it below its shore", () => {
    const bed = terrainHeight(LAKE.x, LAKE.z);
    expect(bed).toBeLessThan(-0.3);
    expect(bed).toBeGreaterThan(WORLD.deepWaterLimit);
    for (let a = 0; a < 360; a += 30) {
      const x = LAKE.x + Math.cos((a * Math.PI) / 180) * (LAKE.radius + LAKE.shore + 1);
      const z = LAKE.z + Math.sin((a * Math.PI) / 180) * (LAKE.radius + LAKE.shore + 1);
      expect(terrainHeight(x, z), `the shore at ${a} degrees`).toBeGreaterThan(0.5);
    }
  });

  it("ends in the sea all the way round, with a wide beach of land inside it", () => {
    for (let a = 0; a < 360; a += 10) {
      const angle = (a * Math.PI) / 180;
      const edge = coastRadius(angle);
      expect(edge, `${a} degrees`).toBeGreaterThan(WORLD.islandRadius - 2);
      expect(terrainHeight(Math.cos(angle) * (edge + 6), Math.sin(angle) * (edge + 6)), `${a} degrees`).toBeLessThan(WORLD.deepWaterLimit);
      const inland = { x: Math.cos(angle) * edge * 0.7, z: Math.sin(angle) * edge * 0.7 };
      if (lakeDistance(inland.x, inland.z) > LAKE.radius + LAKE.shore) expect(terrainHeight(inland.x, inland.z), `${a} degrees`).toBeGreaterThan(0.5);
    }
  });
});
