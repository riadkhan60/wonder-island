import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shadeNearOnly } from "./shade";

/** A row of balls along x, ten metres from one to the next, each in a grey of its own. */
function row(count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial(), count);
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 0, 0));
    mesh.setColorAt(i, new THREE.Color(i / count, 0, 0));
  }
  shadeNearOnly(mesh);
  return mesh;
}

/** The sun straight over a place, seeing eight metres to either side of it. */
function sunOver(x: number): THREE.OrthographicCamera {
  const sun = new THREE.OrthographicCamera(-8, 8, 8, -8, 1, 60);
  sun.position.set(x, 30, 0);
  sun.lookAt(x, 0, 0);
  sun.updateMatrixWorld(true);
  return sun;
}

/** Has a frame's shadows drawn, and says what was drawn for them: where each thing stands, and its colour. What the graphics card holds then is what the crowd was before the frame. */
function shadows(mesh: THREE.InstancedMesh, sun: THREE.Camera): { x: number; grey: number }[] {
  type Told = Parameters<THREE.Object3D["onBeforeShadow"]>;
  const told = [null, mesh, sun, sun, mesh.geometry, mesh.material, null] as unknown as Told;
  const held = Array.from({ length: mesh.count }, (_, i) => standing(mesh, i));
  mesh.onBeforeShadow(...told);
  const drawn = held.slice(0, mesh.count);
  mesh.onAfterShadow(...told);
  return drawn;
}

function standing(mesh: THREE.InstancedMesh, i: number): { x: number; grey: number } {
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  mesh.getMatrixAt(i, matrix);
  mesh.getColorAt(i, colour);
  return { x: matrix.elements[12], grey: colour.r };
}

const whereabouts = (drawn: { x: number }[]) => drawn.map(({ x }) => x).sort((a, b) => a - b);

describe("shadows of a crowd of things that stand still", () => {
  it("are drawn only of those near enough to throw one where there are shadows, from the second frame on", () => {
    const mesh = row(12);
    // The first frame draws them all: which are near is found out while it is drawn.
    expect(shadows(mesh, sunOver(50))).toHaveLength(12);
    expect(whereabouts(shadows(mesh, sunOver(50)))).toEqual([50]);
    expect(whereabouts(shadows(mesh, sunOver(65)))).toEqual([50]);
    expect(whereabouts(shadows(mesh, sunOver(65)))).toEqual([60, 70]);
    // Nobody near, and back again.
    shadows(mesh, sunOver(400));
    expect(shadows(mesh, sunOver(400))).toHaveLength(0);
    shadows(mesh, sunOver(0));
    expect(whereabouts(shadows(mesh, sunOver(0)))).toEqual([0]);
  });

  it("leave the crowd whole for the eye: every one of them is still there, in its own colour", () => {
    const mesh = row(12);
    for (const x of [50, 65, 65, 110, 0, 400, 30]) {
      shadows(mesh, sunOver(x));
      expect(mesh.count).toBe(12);
      const all = Array.from({ length: 12 }, (_, i) => standing(mesh, i));
      expect(whereabouts(all)).toEqual(Array.from({ length: 12 }, (_, i) => i * 10));
      for (const { x: at, grey } of all) expect(grey).toBeCloseTo(at / 10 / 12, 5);
    }
  });

  it("send nothing new to the graphics card while Milo stays among the same things", () => {
    const mesh = row(12);
    shadows(mesh, sunOver(50));
    const sent = mesh.instanceMatrix.version;
    for (const x of [50, 50.4, 49.7, 50.1]) shadows(mesh, sunOver(x));
    expect(mesh.instanceMatrix.version).toBe(sent);
    shadows(mesh, sunOver(90));
    expect(mesh.instanceMatrix.version).toBeGreaterThan(sent);
  });
});
