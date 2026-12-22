import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SHELL_KINDS } from "@/game/world/beach/shells";
import { sandShellGeometry, shellGeometry } from "./shells";

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  return new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
}

/** The colour of a model as a whole: every triangle counts by its size. */
function overallColor(geometry: THREE.BufferGeometry): THREE.Vector3 {
  const positions = geometry.attributes.position;
  const colors = geometry.attributes.color;
  const corner = (i: number) => (geometry.index ? geometry.index.getX(i) : i);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const sum = new THREE.Vector3();
  let area = 0;
  for (let i = 0; i < triangles(geometry) * 3; i += 3) {
    const [ia, ib, ic] = [corner(i), corner(i + 1), corner(i + 2)];
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    const size = b.sub(a).cross(c.sub(a)).length() / 2;
    for (const index of [ia, ib, ic]) {
      sum.x += (colors.getX(index) * size) / 3;
      sum.y += (colors.getY(index) * size) / 3;
      sum.z += (colors.getZ(index) * size) / 3;
    }
    area += size;
  }
  return sum.divideScalar(area);
}

describe.each(SHELL_KINDS)("the %s shell that lies on the sand", (kind) => {
  const sand = sandShellGeometry(kind);
  const game = shellGeometry(kind);

  it("is a light model: hundreds of them are scattered over the beach", () => {
    expect(triangles(sand)).toBeLessThanOrEqual(150);
    expect(triangles(sand)).toBeGreaterThan(0);
  });

  it("is far lighter than the one Coral's game shows up close", () => {
    expect(triangles(game)).toBeGreaterThan(triangles(sand) * 3);
  });

  it("is as big as the shell in the game and lies on the sand the same way", () => {
    const small = bounds(sand);
    const big = bounds(game);
    const size = small.getSize(new THREE.Vector3());
    const wanted = big.getSize(new THREE.Vector3());
    expect(size.x / wanted.x).toBeGreaterThan(0.85);
    expect(size.x / wanted.x).toBeLessThan(1.15);
    expect(size.z / wanted.z).toBeGreaterThan(0.85);
    expect(size.z / wanted.z).toBeLessThan(1.15);
    expect(Math.abs(small.min.y - big.min.y)).toBeLessThan(0.03);
    expect(small.max.y).toBeLessThanOrEqual(big.max.y + 0.03);
    expect(small.max.y).toBeGreaterThan(big.max.y * 0.6);
  });

  it("has the colour of the shell in the game, so a child knows it again", () => {
    expect(overallColor(sand).distanceTo(overallColor(game))).toBeLessThan(0.1);
  });

  it("carries what the scenery material reads", () => {
    for (const name of ["position", "normal", "color", "traits"]) {
      expect(sand.attributes[name], name).toBeDefined();
      expect(sand.attributes[name].count, name).toBe(sand.attributes.position.count);
    }
  });

  it("is built once and shared", () => {
    expect(sandShellGeometry(kind)).toBe(sand);
    expect(shellGeometry(kind)).toBe(game);
    expect(sand).not.toBe(game);
  });
});
