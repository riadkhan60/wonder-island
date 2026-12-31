"use client";

import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { propMaterial } from "./materials";
import { nearPartsShaded } from "./nearShade";

/**
 * One model of an island, however long and wide, built where it stands there
 * already. For its shadow only the stretch of it near Milo is drawn, as real
 * shadows fall nowhere else. What stops Milo at it is among the island's solids.
 */
export function Model({ build }: { build: () => THREE.BufferGeometry }) {
  const geometry = useMemo(() => build(), [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh ref={nearPartsShaded} geometry={geometry} material={propMaterial} castShadow receiveShadow />;
}
