/** The trees round Friendship Field: every one of them drawn where the rules have it, and as solid as it looks. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIELD_TREES } from "@/game/chapter/fieldPlaces";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { TREE_KINDS, TREE_SIZE } from "@/game/world/airfield/scenery";
import { LEAVES } from "../worlds/airfield/palette";
import { buildFieldTrunks, fieldTrees, placeFieldTree } from "./fieldThings";

/** A tree as it is put into the scene. */
function placed(tree: (typeof FIELD_TREES)[number], index = 0): { object: THREE.Object3D; color: THREE.Color } {
  const [object, color] = [new THREE.Object3D(), new THREE.Color("#ffffff")];
  placeFieldTree(tree, object, color, index);
  return { object, color };
}

describe("the trees round Friendship Field", () => {
  it("are all drawn, each kind in one go", () => {
    const all = TREE_KINDS.flatMap((kind) => fieldTrees[kind]);
    expect(all).toHaveLength(FIELD_TREES.length);
    expect(new Set(all)).toEqual(new Set(FIELD_TREES));
    for (const kind of TREE_KINDS) expect(fieldTrees[kind].every((tree) => tree.kind === kind), kind).toBe(true);
  });

  it("stand where they grow, as big and turned as they are, in the leaves of their kind, not all in the same green", () => {
    for (const tree of FIELD_TREES) {
      const { object } = placed(tree);
      expect(object.position.toArray()).toEqual([tree.x, tree.y, tree.z]);
      expect(object.rotation.y).toBeCloseTo(tree.turn, 6);
      expect(object.scale.toArray()).toEqual([tree.size, tree.size, tree.size]);
    }
    for (const kind of TREE_KINDS) {
      const greens = new Set(fieldTrees[kind].map((tree, i) => `#${placed(tree, i).color.getHexString()}`));
      expect(greens.size, kind).toBeGreaterThan(1);
      for (const green of greens) expect(LEAVES[kind] as readonly string[]).toContain(green);
    }
  });

  it("stop Milo at the trunk, and stand in the ground all round", () => {
    const trunks = buildFieldTrunks();
    expect(trunks).toHaveLength(FIELD_TREES.length);
    for (const tree of FIELD_TREES) {
      const trunk = trunks.find(({ x, z }) => x === tree.x && z === tree.z);
      if (trunk?.shape !== "drum") throw new Error("a trunk is round");
      // No wider than what is seen of it, and about as wide.
      expect(trunk.radius / (TREE_SIZE[tree.kind].trunk * tree.size)).toBeCloseTo(1, 6);
      expect(trunk.y + trunk.half - tree.y).toBeGreaterThan(2);
      for (let i = 0; i < 12; i++) {
        const way = (i / 12) * Math.PI * 2;
        expect(trunk.y - trunk.half).toBeLessThan(fieldHeight(tree.x + trunk.radius * Math.cos(way), tree.z + trunk.radius * Math.sin(way)) - 0.1);
      }
    }
  });
});
