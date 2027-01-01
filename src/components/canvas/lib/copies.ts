/**
 * The copies of a mesh that is drawn many times over, for whoever follows
 * them. A crowd that throws shadows is drawn in another order every few steps
 * that Milo walks (see `nearShade`): which of them is which does not change by
 * that here, and nobody is said to have moved.
 */
import type * as THREE from "three";
import { asPut } from "./nearShade";

const isCrowd = (mesh: THREE.Mesh): mesh is THREE.InstancedMesh => (mesh as THREE.InstancedMesh).isInstancedMesh === true;

/** How many there are: one, of what is no crowd. */
export const copiesOf = (mesh: THREE.Mesh): number => (isCrowd(mesh) ? mesh.count : 1);

/** Another number as soon as any of them may have been put somewhere else. Whether the mesh itself has been tells `hasMoved`. */
export const lastPut = (mesh: THREE.Mesh): number => (isCrowd(mesh) ? (asPut(mesh)?.times ?? mesh.instanceMatrix.version) : 0);

/** Where a thing stands is worked out anew for each picture, and comes out a hair different now and then. So little is no movement. */
const HAIR = 1e-7;

/** Whether a mesh is somewhere else than it stood, or turned, or of another size. */
export function hasMoved(mesh: THREE.Mesh, stood: THREE.Matrix4): boolean {
  const is = mesh.matrixWorld.elements;
  const was = stood.elements;
  for (let i = 0; i < 16; i++) if (Math.abs(is[i] - was[i]) > HAIR) return true;
  return false;
}

/** Where one of them stands in the world. */
export function standOf(mesh: THREE.Mesh, copy: number, stand: THREE.Matrix4): THREE.Matrix4 {
  if (!isCrowd(mesh)) return stand.copy(mesh.matrixWorld);
  stand.fromArray(asPut(mesh)?.places ?? mesh.instanceMatrix.array, copy * 16);
  return stand.premultiply(mesh.matrixWorld);
}

/** The colour of its own that one of them has, or white. */
export function tintOf(mesh: THREE.Mesh, copy: number, tint: THREE.Color): THREE.Color {
  const colours = isCrowd(mesh) ? (asPut(mesh)?.colours ?? mesh.instanceColor?.array) : undefined;
  return colours ? tint.setRGB(colours[copy * 3], colours[copy * 3 + 1], colours[copy * 3 + 2]) : tint.set(0xffffff);
}
