/** The two layers the ground of an island is painted in: what grows on top, and what shows where that is worn away. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { inLayers, wear } from "./layers";
import type { GroundLayers, GroundSample } from "./types";

const grass = new THREE.Color("#5fc45a");
const earth = new THREE.Color("#c99a62");
const sand = new THREE.Color("#f2dfae");
const layers = (): GroundLayers => ({ under: new THREE.Color(), inside: 0, grass: 0 });
const at = (x: number, height = 2): GroundSample => ({ x, z: 0, height, steepness: 0, shade: 0 });

/** A lawn with a path along x = 0, a metre wide on either side of its middle, and a beach where it lies lower than 1. */
const paint = inLayers((top, { x, height }, into) => {
  top.copy(grass);
  into.grass = 1;
  wear(into, earth, 1 - Math.abs(x));
  wear(into, sand, (1 - height) * 4);
});

describe("a ground in two layers", () => {
  it("gives the lawn and the path apart, with how far a point is inside the path", () => {
    const [top, into] = [new THREE.Color(), layers()];
    paint(top, at(0.25), into);
    expect(top.equals(grass)).toBe(true);
    expect(into.under.equals(earth)).toBe(true);
    expect(into.inside).toBeCloseTo(0.75, 6);
    expect(into.grass).toBe(1);
    paint(top, at(3), into);
    expect(top.equals(grass)).toBe(true);
    expect(into.inside).toBeCloseTo(-2, 6);
  });

  it("keeps nothing of the point before: what was a path there is none here", () => {
    const lawn = inLayers((top) => void top.copy(grass));
    const into = layers();
    into.inside = 5;
    into.grass = 1;
    lawn(new THREE.Color(), at(0), into);
    expect(into.inside).toBeLessThan(-5);
    expect(into.grass).toBe(0);
  });

  it("gives whoever asks for one colour the one that shows there", () => {
    const seen = (x: number, height?: number) => {
      const colour = new THREE.Color();
      paint(colour, at(x, height));
      return colour;
    };
    expect(seen(0).equals(earth)).toBe(true);
    expect(seen(4).equals(grass)).toBe(true);
    expect(seen(4, 0).equals(sand)).toBe(true);
    // Right on the edge it is half and half.
    expect(seen(1).getHexString()).toBe(grass.clone().lerp(earth, 0.5).getHexString());
  });

  it("goes over from one worn place to the next within a stride where they meet", () => {
    const into = layers();
    const colour = new THREE.Color();
    // In the middle of the path, going down to the beach.
    paint(colour, at(0, 0.75), into);
    expect(into.inside).toBeCloseTo(1, 6);
    expect(into.under.getHexString()).toBe(earth.clone().lerp(sand, 0.5).getHexString());
    paint(colour, at(0, 0.2), into);
    expect(into.under.getHexString()).toBe(sand.getHexString());
    paint(colour, at(0, 1.2), into);
    expect(into.under.getHexString()).toBe(earth.getHexString());
  });
});
