import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { describe, expect, it } from "vitest";
import { inFront } from "./models";

/** A square of one colour, half a metre to each side of (x, y), looking towards +z. */
function square(hex: string, x: number, y: number, z: number): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(1, 1).translate(x, y, z);
  const { r, g, b } = new THREE.Color(hex);
  plane.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: plane.attributes.position.count }, () => [r, g, b]).flat(), 3));
  return plane;
}

describe("what somebody in front of a model sees", () => {
  const seen = inFront(mergeGeometries([square("#ff0000", 0, 0, 0), square("#0000ff", 0.5, 0, 0.2), square("#00ff00", -0.25, 0, -1)]));

  it("is the nearest of what stands one behind the other", () => {
    expect(seen(0.3, 0.1)).toBe("#0000ff");
    expect(seen(-0.3, 0.1)).toBe("#ff0000");
    expect(seen(-0.6, 0.1)).toBe("#00ff00");
  });

  it("is nothing beside it", () => {
    for (const [x, y] of [[1.1, 0], [-0.8, 0], [0, 0.6], [0, -0.6], [40, 40]]) expect(seen(x, y), `${x}, ${y}`).toBe("");
  });

  it("holds right up to its edges", () => {
    for (const [x, y] of [[0.9999, 0], [-0.7499, 0], [0.2, 0.4999], [0.2, -0.4999]]) expect(seen(x, y), `${x}, ${y}`).not.toBe("");
  });
});
