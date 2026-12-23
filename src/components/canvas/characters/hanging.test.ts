/** Little ones who hang from a rail by their feet when they are home: how they get up there, and how they hang. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BATLING_BEDS, BATLING_RAIL } from "@/game/world/funfair/layout";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { getWorld } from "@/game/world/worlds";
import { bounds, corners } from "@/test/models";
import { getLittleOneGeometry } from "./friendParts";
import { hangingAt, HANG_TIME } from "./hanging";

const batling = corners(getLittleOneGeometry("batling"));
/** All of a batling where it is drawn, `up` of its way from the ground (0) to hanging still (1). */
function drawn(bed: { x: number; z: number }, up: number, time = 0) {
  const ground = terrainHeight(bed.x, bed.z);
  const { y, tip, yaw } = hangingAt(up, ground, BATLING_RAIL, time, 1.9);
  const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, yaw, 0, "YXZ")).setPosition(bed.x, y, bed.z);
  return { ground, y, tip, points: batling.map((p) => p.clone().applyMatrix4(place)) };
}

describe("batlings at home", () => {
  it("have a rail over their beds, which their world tells of", () => {
    expect(getWorld("funfair").mission.hang).toBe(BATLING_RAIL);
    for (const bed of BATLING_BEDS) {
      expect(BATLING_RAIL - terrainHeight(bed.x, bed.z)).toBeGreaterThan(1.5);
      expect(BATLING_RAIL - terrainHeight(bed.x, bed.z)).toBeLessThan(2.4);
    }
    // No other world has little ones who hang.
    for (const id of ["forest", "garden", "harbour"] as const) expect(getWorld(id).mission.hang).toBeUndefined();
  });

  it("hang by their feet, heads down and clear of the grass, and look out to whoever comes up from the south", () => {
    for (const bed of BATLING_BEDS) {
      for (const time of [0, 1.3, 2.9, 5.1]) {
        const { ground, points } = drawn(bed, 1, time);
        const { min, max } = bounds(points);
        expect(max.y - BATLING_RAIL).toBeLessThan(0.05);
        expect(max.y - BATLING_RAIL).toBeGreaterThan(-0.1);
        expect(min.y - ground).toBeGreaterThan(0.6);
        // Its feet are over its head, and its nose is towards the south.
        const eyes = new THREE.Vector3(0, 0.45, 0.3);
        const { tip, yaw, y } = hangingAt(1, ground, BATLING_RAIL, time, 1.9);
        eyes.applyEuler(new THREE.Euler(tip, yaw, 0, "YXZ"));
        expect(eyes.y).toBeLessThan(-0.3);
        expect(eyes.z).toBeGreaterThan(0.12);
        expect(y).toBeGreaterThan(ground);
      }
    }
  });

  it("swing a little where they hang, each in its own time, and never far", () => {
    const tips = Array.from({ length: 200 }, (_, i) => drawn(BATLING_BEDS[0], 1, i / 20).tip);
    expect(Math.max(...tips) - Math.min(...tips)).toBeGreaterThan(0.1);
    expect(Math.max(...tips) - Math.min(...tips)).toBeLessThan(0.5);
    const { tip: other } = hangingAt(1, 0, 2, 3, 0);
    expect(other).not.toBeCloseTo(hangingAt(1, 0, 2, 3, 1.9).tip, 3);
  });

  it("flutter up from the ground onto the rail and swing over, without a step and without ever touching the grass again", () => {
    const [bed] = BATLING_BEDS;
    const [start, step] = [drawn(bed, 0), 1 / (HANG_TIME * 60)];
    expect(start.y).toBeCloseTo(start.ground, 6);
    expect(start.tip).toBeCloseTo(0, 6);
    let before = start;
    let highest = 0;
    for (let up = step; up <= 1; up += step) {
      const now = drawn(bed, up);
      expect(Math.abs(now.y - before.y) * 60, up.toFixed(2)).toBeLessThan(5);
      expect(Math.abs(now.tip - before.tip) * 60, up.toFixed(2)).toBeLessThan(9);
      if (up > 0.02) expect(bounds(now.points).min.y).toBeGreaterThan(now.ground - 0.01);
      highest = Math.max(highest, now.y);
      before = now;
    }
    // They land on top of the rail before they swing down.
    expect(highest).toBeGreaterThan(BATLING_RAIL);
    expect(HANG_TIME).toBeGreaterThan(1);
    expect(HANG_TIME).toBeLessThan(3);
  });
});
