import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { describe, expect, it, vi } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { SUN } from "@/game/world/light";
import { SUN_SHADOW } from "../world/sunShadow";
import { ball, part } from "./geometry";
import { asPut, mostShaded, shadeNearOnly, shadeNearParts } from "./nearShade";
import { CHEAP_SHADOW, withSimpleShadow } from "./shadows";

/** A row of balls along x, ten metres from one to the next, each in a grey of its own; of which only the first few may be drawn. */
function row(count: number, drawn = count): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial(), count);
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 0, 0));
    mesh.setColorAt(i, new THREE.Color(i / count, 0, 0));
  }
  mesh.count = drawn;
  shadeNearOnly(mesh);
  return mesh;
}

/** The sun straight over a place, seeing six metres to either side of it, or as far as asked. */
function sunOver(x: number, far = 6): THREE.OrthographicCamera {
  const sun = new THREE.OrthographicCamera(-far, far, far, -far, 1, 60);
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

  it("leave it to be asked where each of them was put, and in which colour, whatever order they are drawn in now", () => {
    const mesh = row(12);
    const before = asPut(mesh)!;
    for (const x of [50, 110, 0]) {
      shadows(mesh, sunOver(x));
      expect(asPut(mesh)).toBe(before);
      for (let i = 0; i < 12; i++) {
        expect(before.places[i * 16 + 12]).toBe(i * 10);
        expect(before.colours![i * 3]).toBeCloseTo(i / 12, 5);
      }
    }
    // Put anew they are another crowd; and who keeps to one order has nothing to tell.
    shadeNearOnly(mesh);
    expect(asPut(mesh)).not.toBe(before);
    expect(asPut(new THREE.InstancedMesh(mesh.geometry, mesh.material, 3))).toBeUndefined();
  });

  it("send nothing new to the graphics card while Milo stays among the same things", () => {
    const mesh = row(12);
    shadows(mesh, sunOver(50));
    const sent = mesh.instanceMatrix.version;
    for (const x of [50, 50.4, 49.7, 50.1, 50.9, 49.2]) shadows(mesh, sunOver(x));
    expect(mesh.instanceMatrix.version).toBe(sent);
    shadows(mesh, sunOver(90));
    expect(mesh.instanceMatrix.version).toBeGreaterThan(sent);
  });

  it("never miss anybody who throws one as Milo walks on, though it is only now and then found out who is near", () => {
    const mesh = row(12);
    const asked = vi.spyOn(THREE.Frustum.prototype, "intersectsSphere");
    shadows(mesh, sunOver(0));
    let [frames, looked] = [0, 0];
    for (let x = 0; x < 110; x += 0.4) {
      asked.mockClear();
      const drawn = whereabouts(shadows(mesh, sunOver(x)));
      frames++;
      if (asked.mock.calls.length > 0) looked++;
      for (let at = 0; at < 120; at += 10) if (Math.abs(at - x) < 7) expect(drawn, `${x.toFixed(1)}: the one at ${at}`).toContain(at);
      expect(drawn.length).toBeLessThan(4);
    }
    expect(looked).toBeLessThan(frames / 2);
    expect(looked).toBeGreaterThan(frames / 4);
    // While he stands there nobody asks at all.
    asked.mockClear();
    for (let i = 0; i < 20; i++) shadows(mesh, sunOver(109.6));
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();
  });

  it("take in more of them as soon as the sun sees more ground", () => {
    const mesh = row(12);
    for (let i = 0; i < 2; i++) shadows(mesh, sunOver(50));
    shadows(mesh, sunOver(50, 25));
    expect(whereabouts(shadows(mesh, sunOver(50, 25)))).toEqual([30, 40, 50, 60, 70]);
  });

  it("are never drawn of those that are left out of the picture", () => {
    const mesh = row(12, 5);
    shadows(mesh, sunOver(50));
    expect(shadows(mesh, sunOver(50))).toHaveLength(0);
    shadows(mesh, sunOver(35, 15));
    expect(whereabouts(shadows(mesh, sunOver(35, 15)))).toEqual([20, 30, 40]);
    expect(mesh.count).toBe(5);
    expect(whereabouts(Array.from({ length: 5 }, (_, i) => standing(mesh, i)))).toEqual([0, 10, 20, 30, 40]);
  });

  it("are thrown by the simpler shape that a model has brought along for them", () => {
    const model = withSimpleShadow(part(ball(1, 3), "#ffffff"), part(ball(0.9, 1), "#ffffff"));
    const mesh = new THREE.InstancedMesh(model, new THREE.MeshBasicMaterial(), 3);
    for (let i = 0; i < 3; i++) mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 0, 0));
    shadeNearOnly(mesh, CHEAP_SHADOW);
    const seen = { ...model.drawRange };
    type Told = Parameters<THREE.Object3D["onBeforeShadow"]>;
    const sun = sunOver(10);
    const told = [null, mesh, sun, sun, model, mesh.material, null] as unknown as Told;
    for (const near of [3, 1]) {
      mesh.onBeforeShadow(...told);
      expect([mesh.count, model.drawRange.start]).toEqual([near, seen.count]);
      expect(model.drawRange.count).toBeLessThan(seen.count / 3);
      mesh.onAfterShadow(...told);
      expect([mesh.count, { ...model.drawRange }]).toEqual([3, seen]);
    }
  });
});

describe("how many of a crowd can throw a shadow at one time", () => {
  const stand = (x: number, z: number, y = 0, radius = 1) => ({ x, y, z, radius });
  const cluster = (x: number, count: number) => Array.from({ length: count }, (_, i) => stand(x + (i % 5) * 3, Math.floor(i / 5) * 3));

  it("is all of a small crowd, and of two far apart the bigger one", () => {
    expect(mostShaded([])).toBe(0);
    expect(mostShaded(cluster(0, 30))).toBe(30);
    expect(mostShaded([...cluster(0, 12), ...cluster(300, 17)])).toBe(17);
  });

  it("is no more than find room where real shadows fall", () => {
    // One every four metres, four hundred metres long, and straight across the sun's way.
    const long = Math.hypot(SUN.x, SUN.z);
    const across = Array.from({ length: 101 }, (_, i) => stand((i * 4 * SUN.z) / long, (-i * 4 * SUN.x) / long));
    expect(mostShaded(across)).toBeGreaterThanOrEqual((SUN_SHADOW.extent * 2) / 4);
    expect(mostShaded(across)).toBeLessThanOrEqual((SUN_SHADOW.extent * 2) / 4 + 5);
  });

  it("is never fewer than really are, wherever the shadows fall", () => {
    const chance = createRng(7);
    const crowd = Array.from({ length: 160 }, () => stand(randRange(chance, -90, 90), randRange(chance, -90, 90), randRange(chance, 0, 25), randRange(chance, 0.5, 6)));
    const most = mostShaded(crowd);
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial(), crowd.length);
    crowd.forEach(({ x, y, z, radius }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(radius, radius, radius).setPosition(x, y, z)));
    shadeNearOnly(mesh);
    let found = 0;
    for (let i = 0; i < 300; i++) {
      const at = new THREE.Vector3(randRange(chance, -90, 90), randRange(chance, 0, 20), randRange(chance, -90, 90));
      const { extent } = SUN_SHADOW;
      const sun = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 1, 400);
      sun.position.set(SUN.x, SUN.y, SUN.z).multiplyScalar(200).add(at);
      sun.lookAt(at);
      sun.updateMatrixWorld(true);
      shadows(mesh, sun);
      const drawn = shadows(mesh, sun).length;
      expect(drawn).toBeLessThanOrEqual(most);
      found = Math.max(found, drawn);
    }
    expect(found).toBeGreaterThan(most * 0.8);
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
