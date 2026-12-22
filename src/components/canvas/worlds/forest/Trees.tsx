"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type TreeInstance, type TreeKind } from "@/game/world/forest/scenery";
import { at, ball, cone, cylinder, merge, paintGradient } from "../../lib/geometry";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { WOOD } from "../../lib/palette";
import { CANOPY } from "./palette";

/** Canopy parts are painted in greys and take their colour from the instance tint. */
const LEAF_LIGHT = "#ffffff";
const LEAF_SHADE = "#bdbdbd";
const CANOPY_SWAY = 0.045;

function trunk(height: number, top: number, bottom: number): THREE.BufferGeometry {
  return paintGradient(at(cylinder(top, bottom, height, 7, true), { p: [0, height / 2 - 0.2, 0] }), WOOD.trunkDark, WOOD.trunk);
}

function leaves(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return paintGradient(geometry, LEAF_SHADE, LEAF_LIGHT, 1, CANOPY_SWAY);
}

/** A classic lollipop tree: one big round crown with two smaller puffs. */
function buildRoundTree(): THREE.BufferGeometry {
  return merge([
    trunk(2.1, 0.17, 0.3),
    leaves(at(ball(1.3, 2), { p: [0, 2.75, 0], s: [1, 0.94, 1] })),
    leaves(at(ball(0.72, 1), { p: [0.92, 2.2, 0.3] })),
    leaves(at(ball(0.64, 1), { p: [-0.78, 2.3, -0.55] })),
  ]);
}

/** A fluffy tree made of several soft puffs, like a cloud on a stick. */
function buildCloudTree(): THREE.BufferGeometry {
  return merge([
    trunk(2.3, 0.15, 0.27),
    leaves(at(ball(1.0, 2), { p: [0, 2.7, 0] })),
    leaves(at(ball(0.82, 1), { p: [0.95, 2.35, 0.15] })),
    leaves(at(ball(0.86, 1), { p: [-0.92, 2.4, -0.2] })),
    leaves(at(ball(0.74, 1), { p: [0.1, 3.5, -0.05] })),
    leaves(at(ball(0.6, 1), { p: [-0.1, 2.3, 0.85] })),
  ]);
}

/** A pointy pine built from three stacked cones. */
function buildPineTree(): THREE.BufferGeometry {
  return merge([
    trunk(1.3, 0.2, 0.3),
    leaves(at(cone(1.2, 1.7, 9), { p: [0, 1.7, 0] })),
    leaves(at(cone(0.95, 1.5, 9), { p: [0, 2.65, 0] })),
    leaves(at(cone(0.66, 1.3, 9), { p: [0, 3.55, 0] })),
  ]);
}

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
