/** What stands round Friendship Field: the airfield's own trees, in little groups along the rim of the plain. */
import type * as THREE from "three";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { FIELD_TREES, type FieldTree } from "@/game/chapter/fieldPlaces";
import { TREE_KINDS, TREE_SIZE, type TreeKind } from "@/game/world/airfield/scenery";
import { rooted, type Solid } from "../lib/solids";
import { LEAVES } from "../worlds/airfield/palette";

/** Those of each kind, to be drawn in one go. */
export const fieldTrees = Object.fromEntries(TREE_KINDS.map((kind) => [kind, FIELD_TREES.filter((tree) => tree.kind === kind)])) as Record<TreeKind, FieldTree[]>;

export function placeFieldTree({ x, y, z, kind, size, turn }: FieldTree, object: THREE.Object3D, color: THREE.Color, index: number): void {
  object.position.set(x, y, z);
  object.rotation.set(0, turn, 0);
  object.scale.setScalar(size);
  const greens = LEAVES[kind];
  color.set(greens[index % greens.length]);
}

/** What stops Milo of them. */
export const buildFieldTrunks = (): Solid[] => FIELD_TREES.map((tree) => rooted("tree", tree, TREE_SIZE[tree.kind].trunk * tree.size, 3, fieldHeight));
