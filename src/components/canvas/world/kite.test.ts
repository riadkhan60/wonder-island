import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KITE_LINE, KITE_RISE, kitePose, placeKite } from "./kite";

/** Moments all the way through a kite's climb, from the toss to just after it settles. */
const moments = Array.from({ length: 121 }, (_, k) => (k / 100) * KITE_RISE.climb);

describe("how a kite goes up from the grass", () => {
  it("lifts off low and close to its peg, with only a little of its line out", () => {
    const start = kitePose(0);
    expect(start.out).toBe(KITE_RISE.start);
    expect(start.dip).toBeCloseTo(KITE_RISE.drop, 9);
    expect(start.turn).toBe(0);
    // Its line starts out nearer level than steep: low over the grass.
    expect(KITE_LINE.rise - KITE_RISE.drop).toBeLessThan(0.45);
    expect(KITE_LINE.rise - KITE_RISE.drop).toBeGreaterThan(0.15);
  });

  it("lets its line run out quickly at first and then more slowly, until it is all out", () => {
    let last = 0;
    let lastStep = Infinity;
    for (const age of moments.filter((a) => a > 0 && a <= KITE_RISE.climb)) {
      const { out } = kitePose(age);
      expect(out, `at ${age.toFixed(2)} s`).toBeGreaterThan(last);
      expect(out - last, `at ${age.toFixed(2)} s`).toBeLessThanOrEqual(lastStep + 1e-9);
      if (last > 0) lastStep = out - last;
      last = out;
    }
    expect(kitePose(KITE_RISE.climb).out).toBe(1);
    // More of it runs out in the first tenth of the climb than in the whole second half.
    const outAt = (share: number) => kitePose(share * KITE_RISE.climb).out;
    expect(outAt(0.1) - outAt(0)).toBeGreaterThan(outAt(1) - outAt(0.5));
  });

  it("climbs up its arc, sweeps up a touch too high, and settles where it flies", () => {
    const dips = moments.map((age) => kitePose(age).dip);
    // Most of the way up by halfway through.
    expect(kitePose(KITE_RISE.climb / 2).dip).toBeLessThan(KITE_RISE.drop * 0.25);
    // A little higher than where it settles, for a moment: never more than a few degrees.
    const highest = Math.min(...dips);
    expect(highest).toBeLessThan(-0.02);
    expect(highest).toBeGreaterThan(-0.1);
    expect(kitePose(KITE_RISE.climb).dip).toBe(0);
  });

  it("swings a little from side to side on its way up, less and less, and not at all once it flies", () => {
    let widest = 0;
    let swaps = 0;
    let before = 0;
    for (const age of moments.filter((a) => a < KITE_RISE.climb)) {
      const { turn } = kitePose(age);
      widest = Math.max(widest, Math.abs(turn));
      if (turn * before < 0) swaps++;
      if (turn !== 0) before = turn;
      if (age > KITE_RISE.climb * 0.75) expect(Math.abs(turn), `at ${age.toFixed(2)} s`).toBeLessThan(KITE_RISE.swing * 0.1);
    }
    expect(widest).toBeGreaterThan(KITE_RISE.swing * 0.3);
    expect(widest).toBeLessThanOrEqual(KITE_RISE.swing);
    expect(swaps).toBeGreaterThanOrEqual(2);
    expect(kitePose(KITE_RISE.climb).turn).toBe(0);
  });

  it("flies where it stays for good, ever after, and on a later visit", () => {
    for (const age of [KITE_RISE.climb, KITE_RISE.climb + 3, Infinity]) expect(kitePose(age)).toEqual({ dip: 0, turn: 0, out: 1 });
  });

  it("takes long enough to watch and is up before a child looks away", () => {
    expect(KITE_RISE.climb).toBeGreaterThanOrEqual(1.5);
    expect(KITE_RISE.climb).toBeLessThanOrEqual(3);
  });
});

describe("where a kite is drawn", () => {
  const knotOf = (spot: { x: number; y: number; z: number }) => new THREE.Vector3(spot.x, spot.y + KITE_LINE.knot, spot.z);
  const spot = { x: 12, y: 3.5, z: -7 };

  it("keeps its line tied to its peg's knot all the way up, whichever way the breeze blows", () => {
    const kite = new THREE.Object3D();
    for (const breeze of [0, 1.75, Math.PI, -2.2]) {
      for (const age of [...moments, Infinity]) {
        placeKite(kite, spot, breeze, age);
        kite.updateMatrix();
        const knot = new THREE.Vector3(0, KITE_LINE.knot, 0).applyMatrix4(kite.matrix);
        expect(knot.distanceTo(knotOf(spot)), `breeze ${breeze}, at ${age}`).toBeLessThan(1e-9);
      }
    }
  });

  it("flies it out downwind of its peg, as high and as far as its line reaches", () => {
    const kite = new THREE.Object3D();
    const breeze = 1.75;
    placeKite(kite, spot, breeze, Infinity);
    kite.updateMatrix();
    // The end of the line, where it is drawn flying with the breeze along +z.
    const end = new THREE.Vector3(0, KITE_LINE.knot + Math.sin(KITE_LINE.rise) * KITE_LINE.length, Math.cos(KITE_LINE.rise) * KITE_LINE.length);
    const flown = end.applyMatrix4(kite.matrix).sub(knotOf(spot));
    const downwind = new THREE.Vector3(Math.sin(breeze), 0, Math.cos(breeze));
    expect(flown.length()).toBeCloseTo(KITE_LINE.length, 9);
    expect(flown.dot(downwind)).toBeCloseTo(Math.cos(KITE_LINE.rise) * KITE_LINE.length, 9);
    expect(flown.y).toBeCloseTo(Math.sin(KITE_LINE.rise) * KITE_LINE.length, 9);
  });

  it("lifts it off low and close to its peg, downwind, as much of its line out as the climb says", () => {
    const kite = new THREE.Object3D();
    const breeze = 1.75;
    placeKite(kite, spot, breeze, 0);
    kite.updateMatrix();
    const end = new THREE.Vector3(0, KITE_LINE.knot + Math.sin(KITE_LINE.rise) * KITE_LINE.length, Math.cos(KITE_LINE.rise) * KITE_LINE.length);
    const flown = end.applyMatrix4(kite.matrix).sub(knotOf(spot));
    const low = KITE_LINE.rise - KITE_RISE.drop;
    const downwind = new THREE.Vector3(Math.sin(breeze), 0, Math.cos(breeze));
    expect(flown.length()).toBeCloseTo(KITE_LINE.length * KITE_RISE.start, 9);
    // Tipped down towards the grass straight under its line, not off to one side.
    expect(flown.y).toBeCloseTo(Math.sin(low) * KITE_LINE.length * KITE_RISE.start, 9);
    expect(flown.dot(downwind)).toBeCloseTo(Math.cos(low) * KITE_LINE.length * KITE_RISE.start, 9);
  });
});
