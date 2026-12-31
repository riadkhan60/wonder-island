"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { TREE_TRUNK, getScenery, type JungleTreeInstance, type TreeKind } from "@/game/world/jungle/scenery";
import { terrainHeight } from "@/game/world/jungle/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { settle } from "../../lib/settle";
import { buildTree } from "./models";
import { TREES } from "./palette";

const crownTints = TREES.map((hex) => new THREE.Color(hex));

function placeTree(tree: JungleTreeInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(tree.x, tree.y - 0.05, tree.z);
  object.rotation.y = tree.yaw;
  object.scale.setScalar(tree.scale);
  color.copy(crownTints[tree.tint % crownTints.length]);
  settle(object, terrainHeight, TREE_TRUNK[tree.kind] * 1.25 * tree.scale);
}

const KINDS: readonly TreeKind[] = ["canopy", "palm", "banana"];

/** The great jungle trees hung with vines, the palms and the banana plants, each kind drawn in a single call. */
export function Trees() {
  const geometries = useMemo(() => ({ canopy: buildTree("canopy"), palm: buildTree("palm"), banana: buildTree("banana") }), []);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const scenery = getScenery();
  const byKind = useMemo(() => {
    // The ring of tall palms west of the waterfall is drawn with all the other palms.
    const all = [...scenery.trees, ...scenery.ringPalms];
    return {
      canopy: all.filter((tree) => tree.kind === "canopy"),
      palm: all.filter((tree) => tree.kind === "palm"),
      banana: all.filter((tree) => tree.kind === "banana"),
    } satisfies Record<TreeKind, JungleTreeInstance[]>;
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
