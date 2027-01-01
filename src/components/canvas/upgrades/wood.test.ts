import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { OnTheChip } from "@/test/chip";
import { finish } from "../lib/background";
import { at, ball, madeOf, paint } from "../lib/geometry";
import { sceneryMaterial } from "../lib/materials";
import { REACH } from "./grove";
import { leafMaterial, leafShadeMaterial, leafUniforms, shadeUniforms } from "./leafCards";
import { coatUniforms } from "./leafCoat";
import { RUN } from "./leafPoints";
import { grownWood, standOf, type Wood } from "./wood";

const crown = () => madeOf(paint(at(ball(1.3, 2), { p: [0, 3, 0] }), "#ffffff", 1, 0.045), "crown");

const trees = (...places: [number, number][]) => {
  const mesh = new THREE.InstancedMesh(crown(), sceneryMaterial, places.length);
  places.forEach(([x, z], i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(x, 0, z));
    mesh.setColorAt(i, new THREE.Color(1, 0.5, 0.25));
  });
  return mesh;
};

const camera = (x = 0, z = 0) => {
  const eye = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 900);
  eye.position.set(x, 3, z);
  eye.lookAt(x, 3, z + 10);
  eye.updateMatrixWorld();
  return eye;
};

const wood = (strength: 1 | 2, mesh: THREE.Mesh, room = 44_000): Wood => {
  const grown = finish(grownWood([mesh], strength, room));
  if (!grown) throw new Error("No wood has grown.");
  return grown;
};

/** The sun's own camera, straight above a place. */
const sun = (x: number, z: number) => {
  const eye = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 100);
  eye.position.set(x, 50, z);
  eye.lookAt(x, 0, z);
  eye.updateMatrixWorld();
  return eye;
};

describe("where a mesh stands", () => {
  it("is where its copies are, seen from the world it is in", () => {
    const mesh = trees([5, 0], [0, 7]);
    new THREE.Group().add(mesh).position.set(100, 0, 0);
    const leaves = { cards: new Float32Array(16), parts: [] };
    const stand = standOf(mesh, leaves);
    expect(stand.count).toBe(2);
    expect(stand.matrices[12]).toBe(105);
    expect(stand.matrices[16 + 14]).toBe(7);
    expect(Array.from(stand.colors!).slice(0, 3)).toEqual([1, 0.5, 0.25]);
    expect(stand.sways).toBe(true);
  });

  it("leaves out copies that are not drawn, and a single model stands still", () => {
    const mesh = trees([5, 0], [0, 7]);
    mesh.count = 1;
    expect(standOf(mesh, { cards: new Float32Array(16), parts: [] }).count).toBe(1);
    const single = new THREE.Mesh(crown());
    single.position.set(1, 2, 3);
    const stand = standOf(single, { cards: new Float32Array(16), parts: [] });
    expect(stand.count).toBe(1);
    expect(Array.from(stand.matrices).slice(12, 15)).toEqual([1, 2, 3]);
    expect(stand.colors).toBeUndefined();
    expect(stand.sways).toBe(false);
  });
});

describe("the leaves of all trees of an island", () => {
  it("are none where no trees are", () => {
    expect(finish(grownWood([new THREE.Mesh(new THREE.BoxGeometry())], 2, 44_000))).toBeNull();
    expect(finish(grownWood([], 2, 44_000))).toBeNull();
  });

  it("are one mesh, and one more for their shadows on High alone", () => {
    const [medium, high] = [wood(1, trees([0, 8])), wood(2, trees([0, 8]))];
    expect(medium.meshes.map(({ material }) => material)).toEqual([leafMaterial]);
    expect(medium.meshes[0].castShadow).toBe(false);
    expect(high.meshes.length).toBe(2);
    expect(high.meshes[0].castShadow).toBe(false);
    expect(high.meshes[1].castShadow).toBe(true);
    expect(high.meshes[1].customDepthMaterial).toBe(leafShadeMaterial);
    for (const mesh of high.meshes) expect(mesh.frustumCulled).toBe(false);
  });

  it("are drawn where the camera looks, one triangle for each card", () => {
    const grown = wood(2, trees([0, 8], [0, -8]));
    const copies = () => (grown.meshes[0].geometry as THREE.InstancedBufferGeometry).instanceCount;
    expect(copies()).toBe(0);
    grown.look(camera());
    const one = copies();
    expect(one).toBeGreaterThan(300);
    expect(one % RUN).toBe(0);
    grown.look(camera(0, -16));
    expect(copies()).toBeGreaterThan(one);
    expect(leafUniforms.uEye.value.z).toBe(-16);
    expect(grown.meshes[0].geometry.attributes.position.count).toBe(3);
  });

  it("are sent to the graphics card again only when the list is another", () => {
    const grown = wood(2, trees([0, 8], [0, 20]));
    const run = grown.meshes[0].geometry.attributes.run as THREE.InstancedBufferAttribute;
    const listed = () => ((grown.meshes[0].geometry as THREE.InstancedBufferGeometry).instanceCount / RUN) * 2;
    const chip = new OnTheChip(run);
    const eye = camera();
    grown.look(eye);
    expect(chip.draw()).toBe(listed());
    grown.look(eye);
    expect(chip.draw()).toBe(0);
    // Past the first tree, of which nothing is to be seen now: and no more of the list is sent than there is.
    grown.look(camera(0, 12));
    expect(chip.draw()).toBe(listed());
    expect(chip.numbers).toEqual(Array.from(run.array));
  });

  it("throw shadows only while the sun looks, and only where it looks", () => {
    const grown = wood(2, trees([0, 8], [0, 60]));
    const [, shade] = grown.meshes;
    const copies = () => (shade.geometry as THREE.InstancedBufferGeometry).instanceCount;
    const shine = (x: number, z: number) => {
      const eye = sun(x, z);
      shade.onBeforeShadow(null as never, shade as never, null as never, eye, shade.geometry, null as never, null as never);
      const lit = copies();
      shade.onAfterShadow(null as never, shade as never, null as never, eye, shade.geometry, null as never, null as never);
      return lit;
    };
    grown.look(camera());
    shine(0, 8);
    grown.look(camera());
    const lit = shine(0, 8);
    expect(lit).toBeGreaterThan(30);
    expect(lit).toBeLessThan(400);
    expect(copies()).toBe(0);
    shine(500, 0);
    grown.look(camera());
    expect(shine(500, 0)).toBe(0);
  });

  it("are thinner on an island with little room, their shadows as well", () => {
    const thick = trees(...Array.from({ length: 60 }, (_, i): [number, number] => [(i % 8) * 4 - 14, Math.floor(i / 8) * 4]));
    wood(2, thick);
    expect(leafUniforms.uReach.value.toArray()).toEqual([REACH[2].full, REACH[2].last, 1]);
    const dark = shadeUniforms.uReach.value.z;
    wood(2, thick, 9000);
    expect(leafUniforms.uReach.value.z).toBeLessThan(0.7);
    expect(shadeUniforms.uReach.value.z).toBeCloseTo(dark * leafUniforms.uReach.value.z);
  });

  it("take no more room on the graphics card than what can ever be shown of them", () => {
    const thick = trees(...Array.from({ length: 60 }, (_, i): [number, number] => [(i % 8) * 4 - 14, Math.floor(i / 8) * 4]));
    // So large that its cards fill many rows of the picture they are kept in.
    thick.geometry = madeOf(paint(at(ball(6, 3), { p: [0, 9, 0] }), "#ffffff", 1, 0.045), "crown");
    const rows = () => (leafUniforms.uCards.value!.image as { height: number }).height;
    wood(2, thick, 1_000_000);
    expect(leafUniforms.uReach.value.z).toBe(1);
    const all = rows();
    expect(all).toBeGreaterThan(7);
    wood(2, thick, 60_000);
    const { z: thin } = leafUniforms.uReach.value;
    expect(thin).toBeLessThan(0.6);
    expect(rows()).toBeLessThanOrEqual(Math.ceil(all * thin * 1.2));
    expect(rows()).toBeGreaterThanOrEqual(Math.floor(all * thin));
  });

  it("never take more than their room", () => {
    const thick = trees(...Array.from({ length: 200 }, (_, i): [number, number] => [(i % 14) * 3 - 20, Math.floor(i / 14) * 3]));
    const grown = wood(2, thick, 6000);
    for (const z of [-20, -5, 0, 10]) {
      grown.look(camera(0, z));
      expect((grown.meshes[0].geometry as THREE.InstancedBufferGeometry).instanceCount).toBeLessThanOrEqual(6000);
    }
  });

  it("lets the crowns know how far their cards reach and how many have come out, and that they are gone in the end", () => {
    const grown = wood(2, trees([0, 6]));
    leafUniforms.uGrown.value = 0.5;
    grown.look(camera());
    expect(coatUniforms.uLeafReach.value.toArray()).toEqual([REACH[2].full, REACH[2].last, 0.5]);
    grown.dispose();
    expect(coatUniforms.uLeafReach.value.z).toBe(0);
  });
});
