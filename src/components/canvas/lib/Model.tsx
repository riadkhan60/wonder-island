"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { useRugged } from "../upgrades/useRugged";
import { propMaterial } from "./materials";
import { nearPartsShaded } from "./nearShade";
import { useSceneWorld } from "./sceneWorld";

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
  return <mesh key={shape.uuid} ref={nearPartsShaded} geometry={shape} material={propMaterial} castShadow receiveShadow />;
}
