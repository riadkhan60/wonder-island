/**
 * Shadows for what is drawn in one go, near and far alike: a crowd of things
 * that stand still, such as the trees, or many things joined into one piece,
 * such as the tents and the stalls. Real shadows fall only in a patch of ground
 * round Milo, and drawing all of it for the sun again would cost as much as
 * drawing it for the eye. So the sun is shown no more than what is near enough
 * to throw a shadow there: whoever is near is kept at the front of a crowd, and
 * of one piece only the stretch is drawn that holds everything near.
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

/** So many corners of a piece are looked at together: a hundred and sixty triangles. */
const BIT = 480;

/** The same for a mesh in the scene, given to it as its `ref`. */
export const nearPartsShaded = (mesh: THREE.Mesh | null): void => {
  if (mesh) shadeNearParts(mesh);
};

/** From now on, only the stretch of a piece that holds all of it near the patch of real shadows is drawn for it. The piece must stay where it is. */
export function shadeNearParts(mesh: THREE.Mesh): void {
  const { geometry } = mesh;
  const { index } = geometry;
  const { position } = geometry.attributes;
  const total = index ? index.count : position.count;
  const point = new THREE.Vector3();
  const box = new THREE.Box3();
  const rounds: THREE.Sphere[] = [];
  mesh.updateMatrixWorld();
  for (let from = 0; from < total; from += BIT) {
    box.makeEmpty();
    for (let i = from; i < Math.min(total, from + BIT); i++) box.expandByPoint(point.fromBufferAttribute(position, index ? index.getX(i) : i));
    rounds.push(box.getBoundingSphere(new THREE.Sphere()).applyMatrix4(mesh.matrixWorld));
  }
  mesh.onBeforeShadow = (_renderer, _mesh, _camera, sun) => {
    patch.setFromProjectionMatrix(seen.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse));
    let [first, last] = [-1, -1];
    rounds.forEach((round, i) => {
      if (!patch.intersectsSphere(round)) return;
      if (first < 0) first = i;
      last = i;
    });
    if (first < 0) geometry.setDrawRange(0, 0);
    else geometry.setDrawRange(first * BIT, Math.min(total, (last + 1) * BIT) - first * BIT);
  };
  mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
}
