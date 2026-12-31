/** The column of light over a star: what it is for is to be seen from far away, and never to stand in the way. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { worksOut } from "@/test/glsl";
import { STAR } from "../lib/palette";
import { ADDS_LIGHT } from "../lib/addsLight";
import { buildStarLight, LIGHT_AT, LIGHT_WIDE, newStarLight, STAR_LIGHT } from "./starLight";

/** How strong the light is so far from its middle line (0 to 1 at its edge), so far up (0 to 1 at its top) and so many metres from the eye. */
const light = worksOut(LIGHT_AT, "across", "up", "away");

describe("the light over a star", () => {
  it("is strongest in its middle and nothing at its edges, so that no hard line stands in the air", () => {
    expect(light(0, 0, 30)).toBeCloseTo(STAR_LIGHT.strong, 6);
    for (const side of [-1, 1]) {
      expect(light(side, 0, 30)).toBeCloseTo(0, 6);
      // Close to its edge it is so faint already that the edge cannot be seen.
      expect(light(side * 0.94, 0, 30)).toBeLessThan(0.01);
    }
    for (let i = 1; i <= 20; i++) expect(light(i / 20, 0, 30)).toBeLessThan(light((i - 1) / 20, 0, 30));
  });

  it("fades out upwards, and is gone at its top", () => {
    for (let i = 1; i <= 20; i++) expect(light(0, i / 20, 30)).toBeLessThan(light(0, (i - 1) / 20, 30));
    expect(light(0, 1, 30)).toBeCloseTo(0, 6);
  });

  it("is gone where the camera comes close to it, and is all there from as far as the camera is behind Milo", () => {
    expect(light(0, 0, 1)).toBe(0);
    expect(light(0, 0, 3)).toBeLessThan(0.02);
    expect(light(0, 0, 5)).toBeLessThan(STAR_LIGHT.strong * 0.45);
    expect(light(0, 0, 9)).toBeCloseTo(STAR_LIGHT.strong, 6);
    expect(light(0, 0, 200)).toBeCloseTo(STAR_LIGHT.strong, 6);
  });

  it("is a slim column a little wider at its top, and grows no thinner on the screen however far away it is", () => {
    const wide = worksOut(LIGHT_WIDE, "up", "far");
    expect(wide(0, 10)).toBeCloseTo(STAR_LIGHT.foot, 6);
    expect(wide(1, 10)).toBeCloseTo(STAR_LIGHT.top, 6);
    // What it takes up of the picture is its width by how far away it is.
    for (const far of [60, 90, 180]) expect(wide(0, far) / far, `${far} m`).toBeCloseTo(wide(0, 45) / 45, 6);
    expect(wide(0, 90) / 90).toBeGreaterThan(0.005);
  });

  it("is one flat strip that the shader turns to whoever looks, with the numbers above in it", () => {
    const strip = buildStarLight();
    expect(strip.index!.count / 3).toBe(2);
    const box = new THREE.Box3().setFromBufferAttribute(strip.attributes.position as THREE.BufferAttribute);
    expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]).toEqual([-1, 1, 0, 1, 0, 0]);
    const material = newStarLight();
    expect(material.fragmentShader).toContain(LIGHT_AT);
    expect(material.vertexShader).toContain(LIGHT_WIDE);
    expect((material.uniforms.uColour.value as THREE.Color).getHexString()).toBe(new THREE.Color(STAR.glow).getHexString());
    expect(material.vertexShader).toContain("instanceMatrix");
    expect(material).toMatchObject(ADDS_LIGHT);
    expect(material.depthWrite).toBe(false);
  });
});
