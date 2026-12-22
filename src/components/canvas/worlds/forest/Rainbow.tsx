"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { merge, paint } from "../../lib/geometry";
import { RAINBOW } from "../../lib/palette";

/** A big pastel rainbow over the north of the island. */
export function Rainbow() {
  const { geometry, material } = useMemo(() => {
    const bands = RAINBOW.map((color, i) => {
      const outer = 100 - i * 2.6;
      return paint(new THREE.RingGeometry(outer - 2.6, outer, 48, 1, 0, Math.PI).deleteAttribute("uv"), color);
    });
    const geometry = merge(bands);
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

  return <mesh geometry={geometry} material={material} position={[6, -14, -210]} renderOrder={2} />;
}
