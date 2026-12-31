/** Corners of a model that lie in the same place: found, lit as one round face, and joined into one. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { joined, numbered, smoothed } from "./corners";

/** All the corners of a model, three for each triangle, white and lit by the sun. */
function cornersOf(model: THREE.BufferGeometry) {
  const { position, normal } = model.index ? model.toNonIndexed().attributes : model.attributes;
  return { places: Float32Array.from(position.array), facing: Float32Array.from(normal.array), paint: new Float32Array(position.count * 4).fill(1) };
}

describe("the numbers of corners", () => {
  it("are the same for those that are alike in everything, and different for all others", () => {
    const random = createRng(7);
    // Few enough values that many rows are alike, and many more rows than slots at the start.
    const rows = Int32Array.from({ length: 3 * 900 }, () => Math.floor(random() * 7) - 3);
    const { numbers, firsts } = numbered(rows, 3);
    const seen = new Map<string, number>();
    for (let i = 0; i < 900; i++) {
      const row = rows.subarray(i * 3, i * 3 + 3).join(" ");
      if (!seen.has(row)) {
        expect(firsts[seen.size]).toBe(i);
        seen.set(row, seen.size);
      }
      expect(numbers[i]).toBe(seen.get(row));
    }
    expect(firsts).toHaveLength(seen.size);
    expect(seen.size).toBeGreaterThan(200);
  });
});

describe("the light on corners in one place", () => {
  it("is that of one round face where they bend a little, and stays apart at the edges of a box", () => {
    const ball = cornersOf(new THREE.IcosahedronGeometry(2, 2));
    const flat = Float32Array.from(ball.facing);
    // Each triangle lit as the flat face it is.
    for (let i = 0; i < ball.places.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(ball.places, i + k));
      const face = b.sub(a).cross(c.sub(a)).normalize();
      for (const k of [0, 3, 6]) face.toArray(flat, i + k);
    }
    smoothed(ball.places, flat);
    for (let i = 0; i < flat.length; i += 3) expect(new THREE.Vector3().fromArray(flat, i).angleTo(new THREE.Vector3().fromArray(ball.places, i))).toBeLessThan(0.2);

    const box = cornersOf(new THREE.BoxGeometry(2, 2, 2));
    const before = Float32Array.from(box.facing);
    smoothed(box.places, box.facing);
    box.facing.forEach((part, i) => expect(part).toBeCloseTo(before[i], 6));
  });
});

describe("corners joined into one", () => {
  it("leave every triangle where it was, with a corner for each side of an edge", () => {
    const corners = cornersOf(new THREE.BoxGeometry(2, 3, 4));
    const whole = joined(corners);
    expect(whole.attributes.position.count).toBe(24);
    expect(whole.index!.count).toBe(36);
    for (let i = 0; i < 36; i++) {
      const corner = whole.index!.getX(i);
      expect(new THREE.Vector3().fromBufferAttribute(whole.attributes.position, corner).toArray()).toEqual(Array.from(corners.places.subarray(i * 3, i * 3 + 3)));
      expect(new THREE.Vector3().fromBufferAttribute(whole.attributes.normal, corner).toArray()).toEqual(Array.from(corners.facing.subarray(i * 3, i * 3 + 3)));
    }
    expect(whole.attributes.color.itemSize).toBe(4);
  });

  it("stay apart where the color changes, and go where a triangle is nothing but a line", () => {
    const corners = cornersOf(new THREE.PlaneGeometry(1, 1));
    corners.paint.fill(0.25, 0, 12);
    expect(joined(corners).attributes.position.count).toBe(6);
    const line = { places: Float32Array.from([0, 0, 0, 1, 0, 0, 1, 0, 0]), facing: new Float32Array(9).fill(1), paint: new Float32Array(12).fill(1) };
    expect(joined(line).index!.count).toBe(0);
  });
});
