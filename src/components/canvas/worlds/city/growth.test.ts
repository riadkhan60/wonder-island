import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BUSH_SIZE, BUSH_TINTS, getScenery, PARTS_SIZE, TREE_SIZE, TREE_TINTS, TUFT_TINTS, type PartsKind, type TreeKind } from "@/game/world/city/scenery";
import { terrainHeight } from "@/game/world/city/terrain";
import { apart } from "@/test/colours";
import { bounds, corners, triangles } from "@/test/models";
import { alike, shadowOf, sentForShadow } from "@/test/shadows";
import { SUN_DIRECTION } from "../../world/Sky";
import { DISTRICTS, buildDistrict } from "./districts";
import { buildBush, buildBushShadow, buildGrowth, buildParts, buildPebble, buildTree, buildTreeShadow, buildTuft, groupScenery, PARTS_TOP, placeBush, placePebble, placeTree, placeTuft } from "./growth";
import { GROUND, GROWTH } from "./palette";
import { buildScenerySolids } from "./solids";

const TREES: TreeKind[] = ["round", "poplar"];
const PARTS: PartsKind[] = ["cogs", "spring", "barrel"];
const reachOf = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.z)));

describe("what grows in Cogwheel City", () => {
  it("makes each kind painted, tinted and cheap, standing a little way into the ground", () => {
    const models: [string, THREE.BufferGeometry, number, boolean][] = [
      ["round tree", buildTree("round"), 200, true],
      ["poplar", buildTree("poplar"), 200, true],
      ["bush", buildBush(false), 110, true],
      ["bush with flowers", buildBush(true), 190, true],
      ["tuft", buildTuft(), 16, true],
      ["pebble", buildPebble(), 24, true],
      ...PARTS.map((kind) => [kind, buildParts(kind, 0), 320, false] as [string, THREE.BufferGeometry, number, boolean]),
    ];
    for (const [name, model, most, tinted] of models) {
      for (const each of ["color", "traits", "normal"]) expect(model.attributes[each], `${name} ${each}`).toBeDefined();
      for (const value of model.attributes.position.array) expect(Number.isFinite(value)).toBe(true);
      expect(triangles(model), name).toBeLessThan(most);
      const tints = Array.from({ length: model.attributes.traits.count }, (_, i) => model.attributes.traits.getX(i));
      expect(tints.some((t) => t === 1), name).toBe(tinted);
      if (name !== "pebble") {
        expect(bounds(corners(model)).min.y, name).toBeLessThan(0.01);
        expect(bounds(corners(model)).min.y, name).toBeGreaterThan(-0.4);
      }
    }
  });

  it.each(TREES)("grows a %s tree as tall, as wide and as thick as the city was planted for, with a crown Milo walks under", (kind) => {
    const points = corners(buildTree(kind));
    const { trunk, reach, height } = TREE_SIZE[kind];
    expect(bounds(points).max.y).toBeGreaterThan(height * 0.96);
    expect(bounds(points).max.y).toBeLessThan(height * 1.03);
    expect(reachOf(points)).toBeLessThan(reach * 1.01);
    expect(reachOf(points)).toBeGreaterThan(reach * 0.85);
    // At the ground nothing is wider than what stops him, but for the copper collar round its foot.
    const low = points.filter((p) => p.y < 1);
    expect(reachOf(low)).toBeLessThan(trunk + 0.16);
    expect(Math.max(...points.map((p) => Math.hypot(p.x, p.z) * (p.y < 1 ? 1 : 0)))).toBeGreaterThan(trunk * 0.8);
    // Only its leaves blow about, and never its stem.
    const { traits } = buildTree(kind).attributes;
    expect(points.some((p, i) => p.y < 1 && traits.getY(i) > 0)).toBe(false);
    expect(points.some((_, i) => traits.getY(i) > 0)).toBe(true);
  });

  it("grows bushes as high and wide as they were planted for, some with flowers of three colours", () => {
    for (const flowers of [false, true]) {
      const points = corners(buildBush(flowers));
      expect(bounds(points).max.y).toBeGreaterThan(BUSH_SIZE.height * 0.9);
      expect(bounds(points).max.y).toBeLessThan(BUSH_SIZE.height * 1.1);
      expect(reachOf(points)).toBeLessThan(BUSH_SIZE.reach * 1.02);
      expect(reachOf(points)).toBeGreaterThan(BUSH_SIZE.reach * 0.85);
    }
    for (const flower of GROWTH.flowers) for (const green of GROWTH.bushes) expect(apart(flower, green)).toBeGreaterThan(0.2);
  });

  it("lets a much simpler shape cast the shadow of each, of the same outline whichever way it was planted", () => {
    const pairs: [string, THREE.BufferGeometry, THREE.BufferGeometry, number][] = [
      ["round tree", buildTree("round"), buildTreeShadow("round"), 44],
      ["poplar", buildTree("poplar"), buildTreeShadow("poplar"), 56],
      ["bush", buildBush(false), buildBushShadow(), 20],
      ["bush with flowers", buildBush(true), buildBushShadow(), 20],
    ];
    for (const [name, model, simple, most] of pairs) {
      expect(triangles(simple), name).toBeLessThanOrEqual(most);
      for (const yaw of [0, 0.7, 1.9, 3.1, 4.4, 5.6]) expect(alike(shadowOf(model, SUN_DIRECTION, 0.05, yaw), shadowOf(simple, SUN_DIRECTION, 0.05, yaw)), `${name} at ${yaw}`).toBeGreaterThan(0.88);
    }
  });

  it("draws each tree and bush whole for the eye and only the rough shape for its shadow", () => {
    const { round, poplar, bush, blossom } = buildGrowth();
    for (const [model, whole, rough] of [
      [round, buildTree("round"), buildTreeShadow("round")],
      [poplar, buildTree("poplar"), buildTreeShadow("poplar")],
      [bush, buildBush(false), buildBushShadow()],
      [blossom, buildBush(true), buildBushShadow()],
    ]) {
      expect(model.drawRange).toEqual({ start: 0, count: triangles(whole) * 3 });
      expect(sentForShadow(model)).toBe(triangles(rough));
    }
  });

  it("leaves the inventors' odds and ends as high and as wide as what stops Milo at them", () => {
    for (const kind of PARTS) {
      const points = corners(buildParts(kind, 1));
      expect(bounds(points).max.y, kind).toBeCloseTo(PARTS_TOP[kind], 1);
      expect(reachOf(points), kind).toBeLessThan(PARTS_SIZE[kind] * 1.02);
      expect(reachOf(points), kind).toBeGreaterThan(PARTS_SIZE[kind] * 0.85);
    }
  });

  it("has a colour for every tint, each a little different, and none lost against the grass", () => {
    expect(GROWTH.leaves).toHaveLength(TREE_TINTS);
    expect(GROWTH.bushes).toHaveLength(BUSH_TINTS);
    expect(GROWTH.tufts).toHaveLength(TUFT_TINTS);
    for (const greens of [GROWTH.leaves, GROWTH.bushes, GROWTH.tufts]) {
      for (let i = 0; i < greens.length; i++) for (let k = 0; k < i; k++) expect(apart(greens[i], greens[k])).toBeGreaterThan(0.03);
    }
    for (const green of GROWTH.leaves) expect(apart(green, GROUND.grass)).toBeGreaterThan(0.05);
  });

  it("puts every tree, bush, pebble and tuft in one pile and only one, where the city has it", () => {
    const { trees, bushes, pebbles, tufts } = getScenery();
    const piles = groupScenery();
    expect(piles.round.length + piles.poplars.length).toBe(trees.length);
    expect(piles.plain.length + piles.flowering.length).toBe(bushes.length);
    expect(piles.flowering.every((bush) => bush.flowers) && !piles.plain.some((bush) => bush.flowers)).toBe(true);
    const [object, colour] = [new THREE.Object3D(), new THREE.Color()];
    const check = (item: { x: number; y: number; z: number; yaw: number; scale: number }, put: () => void) => {
      put();
      expect([object.position.x, object.position.z]).toEqual([item.x, item.z]);
      expect(Math.abs(object.position.y - item.y)).toBeLessThan(0.12);
      expect(object.scale.x).toBeCloseTo(item.scale);
      expect(object.rotation.y).toBeCloseTo(item.yaw);
    };
    for (const tree of trees) {
      check(tree, () => placeTree(tree, object, colour));
      expect(`#${colour.getHexString()}`).toBe(GROWTH.leaves[tree.tint]);
    }
    for (const bush of bushes) check(bush, () => placeBush(bush, object, colour));
    pebbles.forEach((pebble, i) => {
      check(pebble, () => placePebble(pebble, object, colour, i));
      expect(object.scale.y).toBeCloseTo(pebble.scale * pebble.squash);
    });
    for (const tuft of tufts) check(tuft, () => placeTuft(tuft, object, colour));
  });

  it("stops Milo at the stem of every tree and at every one of the odds and ends, and at nothing else that grows", () => {
    const { trees, parts } = getScenery();
    const solids = buildScenerySolids();
    expect(solids).toHaveLength(trees.length + parts.length);
    for (const tree of trees) {
      const [solid] = solids.filter((each) => Math.hypot(each.x - tree.x, each.z - tree.z) < 0.01);
      if (solid?.shape !== "drum") throw new Error("a tree with no drum");
      expect(solid.radius).toBeCloseTo(TREE_SIZE[tree.kind].trunk * tree.scale, 3);
      expect(solid.y - solid.half).toBeLessThan(terrainHeight(tree.x, tree.z) - 0.1);
    }
    for (const thing of parts) {
      const [solid] = solids.filter((each) => Math.hypot(each.x - thing.x, each.z - thing.z) < 0.01);
      if (solid?.shape !== "drum") throw new Error("a thing with no drum");
      expect(solid.radius).toBeGreaterThan(PARTS_SIZE[thing.kind] * thing.scale * 0.7);
      expect(solid.radius).toBeLessThan(PARTS_SIZE[thing.kind] * thing.scale * 1.02);
    }
  });

  it("draws every one of the odds and ends with its part of the city, once", () => {
    const all = DISTRICTS.map((district) => corners(buildDistrict(district)));
    for (const thing of getScenery().parts) {
      const near = all.map((points) => points.filter((p) => Math.hypot(p.x - thing.x, p.z - thing.z) < PARTS_SIZE[thing.kind] * thing.scale * 1.05 && p.y < thing.y + 2.4 && p.y > thing.y + 0.1).length);
      expect(near.filter((count) => count > 60), `${thing.kind} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toHaveLength(1);
      const count = triangles(buildParts(thing.kind, thing.tint));
      expect(Math.max(...near)).toBeLessThan(count * 3 * 1.4);
    }
  });
});
