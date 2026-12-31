import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getScenery, type ClutterInstance } from "@/game/world/town/scenery";
import { PALLET_HEIGHT } from "./models";
import { BUSHES, LEAVES, PIPES, ROCKS, TUFTS } from "./palette";
import { groupScenery, placeBricks, placeBush, placeCone, placePallet, placePipes, placeRock, placeTree, placeTuft, TUFT_SINK } from "./placing";

/** Where a place callback puts one item: the object it moved and the colour it chose. */
function placed<T>(place: (item: T, object: THREE.Object3D, color: THREE.Color, index: number) => void, item: T, index = 0) {
  const object = new THREE.Object3D();
  const color = new THREE.Color(0, 0, 0);
  place(item, object, color, index);
  return { object, color };
}

const hex = (color: THREE.Color) => `#${color.getHexString()}`;

describe("putting the town's scenery in its place", () => {
  const scenery = getScenery();
  const groups = groupScenery();

  it("places every item where the scenery says, turned and scaled", () => {
    const plain = (item: ClutterInstance, object: THREE.Object3D) => {
      expect(object.position.x).toBeCloseTo(item.x, 9);
      expect(object.position.y).toBeCloseTo(item.y, 9);
      expect(object.position.z).toBeCloseTo(item.z, 9);
      expect(object.rotation.y).toBeCloseTo(item.yaw, 9);
      expect(object.rotation.x).toBe(0);
      expect(object.rotation.z).toBe(0);
    };
    const evenly = (object: THREE.Object3D, scale: number) => {
      expect(object.scale.x).toBeCloseTo(scale, 9);
      expect(object.scale.y).toBeCloseTo(scale, 9);
      expect(object.scale.z).toBeCloseTo(scale, 9);
    };
    for (const tree of scenery.trees) {
      const { object } = placed(placeTree, tree);
      plain(tree, object);
      evenly(object, tree.scale);
    }
    for (const bush of scenery.bushes) {
      const { object } = placed(placeBush, bush);
      // On a slope a bush stands at the lowest ground under its foot.
      expect(object.position.y).toBeLessThanOrEqual(bush.y);
      expect(object.position.y).toBeGreaterThan(bush.y - 0.5);
      plain({ ...bush, y: object.position.y }, object);
      evenly(object, bush.scale);
    }
    scenery.rocks.forEach((rock, i) => {
      const { object } = placed(placeRock, rock, i);
      plain(rock, object);
      expect(object.scale.x).toBeCloseTo(rock.scale, 9);
      expect(object.scale.y).toBeCloseTo(rock.scale * rock.squash, 9);
      expect(object.scale.z).toBeCloseTo(rock.scale, 9);
    });
    for (const [things, place] of [
      [scenery.cones, placeCone],
      [scenery.bricks, placeBricks],
      [scenery.pipes, placePipes],
    ] as const) {
      expect(things.length).toBeGreaterThan(5);
      for (const thing of things) {
        const { object } = placed(place as (item: ClutterInstance, object: THREE.Object3D, color: THREE.Color) => void, thing);
        plain(thing, object);
        evenly(object, thing.scale);
      }
    }
    for (const tuft of scenery.tufts) {
      const { object } = placed(placeTuft, tuft);
      expect(object.position.x).toBeCloseTo(tuft.x, 9);
      expect(object.position.y).toBeCloseTo(tuft.y - TUFT_SINK * tuft.scale, 9);
      expect(object.position.z).toBeCloseTo(tuft.z, 9);
      expect(object.rotation.y).toBeCloseTo(tuft.yaw, 9);
      evenly(object, tuft.scale);
    }
  });

  it("sinks each tuft a little into the ground, so no blade starts in the air", () => {
    expect(TUFT_SINK).toBeGreaterThan(0);
    expect(TUFT_SINK).toBeLessThan(0.1);
  });

  it("puts every tree, bush and stone in exactly one pile, by its kind", () => {
    expect(groups.round.length + groups.tall.length).toBe(scenery.trees.length);
    expect(groups.round.every((tree) => tree.kind === "round")).toBe(true);
    expect(groups.tall.every((tree) => tree.kind === "tall")).toBe(true);
    expect(groups.bushes.length + groups.flowering.length).toBe(scenery.bushes.length);
    expect(groups.bushes.every((bush) => !bush.flowers)).toBe(true);
    expect(groups.flowering.every((bush) => bush.flowers)).toBe(true);
    expect(groups.boulders.length + groups.pebbles.length).toBe(scenery.rocks.length);
    expect(groups.boulders.every((rock) => rock.solid)).toBe(true);
    expect(groups.pebbles.every((rock) => !rock.solid)).toBe(true);
    for (const pile of [groups.round, groups.tall, groups.bushes, groups.flowering, groups.boulders, groups.pebbles]) expect(pile.length).toBeGreaterThan(0);
  });

  it("stacks each pile of pallets one on another, as many as the scenery says, each a pallet higher than the one under it", () => {
    const layers = scenery.pallets.reduce((sum, stack) => sum + stack.layers, 0);
    expect(groups.pallets).toHaveLength(layers);
    let next = 0;
    for (const stack of scenery.pallets) {
      for (let layer = 0; layer < stack.layers; layer++) {
        const pallet = groups.pallets[next++];
        const { object } = placed(placePallet, pallet);
        expect(object.position.x).toBeCloseTo(stack.x, 9);
        expect(object.position.z).toBeCloseTo(stack.z, 9);
        expect(object.position.y).toBeCloseTo(stack.y + layer * PALLET_HEIGHT * stack.scale, 9);
        expect(object.scale.x).toBeCloseTo(stack.scale, 9);
        expect(object.scale.y).toBeCloseTo(stack.scale, 9);
        // Stacked by hand: each a little askew, but not so much that it overhangs the room the stack has.
        expect(Math.abs(object.rotation.y - stack.yaw)).toBeLessThan(0.12);
      }
    }
    // Some stacks stand more than one high.
    expect(scenery.pallets.some((stack) => stack.layers > 1)).toBe(true);
  });

  it("colours each tree, bush, tuft and stack of pipes its own tint, and gives every stone a grey of its own", () => {
    for (const tree of scenery.trees) expect(hex(placed(placeTree, tree).color)).toBe(LEAVES[tree.tint]);
    for (const bush of scenery.bushes) expect(hex(placed(placeBush, bush).color)).toBe(BUSHES.greens[bush.tint]);
    for (const tuft of scenery.tufts) expect(hex(placed(placeTuft, tuft).color)).toBe(TUFTS[tuft.tint]);
    for (const pipes of scenery.pipes) expect(hex(placed(placePipes, pipes).color)).toBe(PIPES.colours[pipes.tint]);
    // Every tint is used.
    expect(new Set(scenery.trees.map((tree) => tree.tint)).size).toBe(LEAVES.length);
    expect(new Set(scenery.bushes.map((bush) => bush.tint)).size).toBe(BUSHES.greens.length);
    const light = new THREE.Color(ROCKS.light);
    const dark = new THREE.Color(ROCKS.dark);
    const greys = new Set<string>();
    groups.boulders.forEach((rock, i) => {
      const { color } = placed(placeRock, rock, i);
      greys.add(hex(color));
      // Between the light grey and the dark one.
      for (const channel of ["r", "g", "b"] as const) {
        expect(color[channel]).toBeLessThanOrEqual(Math.max(light[channel], dark[channel]) + 1e-6);
        expect(color[channel]).toBeGreaterThanOrEqual(Math.min(light[channel], dark[channel]) - 1e-6);
      }
    });
    expect(greys.size).toBeGreaterThanOrEqual(4);
  });
});
