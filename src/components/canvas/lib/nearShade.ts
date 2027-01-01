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
import { SUN } from "@/game/world/light";
import { SUN_SHADOW } from "../world/sunShadow";

const seen = new THREE.Matrix4();
const patch = new THREE.Frustum();

/** How a model is cut down to what throws its shadow, and made whole again straight after (see `CHEAP_SHADOW`). */
export type Cut = Pick<THREE.Object3D, "onBeforeShadow" | "onAfterShadow">;

/** Once the patch of real shadows has moved so far, in metres, it is found out again who stands near it. */
const MOVED = 1;
/** Whoever is so near to the patch, in metres, counts as near: more than it moves before that is found out and has reached the graphics card. */
const NEAR = 2;

/** Whether the sun looks at another patch than it did: from another side, at a bigger or smaller one, or at one more than `MOVED` away. Both are what it sees, as `projection × view`. */
function elsewhere(before: THREE.Matrix4, now: THREE.Matrix4): boolean {
  const [a, b] = [before.elements, now.elements];
  let moved = 0;
  for (let row = 0; row < 3; row++) {
    let size = 0;
    for (let i = row; i < 12; i += 4) {
      if (Math.abs(a[i] - b[i]) > 1e-6) return true;
      size += b[i] * b[i];
    }
    moved += (a[12 + row] - b[12 + row]) ** 2 / size;
  }
  return moved > MOVED * MOVED;
}

/** Where each of a crowd stands for good, as the sixteen numbers of a matrix, and the three of its colour. */
export interface AsPut {
  readonly places: ArrayLike<number>;
  readonly colours?: ArrayLike<number>;
  /** Another number each time a crowd is put there: below nought, and so none of those by which three counts. */
  readonly times: number;
}

const crowds = new WeakMap<THREE.Object3D, AsPut>();
let times = 0;

/**
 * A crowd that is drawn in another order as Milo walks, in the order in which
 * they were put there: for whoever wants to know one of them again. Of all
 * others it says nothing, as they keep to their order.
 */
export const asPut = (mesh: THREE.Object3D): AsPut | undefined => crowds.get(mesh);

/** From now on, only those of a crowd that stand near the patch of real shadows are drawn for it, each cut down to what throws its shadow. They must be in their places already, and stay there. */
export function shadeNearOnly(mesh: THREE.InstancedMesh, cut?: Cut): void {
  const all = mesh.count;
  const matrices = mesh.instanceMatrix.array.slice();
  const colours = mesh.instanceColor?.array.slice();
  crowds.set(mesh, { places: matrices, colours, times: --times });
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const rounds = Array.from({ length: all }, (_, i) => {
    const round = mesh.geometry.boundingSphere!.clone().applyMatrix4(seen.fromArray(matrices, i * 16));
    round.radius += NEAR;
    return round;
  });
  /** Who stands where in the crowd now, and how many at its front are near. */
  let order = rounds.map((_, i) => i);
  let near = all;
  /** What the sun saw when it was last found out who is near. */
  const then = new THREE.Matrix4();

  mesh.onBeforeShadow = (...told) => {
    cut?.onBeforeShadow.apply(mesh, told);
    // What is drawn now is what the graphics card was given before this frame.
    mesh.count = near;
    const sun = told[3];
    seen.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    if (!elsewhere(then, seen)) return;
    then.copy(seen);
    patch.setFromProjectionMatrix(seen);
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
  mesh.onAfterShadow = (...told) => {
    mesh.count = all;
    cut?.onAfterShadow.apply(mesh, told);
  };
}

/** How the sun sees the world: so much of the way across its light, and up it, for each metre along the axes. */
const LEVEL = Math.hypot(SUN.x, SUN.z);
const LONG = Math.hypot(SUN.x, SUN.y, SUN.z);
const ACROSS = { x: SUN.z / LEVEL, z: -SUN.x / LEVEL } as const;
const UP = { x: (-SUN.x * SUN.y) / (LEVEL * LONG), y: LEVEL / LONG, z: (-SUN.z * SUN.y) / (LEVEL * LONG) } as const;
/** The patch of real shadows is tried in places so many metres apart. */
const STEP = 8;

/** How many of a crowd are drawn for the patch of real shadows at the most, wherever Milo takes it: never fewer than really are. `radius` is how far each of them reaches round its middle. */
export function mostShaded(crowd: readonly { x: number; y: number; z: number; radius: number }[]): number {
  const seen = crowd.map(({ x, y, z, radius }) => ({ u: x * ACROSS.x + z * ACROSS.z, v: x * UP.x + y * UP.y + z * UP.z, reach: SUN_SHADOW.extent + radius + NEAR + STEP / 2 }));
  const [left, right] = [Math.min(...seen.map(({ u }) => u)), Math.max(...seen.map(({ u }) => u))];
  const [low, high] = [Math.min(...seen.map(({ v }) => v)), Math.max(...seen.map(({ v }) => v))];
  let most = 0;
  for (let u = left; u < right + STEP; u += STEP) {
    for (let v = low; v < high + STEP; v += STEP) {
      let near = 0;
      for (const one of seen) if (Math.abs(one.u - u) < one.reach && Math.abs(one.v - v) < one.reach) near++;
      most = Math.max(most, near);
    }
  }
  return most;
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
