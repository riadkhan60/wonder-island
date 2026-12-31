/** The two layers the ground of an island is painted in: what grows on top, and what shows where that is worn away. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PATH_HALF, inLayers, low, tread, wear, wearBordered } from "./layers";
import type { GroundLayers, GroundSample } from "./types";

const grass = new THREE.Color("#5fc45a");
const earth = new THREE.Color("#c99a62");
const sand = new THREE.Color("#f2dfae");
const layers = (): GroundLayers => ({ under: new THREE.Color(), inside: 0, trail: 0, across: { x: 0, z: 0 }, alone: 0, grass: 0 });
const at = (x: number, height = 2): GroundSample => ({ x, z: 0, height, steepness: 0, shade: 0 });

/** A lawn with a path along x = 0, a metre wide on either side of its middle, and a beach where it lies lower than 1. */
const paint = inLayers((top, { x, height }, into) => {
  top.copy(grass);
  into.grass = 1;
  wear(into, earth, 1 - Math.abs(x));
  wear(into, sand, low(1, height));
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
    into.inside = into.trail = 5;
    into.grass = 1;
    lawn(new THREE.Color(), at(0), into);
    expect(into.inside).toBeLessThan(-5);
    expect(into.trail).toBeLessThan(-5);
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

  it("has a shore begin at its level, and lie further inside it the lower the ground is", () => {
    expect(low(1, 1)).toBe(0);
    expect(low(1, 0.5)).toBeGreaterThan(1);
    expect(low(1, 0)).toBeGreaterThan(low(1, 0.5));
    expect(low(1, 1.5)).toBeLessThan(-1);
  });

  it("lets one worn place go over softly into another where the two meet", () => {
    /** How sandy a spot of the worn layer is that lies half a metre inside the path and so far inside the beach. */
    const sandy = (inside: number) => {
      const into = layers();
      inLayers((_, __, own) => {
        wear(own, earth, 0.5);
        wear(own, sand, inside);
      })(new THREE.Color(), at(0), into);
      return (into.under.r - earth.r) / (sand.r - earth.r);
    };
    expect(sandy(-0.5)).toBeCloseTo(0, 6);
    expect(sandy(0.5)).toBeCloseTo(0.5, 6);
    expect(sandy(1.5)).toBeCloseTo(1, 6);
    // It takes a few hands' breadths, and is no hard line.
    expect(sandy(0.4)).toBeGreaterThan(0.2);
    expect(sandy(0.6)).toBeLessThan(0.8);
  });

  /** One path from south to north. */
  const NORTH = [[{ x: 0, z: 20 }, { x: 0, z: -20 }]];

  it("knows where a point lies from the middle of its path, in halves of the path's width, and ends a path where it is told to", () => {
    const into = layers();
    tread(into, earth, NORTH, 1.7, 3, 9, 1.7);
    expect([into.across.x, into.across.z]).toEqual([PATH_HALF, 0]);
    expect(into.trail).toBeCloseTo(0, 9);
    tread(into, earth, NORTH, 0, 3, 0.4);
    expect(into.trail).toBe(0.4);
  });

  it("keeps a footpath apart from all else that is worn away, for it alone has a border", () => {
    const crossing = inLayers((_, { x, height }, own) => {
      tread(own, earth, NORTH, x, 0, 9, 1);
      wear(own, sand, low(1, height));
    });
    const into = layers();
    crossing(new THREE.Color(), at(0.4), into);
    expect(into.trail).toBeCloseTo(0.6, 6);
    expect(into.inside).toBeCloseTo(0.6, 6);
    expect(into.under.equals(earth)).toBe(true);
    // Down on the beach the ground is worn away as well, and yet that is no path.
    crossing(new THREE.Color(), at(5, 0), into);
    expect(into.inside).toBeCloseTo(4, 6);
    expect(into.trail).toBeCloseTo(-4, 6);
  });

  it("gives the rim of a lake a border as well, which has no middle to lie so far from as a path has", () => {
    const ice = new THREE.Color("#bfe3f2");
    const into = layers();
    // Half a metre outside the lake, and four metres off the path.
    tread(into, earth, NORTH, 4, 3);
    expect(into.alone).toBe(1);
    wearBordered(into, ice, -0.5);
    expect([into.trail, into.alone]).toEqual([-0.5, 0]);
    // On the path, and three metres outside the lake: here it is the path that counts, with its round end and all.
    const onPath = layers();
    tread(onPath, earth, NORTH, 0.5, 3);
    wearBordered(onPath, ice, -3);
    expect([onPath.trail, onPath.alone]).toEqual([PATH_HALF - 0.5, 1]);
  });
});
