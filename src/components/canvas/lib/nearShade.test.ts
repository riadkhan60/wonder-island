import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { describe, expect, it } from "vitest";
import { shadeNearOnly, shadeNearParts } from "./nearShade";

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

describe("shadows for many things in one piece", () => {
  /** A row of boxes along x, ten metres from one to the next, all in one geometry, with or without an index. */
  function wall(count: number, indexed: boolean): THREE.Mesh {
    const boxes = Array.from({ length: count }, (_, i) => new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).translate(i * 10, 0, 0));
    const merged = mergeGeometries(boxes)!;
    const mesh = new THREE.Mesh(indexed ? merged : merged.toNonIndexed(), new THREE.MeshBasicMaterial());
    shadeNearParts(mesh);
    return mesh;
  }
  /** Which boxes the sun is shown any of, and how many corners of each: a whole one has 324. */
  function shown(mesh: THREE.Mesh, sun: THREE.Camera): Map<number, number> {
    type Told = Parameters<THREE.Object3D["onBeforeShadow"]>;
    const told = [null, mesh, sun, sun, mesh.geometry, mesh.material, null] as unknown as Told;
    mesh.onBeforeShadow(...told);
    const { start, count } = mesh.geometry.drawRange;
    mesh.onAfterShadow(...told);
    const { index, attributes } = mesh.geometry;
    const boxes = new Map<number, number>();
    for (let i = start; i < start + count; i++) {
      const box = Math.round(attributes.position.getX(index ? index.getX(i) : i) / 10);
      boxes.set(box, (boxes.get(box) ?? 0) + 1);
    }
    return boxes;
  }

  it("shows the sun every bit that is near, and little that is not", () => {
    for (const indexed of [true, false]) {
      const mesh = wall(20, indexed);
      expect(shown(mesh, sunOver(50)).get(5)).toBe(324);
      expect(shown(mesh, sunOver(50)).size).toBeLessThan(8);
      // Half-way between two both can throw a shadow there.
      const between = shown(mesh, sunOver(125));
      expect([between.get(12), between.get(13)]).toEqual([324, 324]);
      expect(shown(mesh, sunOver(900)).size).toBe(0);
    }
  });

  it("draws all of it for the eye again afterwards", () => {
    const mesh = wall(6, true);
    shown(mesh, sunOver(0));
    expect(mesh.geometry.drawRange).toEqual({ start: 0, count: Infinity });
  });
});
