/** What of an island is seen in its water at all, and how much of the water each thing would fill. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildHeightGrid } from "@/game/world/heights";
import { shoreOf } from "./shore";
import { coatsMaterial, propMaterial, roadMaterial, rugMaterial, solidMaterial } from "../../lib/materials";
import { canBeSeen, fillerOf, isLand, NOT_IN_WATER } from "./things";

/** Land 1 m high to the left of x = 0, water to the right of it. */
const grid = buildHeightGrid((x) => (x < 0 ? 1 : -2), 120, 120);
const fills = fillerOf(grid, 0, shoreOf(grid, 0));
/** A thing on the ground so far from the water, so wide and so high. */
const thing = (away: number, wide: number, high: number, up = away > 0 ? 1 : -0.2) => new THREE.Box3(new THREE.Vector3(-away - wide / 2, up, -wide / 2), new THREE.Vector3(-away + wide / 2, up + high, wide / 2));

describe("what fills the water", () => {
  it("is what stands at it and in it, the more the wider and the higher it is", () => {
    expect(fills(thing(2, 3, 5), false)).toBeGreaterThan(8);
    expect(fills(thing(2, 3, 5), false)).toBeGreaterThan(fills(thing(2, 1.5, 5), false) * 1.7);
    expect(fills(thing(2, 3, 5), false)).toBeGreaterThan(fills(thing(2, 3, 3), false));
    expect(fills(thing(-6, 2, 2), true)).toBeGreaterThan(1.5);
  });

  it("is less and less of a thing the further it stands behind the shore, and nothing in the end", () => {
    let before = Infinity;
    for (const away of [2, 12, 18, 23, 27]) {
      const now = fills(thing(away, 3, 6), false);
      expect(now).toBeLessThan(before);
      before = now;
    }
    expect(fills(thing(30, 3, 6), false)).toBe(0);
    // A tower is seen from further away than a tree.
    expect(fills(thing(30, 6, 18), false)).toBeGreaterThan(10);
  });

  it("is four times as much of what stands in the water itself, for there a thing meets its picture", () => {
    // A boat, or a post in the harbour, is missed sooner than a tree three times as high on the land.
    expect(fills(thing(-6, 2, 1), false)).toBeGreaterThan(fills(thing(2, 2, 3), false));
    expect(fills(thing(-6, 2, 1), false)).toBeCloseTo(4 * fills(thing(-6, 2, 1, 0.4), false) * (0.8 / 1), 6);
  });

  it("is nothing of what lies flat on the land or on the water, or is as small as a flower", () => {
    expect(fills(thing(6, 10, 0.2), false)).toBe(0);
    expect(fills(thing(-6, 2, 0.12, 0), false)).toBe(0);
    expect(fills(thing(0.5, 0.3, 0.35), false)).toBe(0);
  });

  it("is nothing of what lies under the water", () => {
    expect(fills(thing(-9, 4, 1, -2), false)).toBe(0);
  });

  it("is nothing of a bird in the air, but all of a roof that something holds up", () => {
    expect(fills(thing(-5, 2, 1, 9), true)).toBe(0);
    expect(fills(thing(2, 5, 3, 7), false)).toBeGreaterThan(5);
    // Low over the water it is seen again.
    expect(fills(thing(-5, 2, 1, 2), true)).toBeGreaterThan(1);
  });

  it("is told beyond the land as well, where all is sea", () => {
    expect(fills(thing(-200, 4, 3), true)).toBeGreaterThan(8);
  });
});

describe("what can be seen in the water", () => {
  const box = new THREE.BoxGeometry();
  const mesh = (material: THREE.Material | THREE.Material[], geometry: THREE.BufferGeometry = box) => new THREE.Mesh(geometry, material as THREE.Material);

  it("is what is painted and solid, and what shines", () => {
    expect(canBeSeen(mesh(new THREE.MeshLambertMaterial()))).toBe(true);
    expect(canBeSeen(mesh(new THREE.MeshBasicMaterial()))).toBe(true);
    expect(canBeSeen(new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), 3))).toBe(true);
  });

  it("is nothing one sees through, nothing hidden, and nothing with a shader of its own", () => {
    expect(canBeSeen(mesh(new THREE.MeshBasicMaterial({ transparent: true })))).toBe(false);
    expect(canBeSeen(mesh(new THREE.MeshLambertMaterial({ visible: false })))).toBe(false);
    expect(canBeSeen(mesh(new THREE.MeshLambertMaterial({ alphaTest: 0.5 })))).toBe(false);
    expect(canBeSeen(mesh(new THREE.MeshLambertMaterial({ alphaToCoverage: true })))).toBe(false);
    expect(canBeSeen(mesh(new THREE.ShaderMaterial()))).toBe(false);
    expect(canBeSeen(mesh([new THREE.MeshLambertMaterial()]))).toBe(false);
  });

  it("is nothing that lies on the ground like paint, by its name in the game", () => {
    for (const material of [roadMaterial, rugMaterial, coatsMaterial]) expect(canBeSeen(mesh(material)), material.name).toBe(false);
    for (const material of [propMaterial, solidMaterial]) expect(canBeSeen(mesh(material)), material.name).toBe(true);
  });

  it("is nothing without corners, no batch, and nothing that asks to be left out", () => {
    expect(canBeSeen(mesh(new THREE.MeshLambertMaterial(), new THREE.BufferGeometry()))).toBe(false);
    expect(canBeSeen(new THREE.BatchedMesh(1, 3, 3))).toBe(false);
    const shy = mesh(new THREE.MeshLambertMaterial());
    shy.userData.mirrored = false;
    expect(canBeSeen(shy)).toBe(false);
  });

  it("does not take the land for a thing on it", () => {
    const land = new THREE.BoxGeometry();
    for (const layer of ["trail", "under"]) land.setAttribute(layer, land.attributes.normal);
    const ground = mesh(new THREE.MeshLambertMaterial(), land);
    expect(isLand(ground)).toBe(true);
    expect(canBeSeen(ground)).toBe(false);
    expect(isLand(mesh(new THREE.MeshLambertMaterial()))).toBe(false);
  });
});

describe("an arrow that shows a child the way", () => {
  // In the water it would point the other way, and whoever looks for it would find two.
  it("is never in the water, also where it is painted like a thing", () => {
    const root = "src/components/canvas";
    const tags = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".tsx"))
      .flatMap((name) => readFileSync(join(root, name), "utf8").match(/<(?:mesh|instancedMesh)\b[^>]*\barrow\b[^>]*>/g) ?? []);
    // The others are signs, which are left out by themselves.
    const painted = tags.filter((tag) => !/signMaterial|arrowMaterial/.test(tag));
    expect(painted.length).toBeGreaterThanOrEqual(3);
    for (const tag of painted) expect(tag).toContain("userData={NOT_IN_WATER}");
    expect(canBeSeen(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), propMaterial), { userData: NOT_IN_WATER }))).toBe(false);
  });
});
