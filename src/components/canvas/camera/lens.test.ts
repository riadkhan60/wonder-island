import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LENS } from "../lib/materials";
import { setLens } from "./lens";

describe("how near the lens things melt", () => {
  const still = (seconds: number, made: boolean, lens: THREE.Vector2) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 30) setLens(made, 1 / 30, lens);
    return lens;
  };

  it("goes over by and by to what a picture made for a game asks for, and back again", () => {
    const lens = new THREE.Vector2(...LENS.free);
    still(0.1, true, lens);
    expect(lens.x).toBeLessThan(LENS.free[0]);
    expect(lens.x).toBeGreaterThan(LENS.made[0] + 0.5);
    still(1.4, true, lens);
    expect(lens.x).toBeCloseTo(LENS.made[0], 1);
    expect(lens.y).toBeCloseTo(LENS.made[1], 1);
    still(1.5, false, lens);
    expect(lens.x).toBeCloseTo(LENS.free[0], 1);
    expect(lens.y).toBeCloseTo(LENS.free[1], 1);
  });

  it("keeps a soft rim all the way", () => {
    const lens = new THREE.Vector2(...LENS.free);
    for (let i = 0; i < 60; i++) {
      setLens(i % 20 < 12, 1 / 30, lens);
      expect(lens.y - lens.x).toBeGreaterThan(0.3);
    }
  });
});
