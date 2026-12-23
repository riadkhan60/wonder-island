import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bounds, corners, facesOf, triangles } from "@/test/models";
import { LIGHT_PIECES, newLightMaterial } from "./lights";

/** How bright a model is at each of its corners. */
const brightness = (model: THREE.BufferGeometry) => Array.from({ length: model.attributes.color.count }, (_, i) => model.attributes.color.getX(i));

describe("the light that the city's games are drawn with", () => {
  it("is laid over what is there and hides nothing of it, near or far", () => {
    const material = newLightMaterial();
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect([material.transparent, material.depthWrite, material.depthTest, material.fog, material.toneMapped, material.vertexColors]).toEqual([true, false, true, false, false, true]);
  });

  it("comes in pieces that are all made alike, as one batch wants them", () => {
    for (const { build } of Object.values(LIGHT_PIECES)) {
      const { attributes } = build();
      expect(Object.keys(attributes).sort()).toEqual(["color", "normal", "position"]);
      expect(attributes.color.count).toBe(attributes.position.count);
    }
  });

  it("has a round glow, brightest in the middle and nothing at its rim", () => {
    const glow = LIGHT_PIECES.glow.build();
    expect(triangles(glow)).toBeLessThan(140);
    const [points, bright] = [corners(glow), brightness(glow)];
    points.forEach((p, i) => {
      const out = Math.hypot(p.x, p.y);
      expect(p.z).toBe(0);
      if (out < 0.01) expect(bright[i]).toBe(1);
      if (out > 0.99) expect(bright[i]).toBe(0);
    });
    expect(Math.max(...points.map((p) => Math.hypot(p.x, p.y)))).toBeCloseTo(1, 5);
    // Fainter with every step outwards.
    const steps = [...new Map(points.map((p, i) => [Math.hypot(p.x, p.y).toFixed(2), bright[i]])).entries()].sort((a, b) => +a[0] - +b[0]).map(([, b]) => b);
    expect(steps.length).toBeGreaterThanOrEqual(4);
    steps.slice(1).forEach((b, i) => expect(b).toBeLessThan(steps[i]));
    expect(facesOf(glow).every((face) => face.looks.z > 0.99)).toBe(true);
  });

  it("has a band to be stretched into a beam: one long, from nothing, and soft at both its edges but not at its ends", () => {
    const band = LIGHT_PIECES.beam.build();
    const all = bounds(corners(band));
    expect([all.min.x, all.max.x, all.min.y, all.max.y]).toEqual([0, 1, -1, 1]);
    const bright = brightness(band);
    corners(band).forEach((p, i) => {
      if (Math.abs(p.y) > 0.99) expect(bright[i]).toBe(0);
      if (Math.abs(p.y) < 0.3) expect(bright[i]).toBeGreaterThan(0.7);
    });
    expect(facesOf(band).every((face) => face.looks.z > 0.99)).toBe(true);
    // Each has the colour and the strength it is put with.
    expect(Object.values(LIGHT_PIECES).every((kind) => kind.tinted)).toBe(true);
  });
});
