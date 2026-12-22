import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BUSH_SIZE, CLUTTER_SIZE, getScenery, TREE_SIZE, type TreeKind } from "@/game/world/railway/scenery";
import { buildBush, buildChurn, buildCrate, buildPebble, buildRock, buildSleeperStack, buildTree, buildTuft, CLUTTER_HEIGHT } from "./models";
import { groupScenery, placeBush, placeRock, placeThing, placeTree, placeTuft, TUFT_SINK } from "./placing";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** How far a model reaches from its upright middle line, and its foot and top. */
function size(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  let reach = 0;
  for (let i = 0; i < p.count; i++) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
  g.computeBoundingBox();
  return { reach, foot: g.boundingBox!.min.y, top: g.boundingBox!.max.y };
}

describe("what grows and lies about at Whistle Junction", () => {
  it.each(["oak", "poplar"] as TreeKind[])("grows an %s as big as the map says, on a trunk that reaches into the ground", (kind) => {
    const tree = size(buildTree(kind));
    expect(tree.reach).toBeLessThanOrEqual(TREE_SIZE[kind].reach);
    expect(tree.reach).toBeGreaterThan(TREE_SIZE[kind].reach * 0.85);
    expect(tree.top).toBeLessThanOrEqual(TREE_SIZE[kind].height);
    expect(tree.top).toBeGreaterThan(TREE_SIZE[kind].height * 0.9);
    expect(tree.foot).toBeLessThan(-0.05);
  });

  it("keeps an oak's crown over Milo's head, so he never walks into its leaves at the trunk", () => {
    const tree = buildTree("oak");
    const { position, traits } = tree.attributes;
    for (let i = 0; i < position.count; i++) if (traits.getX(i) > 0.5) expect(position.getY(i)).toBeGreaterThan(1.7);
  });

  it("grows bushes no bigger than the map says, some of them in flower", () => {
    for (const flowers of [false, true]) {
      const bush = size(buildBush(flowers));
      expect(bush.reach).toBeLessThanOrEqual(BUSH_SIZE.reach + 0.02);
      expect(bush.top).toBeLessThanOrEqual(BUSH_SIZE.height + 0.06);
    }
    expect(triangles(buildBush(true))).toBeGreaterThan(triangles(buildBush(false)));
  });

  it("stands churns, crates and stacks of sleepers on the ground, as far across and as high as what stops Milo", () => {
    for (const [kind, build] of [["churn", buildChurn], ["crate", buildCrate], ["stack", buildSleeperStack]] as const) {
      const thing = size(build());
      expect(thing.reach, kind).toBeLessThanOrEqual(CLUTTER_SIZE[kind] + 0.02);
      expect(thing.reach, kind).toBeGreaterThan(CLUTTER_SIZE[kind] * 0.8);
      expect(Math.abs(thing.top - CLUTTER_HEIGHT[kind]), kind).toBeLessThan(0.09);
      expect(thing.foot, kind).toBeLessThan(0.01);
    }
  });

  it("draws all of it cheaply enough for a phone", () => {
    const { oaks, poplars, bushes, flowering, boulders, pebbles, tufts, churns, crates, stacks } = groupScenery();
    const cost =
      oaks.length * triangles(buildTree("oak")) + poplars.length * triangles(buildTree("poplar")) + bushes.length * triangles(buildBush(false)) + flowering.length * triangles(buildBush(true)) +
      boulders.length * triangles(buildRock()) + pebbles.length * triangles(buildPebble()) + tufts.length * triangles(buildTuft()) +
      churns.length * triangles(buildChurn()) + crates.length * triangles(buildCrate()) + stacks.length * triangles(buildSleeperStack());
    expect(cost).toBeLessThan(110000);
  });
});

describe("where it all stands", () => {
  it("sorts everything into piles and loses nothing", () => {
    const all = getScenery();
    const g = groupScenery();
    expect(g.oaks.length + g.poplars.length).toBe(all.trees.length);
    expect(g.bushes.length + g.flowering.length).toBe(all.bushes.length);
    expect(g.boulders.length + g.pebbles.length).toBe(all.rocks.length);
    expect(g.churns.length + g.crates.length + g.stacks.length).toBe(all.clutter.length);
    expect(g.tufts).toBe(all.tufts);
    for (const pile of Object.values(g)) expect(pile.length).toBeGreaterThan(0);
  });

  it("puts each just where the map says", () => {
    const { oaks, bushes, boulders, tufts, crates } = groupScenery();
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    placeTree(oaks[0], o, c);
    expect(o.position.toArray()).toEqual([oaks[0].x, oaks[0].y, oaks[0].z]);
    expect(o.scale.x).toBe(oaks[0].scale);
    placeBush(bushes[0], o, c);
    expect(o.rotation.y).toBe(bushes[0].yaw);
    placeRock(boulders[0], o, c, 0);
    expect(o.scale.y).toBeCloseTo(boulders[0].scale * boulders[0].squash, 9);
    placeTuft(tufts[0], o, c);
    expect(o.position.y).toBeCloseTo(tufts[0].y - TUFT_SINK * tufts[0].scale, 9);
    placeThing(crates[0], o);
    expect(o.position.x).toBe(crates[0].x);
  });
});
