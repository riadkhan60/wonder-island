import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PAGES } from "@/game/storybook/pages";
import { PopUp } from "./popUp";
import { CAMERA_ANGLE, HOP, cameraFor } from "./scene";

/** A phone held upright, one held sideways, and the left page of a wide window. */
const SHAPES = [1.45, 1, 0.85];

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const corner = new THREE.Vector3();
const area = ({ left, right, top, bottom }: Rect) => Math.max(0, right - left) * Math.max(0, top - bottom);
const both = (a: Rect, b: Rect): Rect => ({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) });
const PICTURE: Rect = { left: -1, right: 1, top: 1, bottom: -1 };

/** Where on the picture something is, from -1 to 1 both ways. */
function seen(object: THREE.Object3D, camera: THREE.Camera): Rect {
  const rect = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
  object.traverse((one) => {
    if (!(one instanceof THREE.Mesh)) return;
    const position = one.geometry.attributes.position as THREE.BufferAttribute;
    // Every seventh corner is enough to know how big something is.
    for (let i = 0; i < position.count; i += 7) {
      corner.fromBufferAttribute(position, i).applyMatrix4(one.matrixWorld);
      // The thread something hangs on goes out of the picture, and is meant to.
      if (corner.y > 4.9) continue;
      corner.project(camera);
      rect.left = Math.min(rect.left, corner.x);
      rect.right = Math.max(rect.right, corner.x);
      rect.top = Math.max(rect.top, corner.y);
      rect.bottom = Math.min(rect.bottom, corner.y);
    }
  });
  return rect;
}

describe.each(PAGES.map((page) => [page.fullName, page] as const))("the picture of %s", (_, page) => {
  const pop = new PopUp(page, { still: true, paints: { solid: new THREE.MeshLambertMaterial(), land: new THREE.MeshLambertMaterial(), spot: null } });
  for (let i = 0; i < 20; i++) pop.advance(0.1);
  pop.object.updateMatrixWorld(true);
  const pieces = pop.object.children.slice(1);
  const animal = pieces[pieces.length - 1];

  it("is light enough for a phone", () => {
    let calls = 0;
    let faces = 0;
    pop.object.traverse((one) => {
      if (!(one instanceof THREE.Mesh)) return;
      const { index, attributes } = one.geometry as THREE.BufferGeometry;
      // Whatever throws a shadow is drawn twice.
      const times = one.castShadow ? 2 : 1;
      calls += times;
      faces += (times * (index ? index.count : attributes.position.count)) / 3;
    });
    expect(calls).toBeLessThanOrEqual(24);
    expect(faces).toBeLessThanOrEqual(80_000);
  });

  it.each(SHAPES)("has everybody in it, %f times as wide as high, and nobody in front of the animal", (aspect) => {
    const { y, z, lookAt } = cameraFor(aspect);
    const camera = new THREE.PerspectiveCamera((CAMERA_ANGLE * 180) / Math.PI, aspect, 1, 60);
    camera.position.set(0, y, z);
    camera.lookAt(0, lookAt, 0);
    camera.updateMatrixWorld(true);
    const own = seen(animal, camera);
    expect(animal.name).toBe(page.who);
    expect(area(both(own, PICTURE)) / area(own)).toBeGreaterThan(0.999);
    // It has room for a hop.
    const head = corner.set(0, HOP.high, 0).add(new THREE.Vector3(0, new THREE.Box3().setFromObject(animal).max.y, animal.position.z)).project(camera).y;
    expect(head).toBeLessThan(1);
    // And it is the biggest thing in the picture, or at least no dwarf.
    expect(own.top - own.bottom).toBeGreaterThan(aspect > 1.2 ? 0.55 : 0.33);
    for (const piece of pieces.slice(0, -1)) {
      const rect = seen(piece, camera);
      expect(area(both(rect, PICTURE)) / area(rect), piece.name).toBeGreaterThan(0.62);
      if (piece.position.z > animal.position.z) expect(area(both(rect, own)) / area(own), `${piece.name} in front`).toBeLessThan(0.16);
    }
  });
});
