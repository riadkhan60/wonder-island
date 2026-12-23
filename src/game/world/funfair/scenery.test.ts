import { describe, expect, it } from "vitest";
import { buildClearZones } from "./layout";
import { nearestOnRun, runHalf } from "./run";
import { BUSH_SIZE, TREE_KINDS, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { FRIEND_SITES, PATH_HALF, SPAWN, WHEEL_SITE } from "./sites";
import { pathDistance, terrainHeight } from "./terrain";

const scenery = getScenery();
const { trees, bushes, rocks, tufts, flowers } = scenery;

describe("what grows at Lantern Fair", () => {
  it("grows the same meadow from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(5).trees[0]).not.toEqual(trees[0]);
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    expect(trees.length).toBeGreaterThanOrEqual(60);
    expect(trees.length).toBeLessThanOrEqual(90);
    for (const kind of TREE_KINDS) expect(trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(12);
    expect(bushes.length).toBeGreaterThan(24);
    expect(rocks.filter((r) => r.solid).length).toBeGreaterThan(10);
    expect(tufts.length + flowers.length).toBeGreaterThan(280);
    expect(tufts.length + flowers.length).toBeLessThan(560);
  });

  it("sits everything on the ground", () => {
    for (const thing of [...trees, ...bushes, ...rocks, ...tufts, ...flowers]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
  });

  it("stands everything hard out of the run, off the paths, outside every clear zone, with room to walk between", () => {
    const hard = [
      ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale })),
      ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale })),
      ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ];
    const zones = buildClearZones();
    for (const [i, thing] of hard.entries()) {
      const near = nearestOnRun(thing.x, thing.z);
      if (near) expect(near.distance - thing.reach, `${thing.x},${thing.z}`).toBeGreaterThan(runHalf(near.way, near.along) + 1.6);
      expect(pathDistance(thing.x, thing.z) - thing.reach).toBeGreaterThan(PATH_HALF + 0.5);
      for (const zone of zones) expect(Math.hypot(zone.x - thing.x, zone.z - thing.z), `${thing.x},${thing.z} in ${zone.x},${zone.z}`).toBeGreaterThanOrEqual(zone.radius);
      // Two of Milo's ball fit between any two of them.
      for (const other of hard.slice(i + 1)) expect(Math.hypot(other.x - thing.x, other.z - thing.z) - other.reach - thing.reach).toBeGreaterThan(2.6);
    }
  });

  it("keeps the crowns of its trees off the run, so that nothing hides the ball", () => {
    // Whatever the seed: this one could be clear of it by luck.
    for (const some of [trees, ...[1, 2, 3, 4].map((seed) => generateScenery(seed).trees)]) {
      for (const tree of some) {
        const near = nearestOnRun(tree.x, tree.z);
        if (near) expect(near.distance - TREE_SIZE[tree.kind].reach * tree.scale, `${tree.x},${tree.z}`).toBeGreaterThan(runHalf(near.way, near.along) + 0.6);
      }
    }
  });

  it("keeps trees back from the friends, so that none fills the picture as Milo walks up to one", () => {
    for (const tree of trees) for (const [id, friend] of Object.entries(FRIEND_SITES)) expect(Math.hypot(tree.x - friend.x, tree.z - friend.z), id).toBeGreaterThan(6);
  });

  it("leaves the view open from where Milo lands to the big wheel, the first thing a child looks at", () => {
    const [dx, dz] = [WHEEL_SITE.x - SPAWN.x, WHEEL_SITE.z - SPAWN.z];
    const far = Math.hypot(dx, dz);
    for (const tree of trees) {
      const along = ((tree.x - SPAWN.x) * dx + (tree.z - SPAWN.z) * dz) / far;
      if (along < 4 || along > far) continue;
      const aside = Math.abs((tree.x - SPAWN.x) * dz - (tree.z - SPAWN.z) * dx) / far;
      // The wheel and its cabins reach 7 m to either side, and fill less of the picture the nearer a tree is.
      expect(aside - TREE_SIZE[tree.kind].reach * tree.scale, `${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan((7 * along) / far);
    }
  });

  it("leaves the run and the paths bare of small things too", () => {
    for (const thing of [...tufts, ...flowers, ...rocks]) {
      const near = nearestOnRun(thing.x, thing.z);
      if (near && near.way === "run") expect(near.distance).toBeGreaterThan(runHalf(near.way, near.along) + 0.3);
      expect(pathDistance(thing.x, thing.z)).toBeGreaterThan(PATH_HALF);
    }
  });
});
