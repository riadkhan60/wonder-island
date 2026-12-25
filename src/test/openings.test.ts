/** The helper that finds where one can look into a model has to find it itself first. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { openings } from "./openings";

const SHOT = { x: 0, y: 3, z: 10, lookX: 0, lookY: 0.5, lookZ: 0 };
const crate = (lid = true) => {
  const box = new THREE.BoxGeometry(2, 2, 2).toNonIndexed();
  // Its faces come in this order: right, left, top, bottom, front, back; two triangles each.
  if (lid) return box;
  const { array } = box.attributes.position;
  const kept = [...array.slice(0, 2 * 18), ...array.slice(3 * 18)];
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(kept, 3));
};

describe("where one can look into a model", () => {
  it("is nowhere on one that is closed, from no side, near or far, nor with the camera in the middle of its faces", () => {
    for (let i = 0; i < 12; i++) {
      const turn = i * 0.55;
      for (const [far, y] of [[4, 0.3], [9, 5], [40, 20]]) {
        expect(openings(crate(), { x: Math.sin(turn) * far, y, z: Math.cos(turn) * far, lookX: 0, lookY: 0, lookZ: 0 }, 16 / 9), `${i} from ${far}`).toEqual([]);
      }
    }
    expect(openings(new THREE.IcosahedronGeometry(1, 2), SHOT, 390 / 844)).toEqual([]);
  });

  it("is where its lid is missing: one sees the inside of the walls over there", () => {
    const found = openings(crate(false), SHOT, 16 / 9);
    expect(found.length).toBeGreaterThan(50);
    for (const { x, y, z } of found) {
      expect(Math.abs(x)).toBeLessThan(1.01);
      expect(Math.abs(y)).toBeLessThan(1.01);
      // On the far wall, on the floor or on one of the walls beside it, looked at from inside.
      expect(Math.min(Math.abs(z + 1), Math.abs(y + 1), 1 - Math.abs(x))).toBeLessThan(0.05);
    }
    // From below there is nothing to be seen of it.
    expect(openings(crate(false), { ...SHOT, y: -6 }, 16 / 9)).toEqual([]);
  });

  it("is seen on an indexed model as on another, and where the camera stands among its faces", () => {
    expect(openings(new THREE.PlaneGeometry(2, 2).rotateY(Math.PI), SHOT, 16 / 9).length).toBeGreaterThan(200);
    expect(openings(new THREE.PlaneGeometry(2, 2), SHOT, 16 / 9)).toEqual([]);
    // A long floor that begins behind the camera, looked at from under it.
    const floor = new THREE.PlaneGeometry(4, 60).rotateX(-Math.PI / 2);
    expect(openings(floor, { x: 0, y: -1, z: 0, lookX: 0, lookY: -0.6, lookZ: -10 }, 16 / 9).length).toBeGreaterThan(1000);
    expect(openings(floor, { x: 0, y: 1, z: 0, lookX: 0, lookY: 0.6, lookZ: -10 }, 16 / 9)).toEqual([]);
  });
});
