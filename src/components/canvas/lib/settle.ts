import * as THREE from "three";

/** So many points round the rim of a foot are looked at. */
const ROUND = 8;

/** On a very steep bank it goes down by no more than so much of its width: a low bush would be swallowed. */
const MOST = 0.45;

/** The lowest ground under the rim of a foot that is `foot` wide, or under its middle. */
export function lowestUnder(ground: (x: number, z: number) => number, x: number, z: number, foot: number): number {
  let lowest = ground(x, z);
  for (let i = 0; i < ROUND; i++) {
    const angle = (i / ROUND) * Math.PI * 2;
    lowest = Math.min(lowest, ground(x + Math.cos(angle) * foot, z + Math.sin(angle) * foot));
  }
  return lowest;
}

/**
 * Lets something that grows on a slope down to the lowest ground under the
 * rim of its foot. Set at the height of the ground under its middle, a wide
 * bush or a thick trunk would hang in the air on the downhill side; like this
 * it stands a little way in the slope on the other side, as a real one does.
 * On flat ground nothing changes. `foot` is how wide it is at the ground.
 */
export function settle(object: THREE.Object3D, ground: (x: number, z: number) => number, foot: number): void {
  const { x, z } = object.position;
  object.position.y -= Math.min(ground(x, z) - lowestUnder(ground, x, z, foot), foot * MOST);
}

const UP = new THREE.Vector3(0, 1, 0);
const way = new THREE.Vector3();
const lean = new THREE.Quaternion();

/** Lays something flat and `reach` wide down on the ground it is on, leaning as the ground leans, so that no side of it goes under. */
export function layOn(object: THREE.Object3D, ground: (x: number, z: number) => number, reach: number, yaw: number): void {
  const { x, z } = object.position;
  way.set(ground(x - reach, z) - ground(x + reach, z), 2 * reach, ground(x, z - reach) - ground(x, z + reach)).normalize();
  object.quaternion.setFromAxisAngle(UP, yaw).premultiply(lean.setFromUnitVectors(UP, way));
}
