import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MEADOW_THINGS } from "@/game/world/castle/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/castle/scenery";
import { terrainHeight } from "@/game/world/castle/terrain";
import { corners, out, ready, triangles } from "@/test/models";
import { buildBush, buildFlower, buildPebble, buildRock, buildTree, buildTuft } from "./models";
import { groupScenery, placeBush, placeFlower, placeRock, placeTree, placeTuft } from "./placing";

const top = (g: THREE.BufferGeometry) => Math.max(...corners(g).map((p) => p.y));

describe("what grows in the castle's park", () => {
  it.each(["oak", "poplar", "apple"] as const)("grows the %s as tall and as wide as the map says, painted and cheap", (kind) => {
    const g = buildTree(kind);
    ready(g);
    const { trunk, reach, height } = TREE_SIZE[kind];
    expect(top(g)).toBeCloseTo(height, 0);
    expect(Math.max(...corners(g).map(out))).toBeLessThan(reach + 0.15);
    expect(Math.max(...corners(g).map(out))).toBeGreaterThan(reach * 0.85);
    // Low down there is only the trunk, as thick as what stops Milo.
    const low = corners(g).filter((p) => p.y < (kind === "poplar" ? 0.5 : 1.2));
    expect(Math.max(...low.map(out))).toBeLessThan(trunk + 0.12);
    expect(Math.min(...corners(g).map((p) => p.y))).toBeLessThan(-0.1);
    expect(triangles(g)).toBeLessThan(620);
  });

  it("hangs red apples in the apple trees and nowhere else, and roses on every other bush", () => {
    const reds = (g: THREE.BufferGeometry) => {
      const c = g.attributes.color;
      return Array.from({ length: c.count }, (_, i) => c.getX(i) > 0.45 && c.getY(i) < 0.12).filter(Boolean).length;
    };
    expect(reds(buildTree("apple"))).toBeGreaterThan(50);
    expect(reds(buildTree("oak"))).toBe(0);
    expect(triangles(buildBush(true))).toBeGreaterThan(triangles(buildBush(false)));
  });

  it("makes the small things small, painted and very cheap", () => {
    for (const roses of [true, false]) {
      expect(top(buildBush(roses))).toBeLessThan(BUSH_SIZE.height + 0.12);
      expect(Math.max(...corners(buildBush(roses)).map(out))).toBeLessThan(BUSH_SIZE.reach + 0.1);
    }
    for (const [build, most] of [[buildRock, 90], [buildPebble, 24], [buildTuft, 30], [buildFlower, 60]] as const) {
      ready(build());
      expect(triangles(build())).toBeLessThan(most);
    }
  });

  it("sorts every tree, bush and stone into one pile and only one, and adds the two trees of the riding meadow", () => {
    const groups = groupScenery();
    const s = getScenery();
    expect(groups.oaks.length + groups.poplars.length + groups.apples.length).toBe(s.trees.length + 2);
    expect(groups.bushes.length + groups.roses.length).toBe(s.bushes.length);
    expect(groups.boulders.length + groups.pebbles.length).toBe(s.rocks.length);
    for (const tree of [MEADOW_THINGS.treeWest, MEADOW_THINGS.treeEast]) expect(groups.oaks.some((t) => t.x === tree.x && t.z === tree.z)).toBe(true);
  });

  it("stands each on the ground, in more than one colour", () => {
    const groups = groupScenery();
    const object = new THREE.Object3D();
    const colours = new Set<string>();
    const color = new THREE.Color();
    groups.oaks.forEach((tree) => {
      placeTree(tree, object, color);
      expect(object.position.y).toBeCloseTo(terrainHeight(tree.x, tree.z), 5);
      colours.add(color.getHexString());
    });
    expect(colours.size).toBeGreaterThan(2);
    placeBush(groups.bushes[0], object, color);
    placeRock(groups.boulders[0], object, color, 3);
    expect(object.scale.y).toBeLessThan(object.scale.x);
    const s = getScenery();
    placeTuft(s.tufts[0], object, color);
    expect(object.position.y).toBeLessThan(s.tufts[0].y);
    const hues = new Set(s.flowers.map((flower) => (placeFlower(flower, object, color), color.getHexString())));
    expect(hues.size).toBe(4);
  });
});
