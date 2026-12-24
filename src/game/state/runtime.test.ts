import { afterEach, describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { getWorld } from "@/game/world/worlds";
import { placeAtSpawn, runtime } from "./runtime";

afterEach(() => placeAtSpawn(getWorld("forest")));

describe("arriving in a world", () => {
  it("stands Milo on the ground at the start, with the camera behind him", () => {
    const world = getWorld("jungle");
    runtime.player.verticalSpeed = 5;
    runtime.player.grounded = false;
    runtime.teleport = { x: 1, z: 2 };
    placeAtSpawn(world);
    expect(runtime.player.x).toBe(world.spawn.x);
    expect(runtime.player.z).toBe(world.spawn.z);
    expect(runtime.player.y).toBeCloseTo(world.groundHeight(world.spawn.x, world.spawn.z), 9);
    expect(runtime.player.verticalSpeed).toBe(0);
    expect(runtime.player.grounded).toBe(true);
    expect(runtime.view).toEqual({ x: runtime.player.x, y: runtime.player.y, z: runtime.player.z });
    expect(runtime.camera.yaw).toBe(world.spawn.yaw);
    expect(runtime.teleport).toBeNull();
  });

  it("forgets whatever a game or a ride of the last world was doing with him and with those who come along", () => {
    runtime.shotKeepsMilo = false;
    runtime.racing = true;
    runtime.away = ["vera"];
    runtime.waitAt = { x: 1, y: 2, z: 3 };
    placeAtSpawn(getWorld("beach"));
    expect(runtime.carry).toBeNull();
    expect(runtime.shot).toBeNull();
    expect(runtime.shotKeepsMilo).toBe(true);
    expect(runtime.racing).toBe(false);
    expect(runtime.away).toEqual([]);
    expect(runtime.waitAt).toBeNull();
  });

  it("looks down at Milo the usual way on every island", () => {
    runtime.camera.pitch = 0.9;
    placeAtSpawn(getWorld("savanna"));
    expect(runtime.camera.pitch).toBe(CAMERA.pitch);
  });

  it("looks up a little more on the moon, at the stars and the Earth", () => {
    const moon = getWorld("moon");
    placeAtSpawn(moon);
    expect(runtime.camera.pitch).toBe(moon.cameraPitch);
    expect(runtime.camera.pitch).toBeLessThan(CAMERA.pitch);
    expect(runtime.camera.pitch).toBeGreaterThanOrEqual(CAMERA.minPitch);
  });

  it("goes back to the usual view when Milo flies home from the moon", () => {
    placeAtSpawn(getWorld("moon"));
    placeAtSpawn(getWorld("forest"));
    expect(runtime.camera.pitch).toBe(CAMERA.pitch);
  });
});
