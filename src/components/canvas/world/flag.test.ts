import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FLAG_HOIST, FLAG_RISE, flagMatrix, flagPose, waitingSwing } from "./flag";

/** Moments all the way through a flag's climb, from Milo's first pull to just after it flies. */
const moments = Array.from({ length: 121 }, (_, k) => (k / 100) * FLAG_RISE.climb);
const climbing = moments.filter((age) => age <= FLAG_RISE.climb);

describe("how a race flag goes up its pole", () => {
  it("starts where it had slid down to: low on its pole, hanging limp and half furled", () => {
    expect(flagPose(0)).toEqual({ lift: 0, droop: FLAG_RISE.droop, out: FLAG_RISE.furled });
    // It hangs just so for as long as nobody has pulled: a moment that has not come yet is the start too.
    for (const age of [-0.5, -30]) expect(flagPose(age), `at ${age} s`).toEqual(flagPose(0));
    // Limp: its free end hangs well down. Furled: not all of its length shows. Yet a good half of it stands out from
    // the pole, for a pole with a thread of colour at its foot tells nobody that there is a flag to pull up.
    expect(FLAG_RISE.droop).toBeGreaterThan(Math.PI / 6);
    expect(FLAG_RISE.droop).toBeLessThan(Math.PI / 2);
    expect(FLAG_RISE.furled).toBeLessThan(0.7);
    expect(FLAG_RISE.furled * Math.cos(FLAG_RISE.droop)).toBeGreaterThan(0.5);
  });

  it("goes up hand over hand, pull after pull, and never slips back", () => {
    let last = 0;
    for (const age of moments) {
      const { lift } = flagPose(age);
      expect(lift, `at ${age.toFixed(2)} s`).toBeGreaterThanOrEqual(last);
      last = lift;
    }
    expect(FLAG_RISE.pulls).toBeGreaterThanOrEqual(2);
    // At the end of each pull it is that share of the way up and hangs still for a moment; in the middle of a pull it moves fast.
    const pull = FLAG_RISE.climb / FLAG_RISE.pulls;
    const speed = (age: number) => (flagPose(age + 0.01).lift - flagPose(age - 0.01).lift) / 0.02;
    for (let k = 1; k <= FLAG_RISE.pulls; k++) {
      if (k < FLAG_RISE.pulls) {
        expect(flagPose(k * pull).lift).toBeCloseTo(k / FLAG_RISE.pulls, 9);
        expect(speed(k * pull)).toBeLessThan(0.1 / FLAG_RISE.climb);
      }
      expect(speed((k - 0.5) * pull)).toBeGreaterThan(1.2 / FLAG_RISE.climb);
    }
  });

  it("lifts its free end and opens out as the breeze takes it on the way up", () => {
    let droop = Infinity;
    let out = 0;
    for (const age of climbing) {
      const pose = flagPose(age);
      expect(pose.droop, `at ${age.toFixed(2)} s`).toBeLessThanOrEqual(droop);
      expect(pose.out, `at ${age.toFixed(2)} s`).toBeGreaterThanOrEqual(out);
      expect(pose.droop).toBeGreaterThanOrEqual(0);
      expect(pose.out).toBeLessThanOrEqual(1);
      droop = pose.droop;
      out = pose.out;
    }
    // The breeze lifts its free end quickly at first: half way up it hangs only a little, well under half as far as it did. It is not yet all out.
    const half = flagPose(FLAG_RISE.climb / 2);
    expect(half.droop).toBeGreaterThan(0.05);
    expect(half.droop).toBeLessThan(FLAG_RISE.droop * 0.35);
    expect(half.out).toBeGreaterThan(FLAG_RISE.furled + 0.1);
    expect(half.out).toBeLessThan(0.95);
  });

  it("flies at the top for good, ever after, and on a later visit", () => {
    for (const age of [FLAG_RISE.climb, FLAG_RISE.climb + 3, Infinity]) expect(flagPose(age)).toEqual({ lift: 1, droop: 0, out: 1 });
  });

  it("takes long enough to watch and is up before a child looks away", () => {
    expect(FLAG_RISE.climb).toBeGreaterThanOrEqual(1.2);
    expect(FLAG_RISE.climb).toBeLessThanOrEqual(2.5);
  });
});

describe("where a race flag is drawn", () => {
  const spot = { x: 12, y: 3.5, z: -7 };
  const turns = [0, 1.75, Math.PI, -2.2];
  const matrix = new THREE.Matrix4();
  /** A point of the flag as it is made, flying: `up` above the middle of its hoist, `along` out from the pole, `across` to one side. */
  const point = (up: number, along: number, across = 0) => new THREE.Vector3(across, FLAG_HOIST.high + up, along);
  const drawn = (p: THREE.Vector3, turn: number, age: number) => p.clone().applyMatrix4(flagMatrix(matrix, spot, turn, age));

  it("slides from low on the pole, where Milo can reach it, to high over his head", () => {
    expect(FLAG_HOIST.low).toBeGreaterThan(0.7);
    expect(FLAG_HOIST.low).toBeLessThan(1.2);
    expect(FLAG_HOIST.high).toBeGreaterThan(FLAG_HOIST.low + 1.2);
  });

  it("keeps the edge along the pole on the pole and upright all the way up, whichever way the place is turned", () => {
    for (const turn of turns) {
      for (const age of [...moments, Infinity]) {
        const { lift } = flagPose(age);
        for (const up of [-0.3, 0, 0.3]) {
          const at = drawn(point(up, 0), turn, age);
          expect(at.x).toBeCloseTo(spot.x, 9);
          expect(at.z).toBeCloseTo(spot.z, 9);
          expect(at.y).toBeCloseTo(spot.y + FLAG_HOIST.low + (FLAG_HOIST.high - FLAG_HOIST.low) * lift + up, 9);
        }
      }
    }
  });

  it("flies out the way its place is turned once it is up: level, at its full length, and its own shape", () => {
    for (const turn of turns) {
      const hoist = drawn(point(0, 0), turn, Infinity);
      const end = drawn(point(0, 1), turn, Infinity);
      expect(end.x).toBeCloseTo(spot.x + Math.sin(turn), 9);
      expect(end.y).toBeCloseTo(spot.y + FLAG_HOIST.high, 9);
      expect(end.z).toBeCloseTo(spot.z + Math.cos(turn), 9);
      // A fold that stands out to one side stands out just as far, square to the flag.
      const fold = drawn(point(0, 1, 0.1), turn, Infinity);
      expect(fold.distanceTo(end)).toBeCloseTo(0.1, 9);
      expect(fold.clone().sub(end).dot(end.clone().sub(hoist))).toBeCloseTo(0, 9);
    }
  });

  it("hangs from its hoist as it starts: its free end below, close to the pole on the side it will fly to, the cloth not stretched", () => {
    for (const turn of turns) {
      const hoist = drawn(point(0, 0), turn, 0);
      const end = drawn(point(0, 1), turn, 0);
      const outward = (end.x - hoist.x) * Math.sin(turn) + (end.z - hoist.z) * Math.cos(turn);
      const sideways = (end.x - hoist.x) * Math.cos(turn) - (end.z - hoist.z) * Math.sin(turn);
      expect(outward).toBeCloseTo(FLAG_RISE.furled * Math.cos(FLAG_RISE.droop), 9);
      expect(sideways).toBeCloseTo(0, 9);
      expect(hoist.y - end.y).toBeCloseTo(FLAG_RISE.furled * Math.sin(FLAG_RISE.droop), 9);
      expect(end.distanceTo(hoist)).toBeCloseTo(FLAG_RISE.furled, 9);
    }
  });

  it("hangs the way it waited, and swings round into the breeze the short way as it rises", () => {
    const bearing = (age: number, flies: number, waited: number) => {
      const hoist = point(0, 0).applyMatrix4(flagMatrix(matrix, spot, flies, age, waited));
      const end = point(0, 1).applyMatrix4(flagMatrix(matrix, spot, flies, age, waited));
      return Math.atan2(end.x - hoist.x, end.z - hoist.z);
    };
    const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (const [flies, waited] of [[2.3, 0.4], [3, -3], [-2.9, 2.8], [1, 1]]) {
      expect(between(bearing(0, flies, waited), waited)).toBeLessThan(1e-9);
      expect(between(bearing(Infinity, flies, waited), flies)).toBeLessThan(1e-9);
      let last = between(flies, waited);
      for (const age of climbing) {
        const left = between(bearing(age, flies, waited), flies);
        expect(left, `at ${age.toFixed(2)} s`).toBeLessThanOrEqual(last + 1e-9);
        last = left;
      }
    }
  });

  it("turns slowly to and fro while it waits, so nobody sees it from its edge for long", () => {
    for (let index = 0; index < 6; index++) {
      const turned = Array.from({ length: 200 }, (_, k) => waitingSwing(k * 0.05, index));
      expect(Math.max(...turned)).toBeGreaterThan(0.6);
      expect(Math.min(...turned)).toBeLessThan(-0.6);
      for (let k = 1; k < turned.length; k++) expect(Math.abs(turned[k] - turned[k - 1]) / 0.05).toBeLessThan(0.8);
      // From wherever one looks, a third of its cloth and more is to be seen within three seconds.
      for (let from = 0; from < Math.PI; from += 0.2) expect(Math.max(...turned.slice(0, 100).map((turn) => Math.abs(Math.sin(from - turn))))).toBeGreaterThan(0.6);
    }
  });

  it("is never longer than its cloth on the way up", () => {
    for (const age of moments) {
      const hoist = drawn(point(0, 0), 0.7, age);
      const end = drawn(point(0, 1), 0.7, age);
      expect(end.distanceTo(hoist), `at ${age.toFixed(2)} s`).toBeLessThanOrEqual(1 + 1e-9);
      expect(end.y, `at ${age.toFixed(2)} s`).toBeLessThanOrEqual(hoist.y + 1e-9);
    }
  });
});
