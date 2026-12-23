"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { CHEAP_SHADOW } from "./shadows";

export interface InstancedProps<T> {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: readonly T[];
  /**
   * Positions one instance. `object` starts at the origin with no rotation
   * and scale 1; `color` starts white.
   */
  place: (item: T, object: THREE.Object3D, color: THREE.Color, index: number) => void;
  /** Fraction of the items that are drawn; lets graphics quality thin out decoration. */
  density?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/**
 * Draws many copies of one geometry in a single draw call. The instances are
 * static: their matrices are written once and never touched again.
 */
export function Instanced<T>({
  geometry,
  material,
  items,
  place,
  density = 1,
  castShadow = false,
  receiveShadow = false,
}: InstancedProps<T>) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < items.length; i++) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      tint.set(0xffffff);
      place(items[i], dummy, tint, i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, place]);

  if (items.length === 0) return null;
  const count = Math.max(0, Math.min(items.length, Math.round(items.length * density)));
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      count={count}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      {...CHEAP_SHADOW}
    />
  );
}
