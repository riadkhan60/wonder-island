"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type TreeInstance, type TreeKind } from "@/game/world/valley/scenery";
import { terrainHeight } from "@/game/world/valley/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { settle } from "../../lib/settle";
import { buildTree } from "./models";
import { TREES } from "./palette";

const crownTints = TREES.map((hex) => new THREE.Color(hex));

function placeTree(tree: TreeInstance, object: THREE.Object3D, color: THREE.Color) {
  object.position.set(tree.x, tree.y - 0.05, tree.z);
  object.rotation.y = tree.yaw;
  object.scale.setScalar(tree.scale);
  color.copy(crownTints[tree.tint % crownTints.length]);
  settle(object, terrainHeight, 0.35 * tree.scale);
}

const KINDS: readonly TreeKind[] = ["palm", "cycad", "pine"];

/** The palms, cycads and pines of the valley, each kind drawn in a single call. */
export function Trees() {
  const geometries = useMemo(() => ({ palm: buildTree("palm"), cycad: buildTree("cycad"), pine: buildTree("pine") }), []);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const scenery = getScenery();
  const byKind = useMemo(() => {
    // The ring of tall pines behind Benny is drawn with all the other pines.
    const all = [...scenery.trees, ...scenery.groveTrees];
    return {
      palm: all.filter((tree) => tree.kind === "palm"),
      cycad: all.filter((tree) => tree.kind === "cycad"),
      pine: all.filter((tree) => tree.kind === "pine"),
    } satisfies Record<TreeKind, TreeInstance[]>;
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
