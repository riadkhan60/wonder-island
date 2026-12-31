import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { grownOn } from "@/test/grown";
import { layOn, settle } from "./settle";

describe("what grows on a slope", () => {
  it("goes down to the lowest ground under the rim of its foot, whichever way the slope falls", () => {
    for (const [fx, fz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0.3, -0.3]]) {
      const ground = (x: number, z: number) => 5 + x * fx + z * fz;
      const bush = new THREE.Object3D();
      bush.position.set(3, ground(3, 2) - 0.1, 2);
      settle(bush, ground, 1);
      expect(bush.position.y).toBeLessThanOrEqual(ground(3, 2) - 0.1 - Math.hypot(fx, fz) * 0.9);
      expect(bush.position.y).toBeGreaterThanOrEqual(ground(3, 2) - 0.1 - Math.hypot(fx, fz) - 1e-9);
    }
  });

  it("stays where it is on flat ground, and in a hollow", () => {
    const thing = new THREE.Object3D();
    thing.position.set(1, 2, 1);
    settle(thing, () => 2, 1);
    expect(thing.position.y).toBe(2);
    settle(thing, (x, z) => 2 + (x - 1) ** 2 + (z - 1) ** 2, 1);
    expect(thing.position.y).toBe(2);
  });

  it("lies on the ground as the ground leans, however it is turned", () => {
    const ground = (x: number, z: number) => 3 + x * 0.1 - z * 0.2;
    const ring = new THREE.Object3D();
    ring.position.set(4, ground(4, 1), 1);
    layOn(ring, ground, 1, 0.7);
    ring.updateMatrixWorld();
    for (const angle of [0, 1, 2, 3, 4, 5]) {
      const rim = ring.localToWorld(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)));
      expect(rim.y).toBeCloseTo(ground(rim.x, rim.z), 6);
    }
  });

  it("never sinks so deep on any island that it looks swallowed", () => {
    for (const world of ALL_WORLDS) {
      if (world.id === "garden") continue;
      for (const thing of grownOn(world.id)) {
        const object = new THREE.Object3D();
        object.position.set(thing.x, thing.y, thing.z);
        settle(object, world.terrainHeight, 0.9 * thing.scale);
        expect(thing.y - object.position.y, `${world.name}: ${thing.kind} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeLessThan((thing.top - thing.y) * 0.5);
      }
    }
  }, 60_000);
});
