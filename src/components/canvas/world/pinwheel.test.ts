import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { corners, facesOf } from "@/test/models";
import { PAINT } from "../worlds/airfield/palette";
import { PINWHEEL, PINWHEEL_SPIN, pinwheelAngle, pinwheelMatrix } from "./pinwheel";
import { buildWheel } from "./pinwheelModel";

const DT = 1 / 60;
const WHEELS = [0, 1, 2, 3, 4, 5];
/** Radians a second at which four sails of one colour pass a spot three times in that second. */
const THREE_A_SECOND = (Math.PI * 2 * 3) / 4;

describe("how a pinwheel turns", () => {
  it("is held by the ivy until Milo helps: it only tugs at it a little, now and then", () => {
    for (const i of WHEELS) {
      const angles = Array.from({ length: 3600 }, (_, k) => pinwheelAngle(null, k * DT, i, false));
      expect(Math.max(...angles.map(Math.abs))).toBeLessThanOrEqual(PINWHEEL_SPIN.tug + 1e-9);
      expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(PINWHEEL_SPIN.tug * 0.8);
      // It rests for more than half of the time.
      expect(angles.filter((angle) => Math.abs(angle) < PINWHEEL_SPIN.tug * 0.05).length / angles.length).toBeGreaterThan(0.5);
      for (let k = 1; k < angles.length; k++) expect(Math.abs(angles[k] - angles[k - 1]) / DT).toBeLessThan(0.8);
    }
  });

  it("starts from rest when Milo frees it, faster and faster, and goes round for good", () => {
    for (const i of WHEELS) {
      const freed = 41.3 + i * 0.7;
      const at = (age: number) => pinwheelAngle(age, freed + age, i, false);
      // It goes on from just where the ivy held it.
      expect(at(0)).toBeCloseTo(pinwheelAngle(null, freed, i, false), 9);
      const speeds = Array.from({ length: 1200 }, (_, k) => (at((k + 1) * DT) - at(k * DT)) / DT);
      expect(Math.abs(speeds[0])).toBeLessThan(0.8);
      // The way the wind pushes its pockets: with the clock, for somebody in front of it, and never back.
      expect(at(1)).toBeLessThan(-0.4);
      for (let k = 20; k < speeds.length; k++) expect(speeds[k], `wheel ${i} after ${(k * DT).toFixed(2)} s`).toBeLessThan(0);
      // After three seconds it is going well: once round in no more than three seconds.
      for (const speed of speeds.slice(180)) expect(Math.abs(speed)).toBeGreaterThan((Math.PI * 2) / 3);
      // No jerks; and once it is going, only the breeze is left to hurry it or slow it down, and no ivy.
      for (let k = 1; k < speeds.length; k++) expect(Math.abs(speeds[k] - speeds[k - 1]) / DT, `wheel ${i} after ${(k * DT).toFixed(2)} s`).toBeLessThan(k < 240 ? 9 : 0.8);
    }
  });

  it("never flickers: no spot sees three sails of one colour go by in a second", () => {
    for (const i of WHEELS) {
      for (const age of [null, 0, 0.5, 2, 30, Infinity]) {
        for (let time = 0; time < 40; time += 0.37) {
          const now = pinwheelAngle(age, time, i, false);
          const next = pinwheelAngle(age === null ? null : age + DT, time + DT, i, false);
          expect(Math.abs(next - now) / DT).toBeLessThan(THREE_A_SECOND);
        }
      }
    }
  });

  it("goes round at once on a later visit, each wheel at a turn of its own", () => {
    const now = WHEELS.map((i) => pinwheelAngle(Infinity, 12.3, i, false));
    const later = WHEELS.map((i) => pinwheelAngle(Infinity, 13.3, i, false));
    now.forEach((angle, i) => {
      expect(Number.isFinite(angle)).toBe(true);
      expect(later[i] - angle).toBeLessThan(-(Math.PI * 2) / 3.2);
    });
    // No two go round in step: now one is ahead, and now the other.
    for (const i of WHEELS) {
      for (const j of WHEELS.slice(0, i)) {
        const ahead = Array.from({ length: 60 }, (_, k) => pinwheelAngle(Infinity, k / 2, i, false) - pinwheelAngle(Infinity, k / 2, j, false));
        expect(Math.max(...ahead) - Math.min(...ahead), `${i} and ${j}`).toBeGreaterThan(0.4);
      }
    }
  });

  it("goes round slowly for somebody who asked for less motion, and does not tug", () => {
    for (const i of WHEELS) {
      for (let time = 0; time < 30; time += 0.5) {
        expect(pinwheelAngle(null, time, i, true)).toBe(0);
        const speed = (pinwheelAngle(Infinity, time + DT, i, true) - pinwheelAngle(Infinity, time, i, true)) / DT;
        expect(speed).toBeLessThan(-0.2);
        expect(speed).toBeGreaterThan(-1);
      }
      expect(pinwheelAngle(0, 41, i, true)).toBeCloseTo(0, 9);
    }
  });
});

describe("where a pinwheel is drawn", () => {
  const spot = { x: 12.5, y: 1.7, z: -40.25 };
  const turn = 0.8;
  const placed = new THREE.Matrix4().makeRotationY(turn).setPosition(spot.x, spot.y, spot.z);
  const wheel = corners(buildWheel());

  it("stands as it was made when it has not turned", () => {
    const at = pinwheelMatrix(new THREE.Matrix4(), spot, turn, 0);
    for (const corner of wheel) expect(corner.clone().applyMatrix4(at).distanceTo(corner.clone().applyMatrix4(placed))).toBeLessThan(1e-6);
  });

  it("goes round its own axle, which looks out and a little up from the top of the pole", () => {
    const hub = new THREE.Vector3(0, PINWHEEL.axle, PINWHEEL.out);
    const axle = new THREE.Vector3(0, Math.sin(PINWHEEL.tilt), Math.cos(PINWHEEL.tilt));
    for (const angle of [0.4, -1.7, 3, 40]) {
      const at = pinwheelMatrix(new THREE.Matrix4(), spot, turn, angle);
      for (const far of [0, 0.3]) {
        const middle = hub.clone().addScaledVector(axle, far);
        expect(middle.clone().applyMatrix4(at).distanceTo(middle.clone().applyMatrix4(placed))).toBeLessThan(1e-6);
      }
      // Everything else moves, and keeps its distance from the axle.
      const line = new THREE.Line3(hub, hub.clone().add(axle));
      const seen = new THREE.Line3(hub.clone().applyMatrix4(placed), hub.clone().add(axle).applyMatrix4(placed));
      const off = (p: THREE.Vector3, l: THREE.Line3) => p.distanceTo(l.closestPointToPoint(p, false, new THREE.Vector3()));
      for (const corner of wheel) expect(off(corner.clone().applyMatrix4(at), seen)).toBeCloseTo(off(corner, line), 5);
    }
    // With the clock for somebody in front of it when the turn is below nought.
    const tip = hub.clone().add(new THREE.Vector3(0, Math.cos(PINWHEEL.tilt), -Math.sin(PINWHEEL.tilt)));
    const moved = tip.clone().applyMatrix4(pinwheelMatrix(new THREE.Matrix4(), { x: 0, y: 0, z: 0 }, 0, -0.5));
    // He looks along -z, so his right hand is towards +x.
    expect(moved.x).toBeGreaterThan(0.4);
  });

  it("never meets its pole or comes down to Milo's ears, whichever way round it is", () => {
    // The pole goes up to the axle, which is metal; the paper goes round in front of it.
    const paper = facesOf(buildWheel()).filter((face) => !face.is(PAINT.metal)).flatMap((face) => face.corners);
    expect(paper.length).toBeGreaterThan(200);
    for (let angle = 0; angle < Math.PI / 2; angle += 0.05) {
      const at = pinwheelMatrix(new THREE.Matrix4(), { x: 0, y: 0, z: 0 }, 0, angle);
      for (const corner of wheel) {
        const p = corner.clone().applyMatrix4(at);
        expect(p.y).toBeGreaterThan(PINWHEEL.clear);
      }
      for (const corner of paper) {
        const p = corner.clone().applyMatrix4(at);
        if (p.y < PINWHEEL.axle + 0.1) expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.1);
      }
    }
  });
});
