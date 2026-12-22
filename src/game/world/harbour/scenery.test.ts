import { describe, expect, it } from "vitest";
import { buildClearZones, NPCS } from "./layout";
import { BUSH_SIZE, CARGO_SIZE, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { ROAD_HALF } from "./sites";
import { pathDistance, shoreDistance, terrainHeight } from "./terrain";

describe("the scenery of Puffin Harbour", () => {
  const scenery = getScenery();
  const { trees, bushes, rocks, cargo, tufts } = scenery;
  const boulders = rocks.filter((r) => r.solid);
  const pebbles = rocks.filter((r) => !r.solid);
  const hard = [
    ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale })),
    ...boulders.map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ...cargo.map((c) => ({ x: c.x, z: c.z, reach: CARGO_SIZE[c.kind] * c.scale })),
  ];

  it("grows the same harbour from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(7).trees).not.toEqual(trees);
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    const counts = { trees: [55, 90], bushes: [40, 70], boulders: [12, 30], pebbles: [40, 90], cargo: [20, 40], tufts: [130, 260] };
    const has = { trees, bushes, boulders, pebbles, cargo, tufts };
    for (const [name, [least, most]] of Object.entries(counts)) {
      expect(has[name as keyof typeof has].length, name).toBeGreaterThanOrEqual(least);
      expect(has[name as keyof typeof has].length, name).toBeLessThanOrEqual(most);
    }
    for (const kind of ["barrel", "crate", "rope"] as const) expect(cargo.filter((c) => c.kind === kind).length, kind).toBeGreaterThan(3);
  });

  it("stands everything hard on dry land, off the roads, outside every clear zone and with room to walk between", () => {
    const zones = buildClearZones();
    for (const [i, a] of hard.entries()) {
      expect(terrainHeight(a.x, a.z)).toBeGreaterThan(0.85);
      expect(shoreDistance(a.x, a.z) - a.reach).toBeGreaterThan(3);
      expect(pathDistance(a.x, a.z) - a.reach).toBeGreaterThan(ROAD_HALF);
      for (const zone of zones) expect(Math.hypot(a.x - zone.x, a.z - zone.z), `${a.x},${a.z}`).toBeGreaterThanOrEqual(zone.radius + a.reach);
      for (const b of hard.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach).toBeGreaterThan(1.8);
    }
  });

  it("keeps trees back from the friends, so that none fills the picture as Milo walks up to one", () => {
    for (const friend of NPCS) {
      for (const tree of trees) expect(Math.hypot(tree.x - friend.x, tree.z - friend.z), friend.id).toBeGreaterThan(5.4);
    }
  });

  it("leaves the odds and ends of the harbour near the water", () => {
    for (const c of cargo) expect(shoreDistance(c.x, c.z)).toBeLessThan(12);
  });

  it("sits everything on the ground", () => {
    for (const thing of [...trees, ...bushes, ...rocks, ...cargo, ...tufts]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 6);
  });
});
