"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BOW_AT, buildBow } from "./bow";

/** A big pastel rainbow over the north of the island. */
export function Rainbow() {
  const { geometry, material } = useMemo(() => {
    const geometry = buildBow();
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    material.name = "rainbow";
    return { geometry, material };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return <mesh geometry={geometry} material={material} position={[BOW_AT.x, BOW_AT.y, BOW_AT.z]} renderOrder={2} />;
}
