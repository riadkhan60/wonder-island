import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { crowdOf, putCopies } from "./Instanced";
import { CHEAP_SHADOW } from "./shadows";

/** Twelve things in a row along x, ten metres from one to the next. */
const ITEMS = Array.from({ length: 12 }, (_, i) => ({ x: i * 10 }));
const place = ({ x }: { x: number }, object: THREE.Object3D, color: THREE.Color) => {
  object.position.set(x, 0, 0);
  color.setRGB(x / 200, 0, 0);
};
const mesh = () => new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial(), ITEMS.length);

const standing = (copies: THREE.InstancedMesh) =>
  Array.from({ length: copies.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    copies.getMatrixAt(i, matrix);
    return matrix.elements[12];
  }).sort((a, b) => a - b);

/** Where those stand that a frame's shadows are drawn of, with the sun over a place, six metres of ground to either side of it in its view. */
function shadowed(copies: THREE.InstancedMesh, x: number): number[] {
  const sun = new THREE.OrthographicCamera(-6, 6, 6, -6, 1, 60);
  sun.position.set(x, 30, 0);
  sun.lookAt(x, 0, 0);
  sun.updateMatrixWorld(true);
  type Told = Parameters<THREE.Object3D["onBeforeShadow"]>;
  const told = [null, copies, sun, sun, copies.geometry, copies.material, null] as unknown as Told;
  // Who is near is found out in the first of two frames.
  for (let i = 0; i < 2; i++) {
    copies.onBeforeShadow(...told);
    if (i === 1) break;
    copies.onAfterShadow(...told);
  }
  const drawn = standing(copies);
  copies.onAfterShadow(...told);
  return drawn;
}

describe("many copies of one thing", () => {
  it("stand where they are put, in their colours, and are drawn while any of them is in sight", () => {
    const copies = mesh();
    putCopies(copies, ITEMS, place, 12, null);
    expect(standing(copies)).toEqual(ITEMS.map(({ x }) => x));
    const color = new THREE.Color();
    copies.getColorAt(7, color);
    expect(color.r).toBeCloseTo(70 / 200, 5);
    expect(copies.boundingSphere!.center.x).toBeCloseTo(55, 1);
    expect(copies.boundingSphere!.radius).toBeGreaterThan(55);
  });

  it("throw shadows only where there are any: those near Milo, and none far off", () => {
    const copies = mesh();
    putCopies(copies, ITEMS, place, 12, CHEAP_SHADOW);
    expect(shadowed(copies, 50)).toEqual([50]);
    expect(shadowed(copies, 95)).toEqual([90, 100]);
    expect(standing(copies)).toEqual(ITEMS.map(({ x }) => x));
  });

  it("can be thinned out and filled up again: all that are drawn then are in their places, and throw shadows", () => {
    const copies = mesh();
    putCopies(copies, ITEMS, place, 6, CHEAP_SHADOW);
    expect(shadowed(copies, 50)).toEqual([50]);
    expect(shadowed(copies, 80)).toEqual([]);
    expect(standing(copies)).toEqual([0, 10, 20, 30, 40, 50]);
    putCopies(copies, ITEMS, place, 12, CHEAP_SHADOW);
    expect(shadowed(copies, 80)).toEqual([80]);
    expect(standing(copies)).toEqual(ITEMS.map(({ x }) => x));
    expect(copies.boundingSphere!.radius).toBeGreaterThan(55);
  });
});

describe("what there is of a crowd", () => {
  it("is how many are drawn, how many of them throw a shadow at one time, and how big the largest is", () => {
    const sized = (item: { x: number }, object: THREE.Object3D) => {
      object.position.set(item.x, 0, 0);
      object.scale.set(1 + item.x / 100, 0.5, item.x === 20 ? 3 : 1);
    };
    expect(crowdOf(ITEMS, sized, 12, true, 1)).toEqual({ copies: 12, shaded: expect.any(Number), scale: [2.1, 0.5, 3] });
    // The first four, thirty metres apart at most.
    expect(crowdOf(ITEMS, sized, 4, true, 1)).toEqual({ copies: 4, shaded: 4, scale: [1.3, 0.5, 3] });
    expect(crowdOf(ITEMS, sized, 4, false, 1).shaded).toBe(0);
    const far = ITEMS.map(({ x }) => ({ x: x * 20 }));
    expect(crowdOf(far, place, 12, true, 1).shaded).toBe(1);
    // Where they are wide, they reach where the shadows fall from further off.
    expect(crowdOf(far, place, 12, true, 190).shaded).toBeGreaterThan(1);
  });
});
