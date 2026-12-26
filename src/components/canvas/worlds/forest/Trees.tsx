"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type TreeInstance, type TreeKind } from "@/game/world/forest/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { buildCloudTree, buildPineTree, buildRoundTree } from "./models";
import { CANOPY } from "./palette";

const tintColors = CANOPY.map((hex) => new THREE.Color(hex));

function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tree.x, tree.y - 0.1, tree.z);
  object.rotation.y = tree.yaw;
  // A little variety in how tall and how plump each tree is.
  const stretch = 0.92 + ((index * 37) % 17) / 17 * 0.2;
  object.scale.set(tree.scale, tree.scale * stretch, tree.scale);
  color.copy(tintColors[tree.tint % tintColors.length]);
}

/** The forest: three kinds of tree, each drawn in a single call. */
export function Trees() {
  const geometries = useMemo<Record<TreeKind, THREE.BufferGeometry>>(
    () => ({ round: buildRoundTree(), cloud: buildCloudTree(), pine: buildPineTree() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const byKind = useMemo(() => {
    const { trees } = getScenery();
    return {
      round: trees.filter((t) => t.kind === "round"),
      cloud: trees.filter((t) => t.kind === "cloud"),
      pine: trees.filter((t) => t.kind === "pine"),
    } satisfies Record<TreeKind, TreeInstance[]>;
  }, []);

  return (
    <>
      {(["round", "cloud", "pine"] as const).map((kind) => (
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
