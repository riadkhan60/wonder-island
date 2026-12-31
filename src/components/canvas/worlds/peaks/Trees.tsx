"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type PeakTreeInstance } from "@/game/world/peaks/scenery";
import { terrainHeight } from "@/game/world/peaks/terrain";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { settle } from "../../lib/settle";
import { buildBirch, buildFir, buildSpruce } from "./models";
import { NEEDLES } from "./palette";

/** The five ways a tree can look: a fir or a spruce with or without snow on its branches, and a birch. */
type TreeLook = "fir" | "snowyFir" | "spruce" | "snowySpruce" | "birch";

const LOOKS: readonly TreeLook[] = ["fir", "snowyFir", "spruce", "snowySpruce", "birch"];

function lookOf(tree: PeakTreeInstance): TreeLook {
  if (tree.kind === "birch") return "birch";
  if (tree.kind === "fir") return tree.snowy ? "snowyFir" : "fir";
  return tree.snowy ? "snowySpruce" : "spruce";
}

const tints = {
  fir: NEEDLES.fir.map((hex) => new THREE.Color(hex)),
  spruce: NEEDLES.spruce.map((hex) => new THREE.Color(hex)),
  birch: NEEDLES.birch.map((hex) => new THREE.Color(hex)),
};

function placeTree(tree: PeakTreeInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(tree.x, tree.y - 0.1, tree.z);
  object.rotation.y = tree.yaw;
  // A little variety in how tall each tree is; the tests that keep crowns clear of the cable car allow for the tallest.
  const stretch = 0.92 + (((index * 37) % 17) / 17) * 0.2;
  object.scale.set(tree.scale, tree.scale * stretch, tree.scale);
  const greens = tints[tree.kind];
  color.copy(greens[tree.tint % greens.length]);
  settle(object, terrainHeight, 0.3 * tree.scale);
}

/** The mountain's woods: firs and spruces, snowy higher up, and birches lower down, each look drawn in a single call. */
export function Trees() {
  const geometries = useMemo<Record<TreeLook, THREE.BufferGeometry>>(
    () => ({
      fir: buildFir(false),
      snowyFir: buildFir(true),
      spruce: buildSpruce(false),
      snowySpruce: buildSpruce(true),
      birch: buildBirch(),
    }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const byLook = useMemo(() => {
    const groups = Object.fromEntries(LOOKS.map((look) => [look, [] as PeakTreeInstance[]])) as Record<TreeLook, PeakTreeInstance[]>;
    for (const tree of getScenery().trees) groups[lookOf(tree)].push(tree);
    return groups;
  }, []);

  return (
    <>
      {LOOKS.map((look) => (
        <Instanced
          key={look}
          geometry={geometries[look]}
          material={sceneryMaterial}
          items={byLook[look]}
          place={placeTree}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}
