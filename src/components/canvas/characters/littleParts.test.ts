import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { merge } from "../lib/geometry";
import { MILO } from "../lib/palette";
import { littleEyes, softLeg } from "./littleParts";

const corners = (geometry: THREE.BufferGeometry, name = "position") => Array.from({ length: geometry.attributes[name].count }, (_, i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes[name], i));
const box = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromPoints(corners(geometry));
const triangles = (geometry: THREE.BufferGeometry) => geometry.index!.count / 3;
const colour = (geometry: THREE.BufferGeometry) => `#${new THREE.Color().fromBufferAttribute(geometry.attributes.color as THREE.BufferAttribute, 0).getHexString()}`;

describe("a little one's eyes", () => {
  const eyes = littleEyes(0.075, 0.49, 0.23, 0.03);

  it("are two dark balls, the one the mirror image of the other", () => {
    const dark = eyes.filter((piece) => colour(piece) === MILO.eye).map(box);
    expect(dark).toHaveLength(2);
    expect(dark[0].min.x).toBeCloseTo(-dark[1].max.x, 6);
    for (const one of dark) {
      const middle = one.getCenter(new THREE.Vector3());
      expect(Math.abs(middle.x)).toBeCloseTo(0.075, 3);
      expect(middle.y).toBeCloseTo(0.49, 3);
      expect(one.max.z).toBeCloseTo(0.26, 2);
    }
  });

  it("have a white shine each, up and to the same side, lying on the front of the eye", () => {
    const shines = eyes.filter((piece) => colour(piece) === "#ffffff");
    expect(shines).toHaveLength(2);
    shines.map(box).forEach((shine, i) => {
      const eye = [-0.075, 0.075][i];
      const middle = shine.getCenter(new THREE.Vector3());
      expect(middle.x - eye).toBeGreaterThan(0.004);
      expect(middle.x - eye).toBeLessThan(0.02);
      expect(middle.y - 0.49).toBeGreaterThan(0.006);
      const wide = shine.max.x - shine.min.x;
      expect(wide).toBeGreaterThan(0.013);
      expect(wide).toBeLessThan(0.03);
    });
    // In front of the ball, not in it: every corner is a little farther from the eye's middle than its skin.
    shines.forEach((shine, i) => {
      for (const p of corners(shine)) expect(Math.hypot((p.x - [-0.075, 0.075][i]) / 0.03, (p.y - 0.49) / 0.033, (p.z - 0.23) / 0.03)).toBeGreaterThan(1);
    });
  });

  it("take hardly any more triangles than two plain balls", () => {
    expect(triangles(merge(eyes))).toBeLessThanOrEqual(2 * 80 + 20);
  });
});

describe("a little one's leg", () => {
  const leg = softLeg(-0.09, 0.08, 0.2, 0.05, "#c98f5f");

  it("stands on the ground where it is asked for, as high and as thick as it should be", () => {
    const { min, max } = box(leg);
    expect(min.y).toBeCloseTo(0, 6);
    expect(max.y).toBeCloseTo(0.2, 6);
    expect((min.x + max.x) / 2).toBeCloseTo(-0.09, 3);
    expect((min.z + max.z) / 2).toBeCloseTo(0.08, 3);
    expect(max.x - min.x).toBeCloseTo(0.1, 2);
  });

  it("is round at the top, so that no flat end looks out of the body, and soft round the foot", () => {
    const at = (y: number) => Math.max(...corners(leg).filter((p) => Math.abs(p.y - y) < 1e-4).map((p) => Math.hypot(p.x + 0.09, p.z - 0.08)));
    // The very top is a point in the middle, and the sole is smaller than the foot above it.
    expect(at(0.2)).toBeLessThan(0.001);
    expect(at(0)).toBeLessThan(0.05 * 0.95);
    for (const n of corners(leg, "normal").filter((_, i) => leg.attributes.position.getY(i) > 0.199)) expect(n.y).toBeGreaterThan(0.95);
  });

  it("may have a wider foot than its top, and stays light", () => {
    const wide = box(softLeg(0, 0, 0.3, 0.05, "#c98f5f", { foot: 0.07 }));
    expect(wide.max.x).toBeCloseTo(0.07, 2);
    expect(triangles(leg)).toBeLessThanOrEqual(64);
  });
});
