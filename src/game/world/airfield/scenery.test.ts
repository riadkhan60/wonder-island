import { describe, expect, it } from "vitest";
import { nearestOnTrack, poseAt } from "../track";
import { COURSES } from "./courses";
import { NEST_TREE, STARS, TOWER, buildClearZones } from "./layout";
import { BUSH_SIZE, GROVES, TREE_KINDS, TREE_SIZE, generateScenery, getScenery } from "./scenery";
import { APRON, FRIEND_SITES, HEART_BED, PATCHWORK, PATCHWORKS, PATH_HALF, RUNWAY, SPAWN, STAR_BED } from "./sites";
import { pathDistance, terrainHeight } from "./terrain";

const scenery = getScenery();
const { trees, bushes, rocks, tufts, flowers } = scenery;
const on = (thing: { x: number; z: number }, r: { x: number; z: number; halfLength: number; halfWidth: number }, room = 0) =>
  Math.abs(thing.x - r.x) < r.halfLength + room && Math.abs(thing.z - r.z) < r.halfWidth + room;

describe("what grows at Skylark Airfield", () => {
  it("grows the same meadow from the same seed, and another from another", () => {
    expect(generateScenery()).toEqual(scenery);
    expect(generateScenery(5).trees[0]).not.toEqual(trees[0]);
  });

  it("has plenty to look at, and few enough things to draw on a phone", () => {
    expect(trees.length).toBeGreaterThanOrEqual(60);
    expect(trees.length).toBeLessThanOrEqual(90);
    for (const kind of TREE_KINDS) expect(trees.filter((t) => t.kind === kind).length, kind).toBeGreaterThan(12);
    expect(bushes.length).toBeGreaterThan(20);
    expect(rocks.filter((r) => r.solid).length).toBeGreaterThan(10);
    expect(tufts.length + flowers.length).toBeGreaterThan(280);
    expect(tufts.length + flowers.length).toBeLessThan(560);
  });

  it("sits everything on the ground", () => {
    for (const thing of [...trees, ...bushes, ...rocks, ...tufts, ...flowers]) expect(thing.y).toBeCloseTo(terrainHeight(thing.x, thing.z), 5);
  });

  it("stands everything hard off the paths and outside every clear zone, with room to walk between", () => {
    const hard = [
      ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].trunk * t.scale })),
      ...bushes.map((b) => ({ x: b.x, z: b.z, reach: BUSH_SIZE.reach * b.scale })),
      ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, reach: r.scale })),
    ];
    const zones = buildClearZones();
    for (const [i, thing] of hard.entries()) {
      expect(pathDistance(thing.x, thing.z) - thing.reach).toBeGreaterThan(PATH_HALF + 0.5);
      for (const zone of zones) expect(Math.hypot(zone.x - thing.x, zone.z - thing.z), `${thing.x},${thing.z} in ${zone.x},${zone.z}`).toBeGreaterThanOrEqual(zone.radius);
      for (const other of hard.slice(i + 1)) expect(Math.hypot(other.x - thing.x, other.z - thing.z) - other.reach - thing.reach).toBeGreaterThan(1.8);
    }
  });

  it("grows its trees in groves with open meadow between them, and its pines round the tallest of them", () => {
    for (const tree of trees) {
      const inside = GROVES.filter((g) => Math.hypot(g.x - tree.x, g.z - tree.z) <= g.radius && g.kinds.includes(tree.kind));
      expect(inside.length, `${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan(0);
      if (tree.kind === "pine") expect(Math.hypot(tree.x - NEST_TREE.x, tree.z - NEST_TREE.z)).toBeLessThan(20);
      // None of them is as tall as the tree with the nest-house.
      expect(TREE_SIZE[tree.kind].height * tree.scale).toBeLessThan(NEST_TREE.height - 3);
    }
  });

  it("keeps every tree well under the courses of the Ring Race, or well to the side, whatever the seed", () => {
    for (const some of [trees, ...[1, 2, 3, 4].map((seed) => generateScenery(seed).trees)]) {
      for (const tree of some) {
        COURSES.forEach((course, k) => {
          const near = nearestOnTrack(course, tree.x, tree.z)!;
          if (near.distance - TREE_SIZE[tree.kind].reach * tree.scale > 7) return;
          expect(poseAt(course, near.along).y - tree.y - TREE_SIZE[tree.kind].height * tree.scale, `course ${k + 1} over ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan(2.5);
        });
      }
    }
  });

  it("grows no crown over a star or into one, whatever the seed", () => {
    for (const some of [trees, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => generateScenery(seed).trees)]) {
      for (const star of STARS) for (const tree of some) expect(Math.hypot(star.x - tree.x, star.z - tree.z), star.id).toBeGreaterThan(TREE_SIZE[tree.kind].reach * tree.scale + 1);
    }
  });

  it("keeps trees back from the friends, so that none fills the picture as Milo walks up to one", () => {
    for (const tree of trees) for (const [id, friend] of Object.entries(FRIEND_SITES)) expect(Math.hypot(tree.x - friend.x, tree.z - friend.z), id).toBeGreaterThan(6);
  });

  it("leaves the view open from where Milo lands to the control tower, the first thing a child looks at", () => {
    const [dx, dz] = [TOWER.x - SPAWN.x, TOWER.z - SPAWN.z];
    const far = Math.hypot(dx, dz);
    for (const tree of trees) {
      const along = ((tree.x - SPAWN.x) * dx + (tree.z - SPAWN.z) * dz) / far;
      if (along < 4 || along > far) continue;
      const aside = Math.abs((tree.x - SPAWN.x) * dz - (tree.z - SPAWN.z) * dx) / far;
      expect(aside - TREE_SIZE[tree.kind].reach * tree.scale, `${tree.kind} at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`).toBeGreaterThan((4 * along) / far);
    }
  });

  it("leaves the runway, the apron, the paths, the flower beds and the fields bare of small things too", () => {
    for (const thing of [...tufts, ...flowers, ...rocks]) {
      expect(on(thing, RUNWAY, 0.8)).toBe(false);
      expect(on(thing, APRON, 0.8)).toBe(false);
      for (const patch of PATCHWORKS) expect(on(thing, { ...patch, halfLength: PATCHWORK.half, halfWidth: PATCHWORK.half }, 0.3)).toBe(false);
      for (const bed of [HEART_BED, STAR_BED]) expect(Math.hypot(thing.x - bed.x, thing.z - bed.z)).toBeGreaterThan(bed.radius);
      expect(pathDistance(thing.x, thing.z)).toBeGreaterThan(PATH_HALF);
    }
  });
});
