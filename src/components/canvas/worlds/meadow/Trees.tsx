"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { getScenery, type AppleTreeInstance, type MapleInstance, type MapleKind } from "@/game/world/meadow/scenery";
import { Instanced } from "../../lib/Instanced";
import { sceneryMaterial } from "../../lib/materials";
import { buildAppleTree, buildMaple, MAPLE_STRETCH } from "./models";
import { MAPLES } from "./palette";

const crownTints = MAPLES.map((hex) => new THREE.Color(hex));

function placeMaple(maple: MapleInstance, object: THREE.Object3D, color: THREE.Color, index: number) {
  object.position.set(maple.x, maple.y - 0.1, maple.z);
  object.rotation.y = maple.yaw;
  // A little variety in how tall and how plump each tree is.
  const stretch = MAPLE_STRETCH.least + (((index * 37) % 17) / 17) * (MAPLE_STRETCH.most - MAPLE_STRETCH.least);
  object.scale.set(maple.scale, maple.scale * stretch, maple.scale);
  color.copy(crownTints[maple.tint % crownTints.length]);
}

function placeAppleTree(tree: AppleTreeInstance, object: THREE.Object3D) {
  object.position.set(tree.x, tree.y - 0.1, tree.z);
  object.rotation.y = tree.yaw;
  object.scale.setScalar(tree.scale);
}

const KINDS: readonly MapleKind[] = ["broad", "tall", "young"];

/** The maples in their autumn colours, each kind drawn in a single call, and the ring of apple trees. */
export function Trees() {
  const geometries = useMemo(
    () => ({ broad: buildMaple("broad"), tall: buildMaple("tall"), young: buildMaple("young"), apple: buildAppleTree() }),
    [],
  );
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry.dispose()), [geometries]);
  const scenery = getScenery();
  const byKind = useMemo(
    () =>
      ({
        broad: scenery.maples.filter((maple) => maple.kind === "broad"),
        tall: scenery.maples.filter((maple) => maple.kind === "tall"),
        young: scenery.maples.filter((maple) => maple.kind === "young"),
      }) satisfies Record<MapleKind, MapleInstance[]>,
    [scenery],
  );

  return (
    <>
      {KINDS.map((kind) => (
        <Instanced
          key={kind}
          geometry={geometries[kind]}
          material={sceneryMaterial}
          items={byKind[kind]}
          place={placeMaple}
          castShadow
          receiveShadow
        />
      ))}
      <Instanced
        geometry={geometries.apple}
        material={sceneryMaterial}
        items={scenery.appleTrees}
        place={placeAppleTree}
        castShadow
        receiveShadow
      />
    </>
  );
}
