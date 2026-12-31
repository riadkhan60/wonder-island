/** The ring of light by which Milo is found in the crowd of Friendship Field. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { fieldHeight } from "@/game/chapter/fieldGround";
import { MILOS_LIGHT } from "@/game/chapter/fieldPlaces";
import { PLAYER } from "@/game/config/player";
import { MilosLight, ringOfLight } from "./milosLight";

function light(at: { x: number; z: number }, now = 10, calm = false) {
  const it = new MilosLight(new THREE.MeshBasicMaterial());
  it.draw(at, 0, calm);
  it.draw(at, now, calm);
  const matrix = new THREE.Matrix4();
  it.mesh.getMatrixAt(0, matrix);
  const corner = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyMatrix4(matrix);
  return { it, corner, size: corner(1, 0).distanceTo(corner(-1, 0)) / 2 };
}

describe("Milo's ring of light", () => {
  it("lies round him on the grass, wherever he is, as far as the others leave him room", () => {
    for (const at of [{ x: 0, z: 0 }, { x: -31, z: 44 }, { x: 60, z: -50 }]) {
      const { corner, size } = light(at);
      const middle = corner(0, 0);
      expect(Math.hypot(middle.x - at.x, middle.z - at.z)).toBeLessThan(1e-6);
      expect(size).toBeGreaterThan(MILOS_LIGHT * 0.93);
      expect(size).toBeLessThan(MILOS_LIGHT * 1.03);
      for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const spot = corner(x * 0.9, z * 0.9);
        const over = spot.y - fieldHeight(spot.x, spot.z);
        expect(over).toBeGreaterThan(0.03);
        expect(over).toBeLessThan(0.25);
      }
    }
  });

  it("is a clear ring well outside of his feet, soft at its edges, with only a little light within", () => {
    expect(ringOfLight(0.84)).toBeGreaterThan(0.95);
    expect(ringOfLight(1)).toBe(0);
    for (let out = 0; out < PLAYER.radius / MILOS_LIGHT; out += 0.05) expect(ringOfLight(out)).toBeLessThan(0.4);
  });

  it("comes up softly, breathes a little, and with less motion wanted keeps still", () => {
    const sizes = (calm: boolean) => Array.from({ length: 40 }, (_, i) => light({ x: 0, z: 0 }, 5 + i * 0.1, calm).size);
    const [lively, still] = [sizes(false), sizes(true)];
    expect(Math.max(...lively) - Math.min(...lively)).toBeGreaterThan(0.02);
    expect(Math.max(...lively) - Math.min(...lively)).toBeLessThan(0.08);
    expect(Math.max(...still) - Math.min(...still)).toBeLessThan(1e-6);
    expect(light({ x: 0, z: 0 }, 0.4).size).toBeLessThan(MILOS_LIGHT * 0.6);
  });

  it("is not there when he is in the sea", () => {
    expect(light({ x: 0, z: 99 }).it.mesh.visible).toBe(false);
    expect(light({ x: 0, z: 0 }).it.mesh.visible).toBe(true);
  });
});
