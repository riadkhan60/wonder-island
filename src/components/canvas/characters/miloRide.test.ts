import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SLED } from "@/game/logic/sledRace";
import { CLIMBING_WALL } from "@/game/world/peaks/courses";
import { SKYE_AIR, SLED_HANDS, SLED_SEAT } from "../worlds/peaks/creatures";
import { CLING, HOLDS } from "../worlds/peaks/rides";
import { skeleton } from "@/test/miloBody";
import { blendHeld, heldPose, newHeldPose, type Grips } from "./miloRide";

type V = readonly [number, number, number];

const vector = ([x, y, z]: V) => new THREE.Vector3(x, y, z);
const STILL = { steer: 0, speed: 0, time: 0, cheer: 0 };

describe("Milo sitting on his sled", () => {
  // Where his sled's rope is, measured from the top of its seat under him: his left paw (at -x) first.
  const rope = (side: number): V => [side * SLED_HANDS.milo[0], SLED_HANDS.milo[1] - SLED_SEAT.y, SLED_HANDS.milo[2] - SLED_SEAT.z];
  const grips: Grips = [rope(-1), rope(1)];

  it("holds the rope in both paws, either side of his tummy", () => {
    const bones = skeleton(heldPose("sit", grips, STILL));
    for (const i of [0, 1]) expect(bones.paw(i).distanceTo(vector(grips[i])), `paw ${i}`).toBeLessThan(0.035);
  });

  it("sits on the seat, with his feet on the sled in front of him", () => {
    const bones = skeleton(heldPose("sit", grips, STILL));
    const lowest = Math.min(...bones.torso().map((p) => p.y));
    expect(lowest).toBeGreaterThan(-0.015);
    expect(lowest).toBeLessThan(0.015);
    for (const i of [0, 1]) {
      expect(bones.sole(i).y, `foot ${i}`).toBeGreaterThan(-0.02);
      expect(bones.sole(i).y, `foot ${i}`).toBeLessThan(0.035);
      const toe = bones.toe(i);
      expect(toe.z, `foot ${i}`).toBeGreaterThan(0.25);
      // Behind the bar across the front of the sled, and over the seat between its rails.
      expect(toe.z + SLED_SEAT.z, `foot ${i}`).toBeLessThan(SLED.halfLength - 0.15);
      expect(Math.abs(toe.x) + 0.11, `foot ${i}`).toBeLessThan(SLED.halfWidth - 0.07);
    }
  });

  it("leans into the way he steers, still holding the rope", () => {
    for (const steer of [-1, 1]) {
      const pose = heldPose("sit", grips, { ...STILL, steer });
      expect(Math.sign(pose.tilt), `steer ${steer}`).toBe(steer);
      expect(Math.abs(pose.tilt), `steer ${steer}`).toBeGreaterThan(0.1);
      const bones = skeleton(pose);
      for (const i of [0, 1]) expect(bones.paw(i).distanceTo(vector(grips[i])), `steer ${steer} paw ${i}`).toBeLessThan(0.035);
      // Steering right, his head goes over to his right, which is -x for someone facing +z.
      expect(Math.sign(-bones.nose().x), `steer ${steer}`).toBe(steer);
    }
  });

  it("throws both paws up in the air when he cheers", () => {
    const bones = skeleton(heldPose("sit", grips, { ...STILL, cheer: 1 }));
    for (const i of [0, 1]) expect(bones.paw(i).y, `paw ${i}`).toBeGreaterThan(bones.shoulder(i).y + 0.15);
  });

  it("streams his ears back the faster he goes", () => {
    const slow = heldPose("sit", grips, STILL).earBack;
    const fast = heldPose("sit", grips, { ...STILL, speed: 9 }).earBack;
    expect(fast).toBeLessThan(slow - 0.3);
  });
});

describe("Milo sitting in the grass while he waits", () => {
  const knees: Grips = [[-0.2, 0.3, 0.3], [0.2, 0.3, 0.3]];

  it("stretches his legs out in front of him, with his soles up to be seen", () => {
    const rest = heldPose("rest", knees, STILL);
    for (const foot of rest.feet) {
      expect(foot.z).toBeGreaterThan(0.25);
      expect(foot.pitch).toBeLessThan(-0.8);
    }
  });

  it("sits lower than on a seat, and hardly leans", () => {
    const rest = heldPose("rest", knees, STILL);
    expect(rest.bodyY).toBeLessThan(-0.05);
    expect(Math.abs(rest.lean)).toBeLessThan(0.15);
  });
});

describe("Milo riding on Skye", () => {
  // The feathers at the bottom of her neck, measured from the middle of her back under him.
  const [gx, gy, gz] = SKYE_AIR.grip;
  const grips: Grips = [
    [-gx, gy, gz],
    [gx, gy, gz],
  ];

  it("holds on with both paws, sitting on her back", () => {
    const bones = skeleton(heldPose("ride", grips, STILL));
    for (const i of [0, 1]) expect(bones.paw(i).distanceTo(vector(grips[i])), `paw ${i}`).toBeLessThan(0.035);
    const lowest = Math.min(...bones.torso().map((p) => p.y));
    expect(lowest).toBeGreaterThan(-0.015);
    expect(lowest).toBeLessThan(0.015);
  });

  it("puts his feet down on her back in front of him, toes pointing down her sides", () => {
    const bones = skeleton(heldPose("ride", grips, STILL));
    for (const i of [0, 1]) {
      expect(bones.sole(i).y, `foot ${i}`).toBeLessThan(-0.03);
      expect(bones.toe(i).y, `foot ${i}`).toBeLessThan(bones.heel(i).y - 0.05);
      expect(bones.toe(i).z, `foot ${i}`).toBeGreaterThan(0.25);
      expect(Math.abs(bones.sole(i).x), `foot ${i}`).toBeGreaterThanOrEqual(0.14);
    }
    expect(Math.sign(bones.sole(0).x)).toBe(-1);
    expect(Math.sign(bones.sole(1).x)).toBe(1);
  });

  it("leans well forward, with his head up to see where they are going", () => {
    const pose = heldPose("ride", grips, STILL);
    expect(pose.lean).toBeGreaterThan(heldPose("sit", grips, STILL).lean);
    // His face looks ahead, not down at her back.
    expect(pose.lean + pose.headPitch).toBeLessThan(0.1);
  });

  it("streams his ears right back in the wind", () => {
    expect(heldPose("ride", grips, { ...STILL, speed: 8.5 }).earBack).toBeLessThan(-0.9);
  });
});

describe("Milo holding on to the climbing rock", () => {
  // The face of the rock is CLING.out in front of his feet; the front of each hold stands HOLDS.out + its depth out from it.
  const face = CLING.out;
  const holdFront = face - HOLDS.out - HOLDS.size[2];
  const grips: Grips = [
    [-0.15, CLING.hang, holdFront - 0.05],
    [0.15, CLING.hang, holdFront - 0.05],
  ];

  it("holds the front of the hold above him in both paws", () => {
    const bones = skeleton(heldPose("climb", grips, STILL));
    for (const i of [0, 1]) expect(bones.paw(i).distanceTo(vector(grips[i])), `paw ${i}`).toBeLessThan(0.035);
  });

  it("keeps his nose, ears, tummy and toes off the rock", () => {
    const bones = skeleton(heldPose("climb", grips, STILL));
    expect(bones.nose().z).toBeLessThan(face - 0.04);
    for (const i of [0, 1]) {
      expect(bones.earTip(i).z, `ear ${i}`).toBeLessThan(face - 0.04);
      expect(bones.toe(i).z, `foot ${i}`).toBeLessThan(face - 0.02);
    }
    expect(Math.max(...bones.torso().map((p) => p.z))).toBeLessThan(face - 0.02);
  });

  it("keeps his ears laid back below the hold above him", () => {
    const bones = skeleton(heldPose("climb", grips, STILL));
    const nextHoldBottom = CLING.hang + CLIMBING_WALL.rowGap - HOLDS.size[1];
    for (const i of [0, 1]) expect(bones.earTip(i).y, `ear ${i}`).toBeLessThan(nextHoldBottom - 0.1);
  });

  it("never lets go of the rock to cheer", () => {
    const bones = skeleton(heldPose("climb", grips, { ...STILL, cheer: 1 }));
    for (const i of [0, 1]) expect(bones.paw(i).distanceTo(vector(grips[i])), `paw ${i}`).toBeLessThan(0.035);
  });

  it("looks up the rock", () => {
    const pose = heldPose("climb", grips, STILL);
    expect(pose.lean + pose.headPitch).toBeLessThan(-0.1);
  });

  it("reaches for a hold beyond his reach with his arm stretched out towards it", () => {
    const far: Grips = [[-0.15, CLING.hang + CLIMBING_WALL.rowGap, holdFront - 0.05], grips[1]];
    const bones = skeleton(heldPose("climb", far, STILL));
    const shoulder = bones.shoulder(0);
    const toward = vector(far[0]).sub(shoulder).normalize();
    const along = bones.paw(0).sub(shoulder).normalize();
    expect(toward.angleTo(along)).toBeLessThan(0.06);
    // And the other paw keeps hold.
    expect(bones.paw(1).distanceTo(vector(grips[1]))).toBeLessThan(0.035);
  });
});

describe("Blending one pose into another", () => {
  it("moves every number part of the way, and all the way when asked", () => {
    const from = heldPose("sit", [[-0.27, 0.32, 0.34], [0.27, 0.32, 0.34]], STILL);
    const to = heldPose("climb", [[-0.15, 0.7, 0.26], [0.15, 0.7, 0.26]], STILL);
    const half = blendHeld(heldPose("sit", [[-0.27, 0.32, 0.34], [0.27, 0.32, 0.34]], STILL), to, 0.5);
    expect(half.lean).toBeCloseTo((from.lean + to.lean) / 2, 9);
    expect(half.arms[1].x).toBeCloseTo((from.arms[1].x + to.arms[1].x) / 2, 9);
    expect(half.feet[0].z).toBeCloseTo((from.feet[0].z + to.feet[0].z) / 2, 9);
    expect(blendHeld(newHeldPose(), to, 1)).toEqual(to);
  });
});
