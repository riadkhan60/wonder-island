import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { copiesOf, hasMoved, lastPut, standOf, tintOf } from "./copies";
import { shadeNearOnly } from "./nearShade";

const geometry = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshBasicMaterial();

/** A row of boxes along x, ten metres from one to the next, each in a grey of its own, a metre over where the mesh itself is. */
function row(count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 1, 0));
    mesh.setColorAt(i, new THREE.Color(i / count, 0, 0));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.position.set(0, 0, -7);
  mesh.updateMatrixWorld();
  return mesh;
}

/** Has the sun look at the boxes round `x`, which puts those at the front of the row. */
function shadedAt(mesh: THREE.InstancedMesh, x: number): void {
  const sun = new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 60);
  sun.position.set(x, 30, 0);
  sun.lookAt(x, 0, 0);
  sun.updateMatrixWorld(true);
  const told = [null, mesh, sun, sun, geometry, material, null] as unknown as Parameters<THREE.Object3D["onBeforeShadow"]>;
  mesh.onBeforeShadow(...told);
  mesh.onAfterShadow(...told);
}

const at = (mesh: THREE.Mesh, copy: number) => new THREE.Vector3().setFromMatrixPosition(standOf(mesh, copy, new THREE.Matrix4())).toArray();
const grey = (mesh: THREE.Mesh, copy: number) => tintOf(mesh, copy, new THREE.Color()).r;

describe("the copies of a mesh", () => {
  it("are known by their number, each where it stands in the world and in its own colour", () => {
    const boxes = row(6);
    expect(copiesOf(boxes)).toBe(6);
    for (let i = 0; i < 6; i++) {
      expect(at(boxes, i)).toEqual([i * 10, 1, -7]);
      expect(grey(boxes, i)).toBeCloseTo(i / 6, 5);
    }
  });

  it("keep their numbers when they are drawn in another order, as those near Milo are first where there are shadows", () => {
    const boxes = row(6);
    shadeNearOnly(boxes);
    for (const x of [50, 20, 0]) {
      const before = boxes.instanceMatrix.array.slice();
      shadedAt(boxes, x);
      expect(boxes.instanceMatrix.array).not.toEqual(before);
      for (let i = 0; i < 6; i++) {
        expect(at(boxes, i)).toEqual([i * 10, 1, -7]);
        expect(grey(boxes, i)).toBeCloseTo(i / 6, 5);
      }
    }
  });

  it("are said to have been put somewhere else when they have, and not when only their order is another one", () => {
    const boats = row(4);
    const before = lastPut(boats);
    boats.setMatrixAt(2, new THREE.Matrix4().makeTranslation(3, 1, 0));
    boats.instanceMatrix.needsUpdate = true;
    expect(lastPut(boats)).not.toBe(before);

    const trees = row(6);
    shadeNearOnly(trees);
    const then = lastPut(trees);
    for (const x of [50, 20, 0]) {
      shadedAt(trees, x);
      expect(lastPut(trees)).toBe(then);
    }
    // Put there anew it is another number, and never one by which three counts.
    shadeNearOnly(trees);
    expect(lastPut(trees)).not.toBe(then);
    expect(Math.max(then, lastPut(trees))).toBeLessThan(0);
  });

  it("have not moved when only the place of the mesh was worked out anew and came out a hair different, as it does now and then, but have however slowly they go", () => {
    const bridge = new THREE.Mesh(geometry, material);
    bridge.position.set(3, 1, 21.5);
    bridge.rotation.y = Math.PI;
    bridge.updateMatrixWorld();
    const stood = bridge.matrixWorld.clone();
    expect(hasMoved(bridge, stood)).toBe(false);
    const hair = bridge.matrixWorld.elements;
    hair[2] += 1e-16;
    hair[12] *= 1 + Number.EPSILON;
    expect(stood.equals(bridge.matrixWorld)).toBe(false);
    expect(hasMoved(bridge, stood)).toBe(false);
    for (const go of [() => (bridge.position.x += 0.0001), () => (bridge.rotation.y += 0.0001), () => bridge.scale.multiplyScalar(1.0001)]) {
      bridge.updateMatrixWorld();
      const before = bridge.matrixWorld.clone();
      go();
      bridge.updateMatrixWorld();
      expect(hasMoved(bridge, before)).toBe(true);
    }
  });

  it("are one of what is no crowd: itself, in white", () => {
    const post = new THREE.Mesh(geometry, material);
    post.position.set(3, 2, 1);
    post.updateMatrixWorld();
    expect([copiesOf(post), at(post, 0), grey(post, 0)]).toEqual([1, [3, 2, 1], 1]);
    const before = lastPut(post);
    post.position.x = 9;
    post.updateMatrixWorld();
    // Where it is itself tells its own matrix.
    expect(lastPut(post)).toBe(before);
    // And a crowd that was given no colours is white.
    const plain = new THREE.InstancedMesh(geometry, material, 2);
    expect(grey(plain, 1)).toBe(1);
  });
});
