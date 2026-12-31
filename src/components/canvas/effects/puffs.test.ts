import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Puffs, type PuffKind } from "./puffs";

const KIND: PuffKind = { life: 1, size: 0.4, grow: 0.1, gravity: 1, drag: 2 };
const red = new THREE.Color("#ff0000");
const sand = new THREE.Color("#e9a468");
const thrown = (puffs: Puffs, i = 0) => puffs.throw(i, 1, 2, 1, 2, 0, i % 2 ? red : sand);
const matrix = new THREE.Matrix4();
const place = (puffs: Puffs, i: number) => {
  puffs.mesh.getMatrixAt(i, matrix);
  return { at: new THREE.Vector3().setFromMatrixPosition(matrix), size: new THREE.Vector3().setFromMatrixScale(matrix).x };
};

describe("puffs", () => {
  it("are one mesh of so many, and nothing is drawn while none is in the air", () => {
    const puffs = new Puffs(8, KIND, "dust");
    expect(puffs.mesh).toMatchObject({ name: "dust", count: 8, visible: false, frustumCulled: false });
    puffs.step(0.1);
    expect(puffs.mesh.visible).toBe(false);
    thrown(puffs);
    puffs.step(0.05);
    expect(puffs.mesh.visible).toBe(true);
    for (let i = 0; i < 30; i++) puffs.step(0.05);
    expect(puffs.mesh.visible).toBe(false);
  });

  it("fly up and on, slow down, grow in quickly and shrink away to nothing", () => {
    const puffs = new Puffs(4, KIND);
    thrown(puffs);
    const sizes: number[] = [];
    const along: number[] = [];
    for (let i = 0; i < 25; i++) {
      puffs.step(0.05);
      const { at, size } = place(puffs, 0);
      sizes.push(size);
      along.push(at.x);
    }
    expect(Math.max(...sizes)).toBeLessThanOrEqual(KIND.size + 1e-6);
    expect(sizes.indexOf(Math.max(...sizes))).toBeLessThan(4);
    // Half grown after half the time that takes, and all but gone just before its end.
    expect(sizes[0]).toBeLessThan(0.6 * Math.max(...sizes));
    expect(sizes[18]).toBeLessThan(0.15 * Math.max(...sizes));
    expect(sizes.at(-1)).toBe(0);
    expect(along[1] - along[0]).toBeGreaterThan(along[15] - along[14]);
    expect(place(puffs, 0).at.y).toBeGreaterThan(1);
  });

  it("come down again, the sooner the harder they fall", () => {
    const height = (gravity: number) => {
      const puffs = new Puffs(1, { ...KIND, gravity });
      thrown(puffs);
      const ys = Array.from({ length: 19 }, () => {
        puffs.step(0.05);
        return place(puffs, 0).at.y;
      });
      return { top: ys.indexOf(Math.max(...ys)), last: ys.at(-1)! - Math.max(...ys) };
    };
    // One without any weight only slows down on its way up.
    expect(height(0).last).toBe(0);
    expect(height(4).last).toBeLessThan(-0.05);
    expect(height(8).top).toBeLessThan(height(4).top);
  });

  it("each have a colour of their own", () => {
    const puffs = new Puffs(4, KIND);
    thrown(puffs, 0);
    thrown(puffs, 1);
    const color = new THREE.Color();
    puffs.mesh.getColorAt(0, color);
    expect(color.getHex()).toBe(sand.getHex());
    puffs.mesh.getColorAt(1, color);
    expect(color.getHex()).toBe(red.getHex());
  });

  it("are thrown again, the oldest first, when there are no more to be had", () => {
    const puffs = new Puffs(3, KIND);
    for (let i = 0; i < 3; i++) thrown(puffs, i);
    puffs.step(0.2);
    thrown(puffs, 9);
    puffs.step(0.001);
    expect(place(puffs, 0).at.x).toBeCloseTo(9, 1);
    expect(place(puffs, 1).at.x).toBeCloseTo(1, 0);
  });

  it("hold still while the game does, one just thrown too", () => {
    const puffs = new Puffs(3, KIND);
    thrown(puffs);
    puffs.step(0);
    puffs.step(0.1);
    const before = place(puffs, 0);
    for (let i = 0; i < 5; i++) puffs.step(0);
    expect(place(puffs, 0)).toEqual(before);
    expect(puffs.mesh.visible).toBe(true);
  });
});
