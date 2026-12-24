/** Soft shadows on the water: they tell a child where in the air she is, and what a cloud is over. */
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { BOAT, isletOf, seaHeight } from "@/game/chapter/sea";
import type { DrawnCloud, DrawnGreat } from "./cloudMeshes";
import { SeaShadows } from "./seaShadows";
import { newLook } from "./snoring";

const materials = { plane: new THREE.MeshBasicMaterial(), cloud: new THREE.MeshBasicMaterial() };
const clouds = GUEST_WORLDS.map((world, i): DrawnCloud => ({ ...isletOf(world), world, y: BOAT.deck, yaw: 0, boat: i === 0 ? 1 : 0, ...newLook() }));
const great: DrawnGreat = { x: 0, y: BOAT.deck, z: 0, yaw: 0, ...newLook() };
const at = (x: number, y: number, z: number, yaw = 0) => ({ x, y, z, yaw, pitch: 0.4, roll: 0.9 });

function shadowOf(mesh: THREE.InstancedMesh, i: number) {
  const [matrix, place, turn, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  mesh.getMatrixAt(i, matrix);
  matrix.decompose(place, turn, size);
  return { place, size, up: new THREE.Vector3(0, 1, 0).applyQuaternion(turn), nose: new THREE.Vector3(0, 0, 1).applyQuaternion(turn) };
}
/** The water is drawn first of all that can be seen through. */
const WATER = 1;
const meshes = (shadows: SeaShadows) => shadows.group.children as THREE.InstancedMesh[];

describe("shadows on the sea", () => {
  it("her own lies flat on the water right under her, turned as she is, however she leans", () => {
    const shadows = new SeaShadows(materials);
    shadows.draw(at(60, 22, 40, 0.8), clouds, great);
    const { place, up, nose } = shadowOf(meshes(shadows)[0], 0);
    expect(Math.hypot(place.x - 60, place.z - 40)).toBeLessThan(0.3);
    expect(place.y).toBeGreaterThan(0.02);
    expect(place.y).toBeLessThan(0.12);
    expect(up.y).toBeCloseTo(1, 6);
    expect(Math.atan2(nose.x, nose.z)).toBeCloseTo(0.8, 6);
  });

  it("and on the ground where there is an island under her, never under it", () => {
    const shadows = new SeaShadows(materials);
    for (const world of ["beach", "peaks", "castle"] as const) {
      const { x, z } = isletOf(world);
      for (const [dx, dz] of [[0, 0], [8, 3], [-6, 9], [14, 0]]) {
        shadows.draw(at(x + dx, 20, z + dz), clouds, great);
        const { place } = shadowOf(meshes(shadows)[0], 0);
        expect(place.y - Math.max(0, seaHeight(x + dx, z + dz)), world).toBeCloseTo(0.05, 2);
      }
    }
  });

  it("every cloud has one on the water under it, bigger while it sleeps, and the great one the biggest", () => {
    const shadows = new SeaShadows(materials);
    shadows.draw(at(60, 22, 40), clouds, great);
    const mesh = meshes(shadows)[1];
    expect(mesh.count).toBe(GUEST_WORLDS.length + 1);
    // After the water, and handed to the graphics card anew each time.
    for (const one of meshes(shadows)) expect(one.renderOrder).toBeGreaterThan(WATER);
    const was = meshes(shadows).map((one) => one.instanceMatrix.version);
    shadows.draw(at(61, 22, 40), clouds, great);
    meshes(shadows).forEach((one, i) => expect(one.instanceMatrix.version).toBeGreaterThan(was[i]));
    clouds.forEach(({ x, z }, i) => {
      const { place, up } = shadowOf(mesh, i);
      expect([place.x, place.z]).toEqual([Math.fround(x), Math.fround(z)]);
      expect(place.y).toBeGreaterThan(0.01);
      expect(place.y).toBeLessThan(0.12);
      expect(up.y).toBeCloseTo(1, 6);
    });
    const [awake, asleep, greatest] = [0, 1, GUEST_WORLDS.length].map((i) => shadowOf(mesh, i).size.x);
    expect(awake).toBeGreaterThan(8);
    expect(asleep).toBeGreaterThan(awake * 1.7);
    expect(greatest).toBeGreaterThan(asleep * 1.4);
    // Two drawings, whatever there is.
    expect(shadows.group.children).toHaveLength(2);
    expect(mesh.frustumCulled).toBe(false);
  });

  it("lets go of all that was made for them", () => {
    const shadows = new SeaShadows(materials);
    const gone = meshes(shadows).map((mesh) => vi.spyOn(mesh, "dispose"));
    shadows.dispose();
    for (const one of gone) expect(one).toHaveBeenCalledOnce();
  });
});
