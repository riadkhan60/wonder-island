import type * as THREE from "three";

/** Tells of a model that it lies on the ground for somebody to use, though it is painted like what grows there. No grass comes up through it (see `upgrades/bare.ts`). */
export function laidDown(model: THREE.BufferGeometry): THREE.BufferGeometry {
  model.userData.laid = true;
  return model;
}

/** Whether that was told of a model. */
export const isLaidDown = (model: THREE.BufferGeometry): boolean => model.userData.laid === true;
