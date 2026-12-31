"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { TREE_TRUNK, getScenery, type SavannaTreeInstance, type TreeKind } from "@/game/world/savanna/scenery";
import { terrainHeight } from "@/game/world/savanna/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { settle } from "../../lib/settle";
import { buildTree } from "./models";
import { TREES } from "./palette";

const crownTints = TREES.map((hex) => new THREE.Color(hex));

function placeTree(tree: SavannaTreeInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(tree.x, tree.y - 0.05, tree.z);
  object.rotation.y = tree.yaw;
  object.scale.setScalar(tree.scale);
  color.copy(crownTints[tree.tint % crownTints.length]);
  settle(object, terrainHeight, TREE_TRUNK[tree.kind] * 1.25 * tree.scale);
}

const KINDS: readonly TreeKind[] = ["acacia", "baobab", "palm"];

/** The acacias, little baobabs and fan palms of the savanna, each kind drawn in a single call. */
export function Trees() {
  const geometries = useMemo(() => ({ acacia: buildTree("acacia"), baobab: buildTree("baobab"), palm: buildTree("palm") }), []);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const scenery = getScenery();
  const byKind = useMemo(() => {
    // The ring of acacias behind Gigi is drawn with all the other acacias.
    const all = [...scenery.trees, ...scenery.groveTrees];
    return {
      acacia: all.filter((tree) => tree.kind === "acacia"),
      baobab: all.filter((tree) => tree.kind === "baobab"),
      palm: all.filter((tree) => tree.kind === "palm"),
    } satisfies Record<TreeKind, SavannaTreeInstance[]>;
  }, [scenery]);

  return (
    <>
      {KINDS.map((kind) => (
        <Instanced
          key={kind}
          geometry={geometries[kind]}
          material={sceneryMaterial}
          items={byKind[kind]}
          place={placeTree}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}
