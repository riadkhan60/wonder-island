/** The bubbles of all snores and the notes in them, in two draws. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { isletOf } from "@/game/chapter/sea";
import { snoreAt, snoresOf } from "@/game/chapter/snores";
import { SnoreMeshes } from "./snoreMeshes";
import { SNORE } from "./snoring";

const forest = isletOf("forest");
const eye = (x: number, y: number, z: number, to: [number, number, number]) => {
  const camera = new THREE.PerspectiveCamera(50, 1.8, 0.1, 1200);
  camera.position.set(x, y, z);
  camera.lookAt(...to);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
};
const above = eye(forest.x, 60, forest.z + 70, [forest.x, 5, forest.z]);
const placesIn = (mesh: THREE.InstancedMesh) =>
  Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    matrix.decompose(at, turn, size);
    return { at, turn, size };
  });
const parts = (meshes: SnoreMeshes) => Object.fromEntries(meshes.group.children.map((mesh) => [mesh.name, mesh as THREE.InstancedMesh]));

describe("the snores as they are drawn", () => {
  it("float where the rules have them, each with its note, which looks at whoever looks", () => {
    const meshes = new SnoreMeshes();
    const sea: SeaState = { ...newSea([], 0), now: 7 };
    meshes.draw(sea, above);
    const { bubbles, notes } = parts(meshes);
    const mine = Array.from({ length: snoresOf("forest") }, (_, i) => snoreAt("forest", i, 7));
    for (const { x, y, z } of mine) {
      const at = new THREE.Vector3(x, y, z);
      const bubble = placesIn(bubbles).find((one) => one.at.distanceTo(at) < 1e-3);
      expect(bubble).toBeDefined();
      expect(bubble!.size.x).toBeGreaterThan(SNORE.radius * 0.9);
      const note = placesIn(notes).find((one) => one.at.distanceTo(at) < 1e-3)!;
      const looks = new THREE.Vector3(0, 0, 1).applyQuaternion(note.turn);
      expect(looks.angleTo(above.position.clone().sub(at))).toBeLessThan(0.35);
    }
  });

  it("are gone as soon as they have popped, one by one, and with the last of them the island has none", () => {
    const meshes = new SnoreMeshes();
    const sea = newSea([], 0);
    const count = () => {
      meshes.draw(now, above);
      const { bubbles } = parts(meshes);
      return placesIn(bubbles).filter(({ at }) => Math.hypot(at.x - forest.x, at.z - forest.z) < 60).length;
    };
    let now: SeaState = { ...sea, now: 20 };
    const all = count();
    expect(all).toBe(snoresOf("forest"));
    for (let i = 1; i <= all; i++) {
      now = { ...now, islands: { ...now.islands, forest: { ...now.islands.forest, popped: now.islands.forest.popped.map((_, k) => (k < i ? 10 : null)) } } };
      expect(count()).toBe(all - i);
    }
    // A note is still on its way up when its bubble has gone.
    now = { ...now, islands: { ...now.islands, forest: { ...now.islands.forest, stage: "waking", popped: now.islands.forest.popped.map(() => 19.5) } } };
    expect(count()).toBe(0);
    const { notes } = parts(meshes);
    const flying = placesIn(notes).filter(({ at }) => Math.hypot(at.x - forest.x, at.z - forest.z) < 60);
    expect(flying).toHaveLength(all);
    expect(flying[0].at.y).toBeGreaterThan(snoreAt("forest", 0, 19.5).y + 1);
  });

  it("are not drawn for islands that are far off, nor when nothing snores any more", () => {
    const meshes = new SnoreMeshes();
    meshes.draw(newSea([], 0), eye(0, 30, 0, [0, 25, 200]));
    const { bubbles, notes } = parts(meshes);
    // Even in the opposite direction there is an island or two in sight, but not all eleven of the outer ring.
    expect(bubbles.count).toBeLessThan(30);
    // And from right across the sea nobody could tell them from specks.
    meshes.draw(newSea([], 0), eye(0, 40, 900, [0, 0, 0]));
    expect(bubbles.count + notes.count).toBe(0);
    meshes.draw(newSea([...GUEST_WORLDS], 0), above);
    expect(bubbles.visible).toBe(false);
    expect(notes.visible).toBe(false);
    expect(meshes.group.children).toHaveLength(2);
  });
});
