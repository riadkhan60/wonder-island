import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { HELMET } from "./miloHelmet";
import { MILO_RIG } from "./miloParts";
import { HEAD_STEADY, STROKE_SECONDS, strokeAt, swimArm, swimLean } from "./miloSwim";

const STEPS = [0, 0.25, 0.5, 0.75, 1];
const WAVES = [-1, -0.5, 0, 0.5, 1];

describe("Milo's swimming stroke", () => {
  it("strokes once with each paddle: from nothing, to full, and back to nothing", () => {
    expect(strokeAt(0)).toBeCloseTo(0);
    expect(strokeAt(STROKE_SECONDS / 2)).toBeCloseTo(1);
    expect(strokeAt(STROKE_SECONDS - 1e-6)).toBeCloseTo(0, 3);
    expect(strokeAt(STROKE_SECONDS)).toBe(0);
    expect(strokeAt(10)).toBe(0);
  });

  it("finishes each stroke before the next paddle, so his arms never jump", () => {
    expect(STROKE_SECONDS).toBeLessThanOrEqual(PLAYER.paddleInterval);
    expect(STROKE_SECONDS).toBeGreaterThan(0.2);
  });

  it("floats with his arms out wide, like a starfish, when he is still", () => {
    for (const side of [-1, 1] as const) {
      const arm = swimArm(side, 0, 0, 0, 0);
      expect(arm.raise).toBeGreaterThan(0.8);
      expect(Math.abs(arm.swing)).toBeLessThan(0.05);
    }
    // And waves them gently up and down.
    expect(swimArm(1, 0, 0, 1, 0).raise - swimArm(1, 0, 0, -1, 0).raise).toBeGreaterThan(0.1);
  });

  it("sweeps his arms down to his sides as he paddles up", () => {
    for (const along of [0, 1]) {
      expect(swimArm(1, 1, along, 0, 0).raise).toBeLessThan(swimArm(1, 0, along, 0, 0).raise - 0.4);
    }
  });

  it("reaches forward with one arm and then the other when he swims along", () => {
    // Forward is a negative swing.
    for (const beat of [-1, 0, 1]) {
      expect((swimArm(-1, 0, 1, 0, beat).swing + swimArm(1, 0, 1, 0, beat).swing) / 2).toBeLessThan(-0.4);
    }
    // Lower than when he floats, out in front of him.
    for (const side of [-1, 1] as const) expect(swimArm(side, 0, 1, 0, 0).raise).toBeLessThan(swimArm(side, 0, 0, 0, 0).raise - 0.3);
    // In turn: when one is furthest forward, the other is furthest back.
    expect(swimArm(-1, 0, 1, 0, 1).swing).toBeLessThan(swimArm(1, 0, 1, 0, 1).swing - 0.6);
    expect(swimArm(-1, 0, 1, 0, -1).swing).toBeGreaterThan(swimArm(1, 0, 1, 0, -1).swing + 0.6);
  });

  it("leans into the water more the faster he swims along", () => {
    expect(swimLean(0)).toBeGreaterThan(0);
    expect(swimLean(0)).toBeLessThan(0.3);
    expect(swimLean(1)).toBeGreaterThan(swimLean(0) + 0.3);
    expect(swimLean(1)).toBeLessThan(0.9);
  });

  it("never puts a paw inside his helmet, in any swimming pose", () => {
    const neck = new THREE.Vector3(...MILO_RIG.neck);
    for (const along of STEPS) {
      // The head leans back against the body's lean, and the dome turns with it.
      const head = new THREE.Euler(-swimLean(along) * HEAD_STEADY, 0, 0);
      const dome = new THREE.Vector3(...HELMET.centre).applyEuler(head).add(neck);
      for (const stroke of STEPS) {
        for (const wave of WAVES) {
          for (const beat of WAVES) {
            for (const [side, shoulder] of [
              [-1, MILO_RIG.shoulderLeft],
              [1, MILO_RIG.shoulderRight],
            ] as const) {
              const pose = swimArm(side, stroke, along, wave, beat);
              const arm = new THREE.Object3D();
              arm.position.set(shoulder[0], shoulder[1], shoulder[2]);
              arm.rotation.set(pose.swing, 0, side * (0.3 + Math.min(pose.raise, HELMET.armRaise)));
              arm.updateMatrix();
              const paw = new THREE.Vector3(0, -0.26, 0.01).applyMatrix4(arm.matrix);
              const label = `side ${side}, along ${along}, stroke ${stroke}, wave ${wave}, beat ${beat}`;
              expect(paw.distanceTo(dome) - 0.082, label).toBeGreaterThan(HELMET.radius + 0.02);
            }
          }
        }
      }
    }
  });
});
