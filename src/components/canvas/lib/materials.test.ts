import { describe, expect, it } from "vitest";
import { blobSize, roadMaterial, solidMaterial } from "./materials";

describe("the soft shadow under something off the ground", () => {
  it("is its full size on the ground, and grows steadily smaller the higher up it is, to a little over half its size four metres up and no smaller", () => {
    expect(blobSize(0)).toBe(1);
    expect(blobSize(-0.5)).toBe(1);
    let last = 1;
    for (let height = 0.25; height <= 4; height += 0.25) {
      const size = blobSize(height);
      expect(size, `${height} m up`).toBeLessThan(last);
      last = size;
    }
    expect(blobSize(4)).toBeCloseTo(0.55, 9);
    expect(blobSize(12)).toBeCloseTo(0.55, 9);
  });
});

describe("what roads and paint on the ground are drawn with", () => {
  it("is the ground's own coloured material, pulled a hair nearer the eye so that from far off it is the road that shows", () => {
    expect(roadMaterial).toBeDefined();
    expect(roadMaterial).not.toBe(solidMaterial);
    expect(roadMaterial.type).toBe(solidMaterial.type);
    expect(roadMaterial.vertexColors).toBe(true);
    expect(roadMaterial.transparent).toBe(false);
    expect(roadMaterial.polygonOffset).toBe(true);
    expect(roadMaterial.polygonOffsetFactor).toBeLessThan(0);
    expect(roadMaterial.polygonOffsetUnits).toBeLessThan(0);
    expect(solidMaterial.polygonOffset).toBe(false);
  });
});
