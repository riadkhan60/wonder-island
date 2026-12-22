import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { buildClearZones } from "./layout";
import { generateScenery } from "./scenery";
import { STATIONS } from "./sites";
import { lakeEdgeDistance, pathDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();

describe("snow scenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows groves of all three tree shapes, but fewer trees than a forest", () => {
    expect(scenery.trees.length).toBeGreaterThanOrEqual(90);
    expect(scenery.trees.length).toBeLessThanOrEqual(150);
    expect(new Set(scenery.trees.map((t) => t.kind))).toEqual(new Set(["pine", "tall", "frost"]));
  });

  it("only plants trees on dry ground, at ground level, and never on the ice", () => {
    for (const tree of scenery.trees) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      expect(lakeEdgeDistance(tree.x, tree.z)).toBeGreaterThan(3);
    }
  });

  it("keeps trees out of clearings, off the trails and away from every star and friend", () => {
    for (const tree of scenery.trees) {
      for (const zone of zones) {
        expect(Math.hypot(tree.x - zone.x, tree.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      expect(pathDistance(tree.x, tree.z)).toBeGreaterThanOrEqual(2.4);
    }
  });

  it("leaves room to walk between any two trees", () => {
    const { trees } = scenery;
    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) {
        expect(Math.hypot(trees[i].x - trees[j].x, trees[i].z - trees[j].z)).toBeGreaterThanOrEqual(2.6);
      }
    }
  });

  it("scatters a couple of hundred ice crystals on dry land", () => {
    expect(scenery.crystals.length).toBeGreaterThanOrEqual(180);
    for (const crystal of scenery.crystals) {
      expect(terrainHeight(crystal.x, crystal.z)).toBeGreaterThan(0.45);
      expect(lakeEdgeDistance(crystal.x, crystal.z)).toBeGreaterThan(0.5);
    }
  });

  it("keeps the play mats free of crystals, rocks and snow drifts", () => {
    for (const id of ["finn", "wally"] as const) {
      const station = STATIONS[id];
      for (const item of [...scenery.crystals, ...scenery.rocks, ...scenery.mounds]) {
        expect(Math.hypot(item.x - station.x, item.z - station.z)).toBeGreaterThanOrEqual(station.inner);
      }
    }
  });

  it("never blocks a trail or clearing with a solid rock or a snow drift", () => {
    const solid = scenery.rocks.filter((r) => r.solid);
    expect(solid.length).toBeGreaterThan(8);
    for (const item of [...solid, ...scenery.mounds]) {
      for (const zone of zones) {
        expect(Math.hypot(item.x - zone.x, item.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      expect(pathDistance(item.x, item.z)).toBeGreaterThanOrEqual(2.2);
    }
  });

  it("floats ice floes only on the open sea", () => {
    expect(scenery.floes.length).toBeGreaterThanOrEqual(15);
    for (const floe of scenery.floes) {
      expect(terrainHeight(floe.x, floe.z)).toBeLessThan(-0.8);
    }
  });

  it("keeps everything that stands on the ground on the island", () => {
    for (const item of [...scenery.trees, ...scenery.crystals, ...scenery.rocks, ...scenery.mounds]) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });
});
