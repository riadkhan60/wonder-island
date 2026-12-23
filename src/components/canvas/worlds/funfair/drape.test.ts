import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getWorld } from "@/game/world/worlds";
import { triangles } from "@/test/models";
import { Drape } from "./drape";

const FAIR = getWorld("funfair");
/** A sloping spot by the run, and a patch of paint on it that lies askew to the ground's own squares. */
const PATCH = [
  [-52, 30],
  [-49.3, 31.2],
  [-50.1, 34.4],
  [-53.2, 33.1],
] as const;

function painted(lift = 0.02) {
  const drape = new Drape(FAIR.heightGrid());
  drape.lay(PATCH, new THREE.Color("#ef4f7d"), lift);
  return drape.build();
}

/** Twice the area of a flat four-cornered patch, seen from above. */
const areaOf = (corners: readonly (readonly [number, number])[]) =>
  Math.abs(corners.reduce((sum, [x, z], i) => sum + x * corners[(i + 1) % corners.length][1] - corners[(i + 1) % corners.length][0] * z, 0)) / 2;

describe("paint laid on uneven ground", () => {
  it("lies on the ground's own faces: every corner of it, and the middle of every face of it, is the same little way above the ground", () => {
    const geometry = painted(0.02);
    const at = geometry.attributes.position;
    const index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const [x, y, z] = [0, 1, 2].map((axis) => (at.getComponent(a, axis) + at.getComponent(b, axis) + at.getComponent(c, axis)) / 3);
      expect(y - FAIR.groundHeight(x, z)).toBeCloseTo(0.02, 4);
    }
    for (let i = 0; i < at.count; i++) expect(at.getY(i) - FAIR.groundHeight(at.getX(i), at.getZ(i))).toBeCloseTo(0.02, 4);
  });

  it("covers the whole patch and nothing beside it, facing the sky, in one colour", () => {
    const geometry = painted();
    const at = geometry.attributes.position;
    const index = geometry.index!;
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      // Positive when the face is seen from above.
      const twice = (at.getZ(b) - at.getZ(a)) * (at.getX(c) - at.getX(a)) - (at.getX(b) - at.getX(a)) * (at.getZ(c) - at.getZ(a));
      expect(twice).toBeGreaterThan(0);
      area += twice / 2;
    }
    expect(area).toBeCloseTo(areaOf(PATCH), 3);
    const pink = new THREE.Color("#ef4f7d");
    const colour = geometry.attributes.color;
    for (let i = 0; i < colour.count; i++) expect([colour.getX(i), colour.getY(i), colour.getZ(i)].map((v) => +v.toFixed(3))).toEqual(pink.toArray().map((v) => +v.toFixed(3)));
  });

  it("is lit like the ground under it, and shares its corners, so that it is cheap", () => {
    const geometry = painted();
    const normal = geometry.attributes.normal;
    for (let i = 0; i < normal.count; i++) {
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 4);
      expect(normal.getY(i)).toBeGreaterThan(0.7);
    }
    expect(geometry.attributes.position.count).toBeLessThan(triangles(geometry) * 1.1);
  });

  it("may be shaded from corner to corner", () => {
    const drape = new Drape(FAIR.heightGrid());
    const [low, high] = [new THREE.Color("#000000"), new THREE.Color("#ffffff")];
    drape.lay(PATCH, (out, x) => out.copy(low).lerp(high, (x + 53.2) / 3.9), 0.02);
    const geometry = drape.build();
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) expect(geometry.attributes.color.getX(i)).toBeCloseTo((at.getX(i) + 53.2) / 3.9, 2);
  });

  it("lays nothing off the edge of the ground, and no paint makes an empty piece", () => {
    const drape = new Drape(FAIR.heightGrid());
    drape.lay([[900, 900], [901, 900], [901, 901]], new THREE.Color("#ffffff"), 0.02);
    expect(triangles(drape.build())).toBe(0);
  });
});
