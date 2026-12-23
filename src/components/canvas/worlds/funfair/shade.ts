/**
 * Shadows for a crowd of things that stand still, such as the trees. A crowd
 * is drawn in one go, near and far alike; but real shadows fall only in a
 * patch of ground round Milo, and drawing the whole wood for the sun again
 * would cost as much as drawing it for the eye. So whoever is near enough to
 * throw a shadow there is kept at the front of the crowd, and the sun is shown
 * no more than those.
 */
import * as THREE from "three";

const seen = new THREE.Matrix4();
const patch = new THREE.Frustum();

/** From now on, only those of a crowd that stand near the patch of real shadows are drawn for it. They must be in their places already, and stay there. */
export function shadeNearOnly(mesh: THREE.InstancedMesh): void {
  const all = mesh.count;
  const matrices = mesh.instanceMatrix.array.slice();
  const colours = mesh.instanceColor?.array.slice();
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const rounds = Array.from({ length: all }, (_, i) => mesh.geometry.boundingSphere!.clone().applyMatrix4(seen.fromArray(matrices, i * 16)));
  /** Who stands where in the crowd now, and how many at its front are near. */
  let order = rounds.map((_, i) => i);
  let near = all;

  mesh.onBeforeShadow = (_renderer, _mesh, _camera, sun) => {
    // What is drawn now is what the graphics card was given before this frame.
    mesh.count = near;
    patch.setFromProjectionMatrix(seen.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse));
    const lit = rounds.map((round) => patch.intersectsSphere(round));
    const count = lit.filter(Boolean).length;
    if (count === near && order.slice(0, near).every((i) => lit[i])) return;
    order = [...order.filter((i) => lit[i]), ...order.filter((i) => !lit[i])];
    near = count;
    order.forEach((i, to) => {
      mesh.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), to * 16);
      if (colours) mesh.instanceColor!.array.set(colours.subarray(i * 3, i * 3 + 3), to * 3);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  mesh.onAfterShadow = () => {
    mesh.count = all;
  };
}
