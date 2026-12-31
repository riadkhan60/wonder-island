"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { useRugged } from "../upgrades/useRugged";
import { propMaterial } from "./materials";
import { shadeNearParts } from "./nearShade";
import { useSceneWorld } from "./sceneWorld";
import { standsHere } from "./standing";

/** For a mesh that was built where it stands, given to it as its `ref`: its shadow is drawn only near Milo, and leaves may grow on it. */
export const inPlace = (mesh: THREE.Mesh) => {
  shadeNearParts(mesh);
  return standsHere(mesh);
};

/**
 * One model of an island, however long and wide, built where it stands there
 * already. For its shadow only the stretch of it near Milo is drawn, as real
 * shadows fall nowhere else. What stops Milo at it is among the island's solids.
 */
export function Model({ build }: { build: () => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const world = useSceneWorld();
  const drawn = useMemo(() => ({ ground: (x: number, z: number) => world.terrainHeight(x, z) }), [world]);
  const shape = useRugged(geometry, drawn);
  // A mesh of its own for another shape, as it is told by its corners which stretch of it is near.
  return <mesh key={shape.uuid} ref={inPlace} geometry={shape} material={propMaterial} castShadow receiveShadow />;
}
