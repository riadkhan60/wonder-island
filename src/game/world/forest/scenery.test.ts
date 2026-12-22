import { describe, expect, it } from "vitest";
import { WORLD } from "./config";
import { buildClearZones } from "./layout";
import { generateScenery } from "./scenery";
import { STATIONS } from "./sites";
import { pathDistance, terrainHeight } from "./terrain";

const scenery = generateScenery();
const zones = buildClearZones();

describe("generateScenery", () => {
  it("is deterministic for a seed and different for another seed", () => {
    expect(generateScenery(123)).toEqual(generateScenery(123));
    const a = generateScenery(123).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    const b = generateScenery(456).trees.slice(0, 5).map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`);
    expect(a).not.toEqual(b);
  });

  it("grows a proper forest of all three tree shapes", () => {
    expect(scenery.trees.length).toBeGreaterThanOrEqual(110);
    expect(scenery.trees.length).toBeLessThanOrEqual(230);
    expect(new Set(scenery.trees.map((t) => t.kind))).toEqual(new Set(["round", "cloud", "pine"]));
  });

  it("uses several canopy colours so the forest looks like a rainbow", () => {
    expect(new Set(scenery.trees.map((t) => t.tint)).size).toBeGreaterThanOrEqual(5);
  });

  it("only plants trees on dry ground, at ground level", () => {
    for (const tree of scenery.trees) {
      expect(terrainHeight(tree.x, tree.z)).toBeGreaterThan(0.9);
      expect(tree.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
    }
  });

  it("keeps trees out of clearings, off the paths and away from every star and friend", () => {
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

  it("scatters hundreds of flowers on dry land", () => {
    expect(scenery.flowers.length).toBeGreaterThanOrEqual(300);
    for (const flower of scenery.flowers) {
      expect(terrainHeight(flower.x, flower.z)).toBeGreaterThan(0.5);
    }
  });

  it("keeps the play mats free of flowers, bushes and rocks", () => {
    for (const id of ["olive", "bruno"] as const) {
      const station = STATIONS[id];
      for (const item of [...scenery.flowers, ...scenery.bushes, ...scenery.rocks, ...scenery.mushrooms]) {
        expect(Math.hypot(item.x - station.x, item.z - station.z)).toBeGreaterThanOrEqual(station.inner);
      }
    }
  });

  it("never blocks a path or clearing with a solid rock", () => {
    const solid = scenery.rocks.filter((r) => r.solid);
    expect(solid.length).toBeGreaterThan(5);
    for (const rock of solid) {
      for (const zone of zones) {
        expect(Math.hypot(rock.x - zone.x, rock.z - zone.z)).toBeGreaterThanOrEqual(zone.radius);
      }
      expect(pathDistance(rock.x, rock.z)).toBeGreaterThanOrEqual(2.4);
    }
  });

  it("floats lily pads only on water", () => {
    expect(scenery.lilyPads.length).toBeGreaterThanOrEqual(10);
    for (const pad of scenery.lilyPads) {
      expect(terrainHeight(pad.x, pad.z)).toBeLessThan(-0.2);
    }
  });

  it("keeps all scenery on the island", () => {
    const everything = [
      ...scenery.trees,
      ...scenery.flowers,
      ...scenery.rocks,
      ...scenery.bushes,
      ...scenery.mushrooms,
      ...scenery.grass,
      ...scenery.lilyPads,
      ...scenery.reeds,
    ];
    for (const item of everything) {
      expect(terrainHeight(item.x, item.z)).toBeGreaterThan(WORLD.deepWaterLimit);
    }
  });
});
