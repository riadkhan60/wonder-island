"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type SnowTreeInstance, type SnowTreeKind } from "@/game/world/snow/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { buildFrostTree, buildPine, buildTallPine } from "./models";
import { FROST } from "./palette";

const frostTints = FROST.map((hex) => new THREE.Color(hex));

function placeTree(tree: SnowTreeInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tree.x, tree.y - 0.1, tree.z);
  object.rotation.y = tree.yaw;
  // A little variety in how tall and how plump each tree is.
  const stretch = 0.92 + (((index * 37) % 17) / 17) * 0.2;
  object.scale.set(tree.scale, tree.scale * stretch, tree.scale);
  color.copy(frostTints[tree.tint % frostTints.length]);
}

const KINDS: readonly SnowTreeKind[] = ["pine", "tall", "frost"];

/** The snowy woods: three kinds of tree, each drawn in a single call. */
export function Trees() {
  const geometries = useMemo<Record<SnowTreeKind, THREE.BufferGeometry>>(
    () => ({ pine: buildPine(), tall: buildTallPine(), frost: buildFrostTree() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const byKind = useMemo(() => {
    const { trees } = getScenery();
    return {
      pine: trees.filter((t) => t.kind === "pine"),
      tall: trees.filter((t) => t.kind === "tall"),
      frost: trees.filter((t) => t.kind === "frost"),
    } satisfies Record<SnowTreeKind, SnowTreeInstance[]>;
  }, []);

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
