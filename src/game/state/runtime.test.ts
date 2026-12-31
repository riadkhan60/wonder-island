import { afterEach, describe, expect, it } from "vitest";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { CAMERA } from "@/game/config/player";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { carried, placeAtSpawn, runtime, type CarryRuntime } from "./runtime";

afterEach(() => placeAtSpawn(getWorld("forest")));

const inBasket = (): CarryRuntime => ({ x: 1, y: 9, z: 3, yaw: 0, pitch: 0, roll: 0, pose: "stand", steer: 0, speed: 0, grips: [[0, 0, 0], [0, 0, 0]] });

describe("what carries Milo", () => {
  it("is the balloon before anything else, for a game's own runner sets him down in every frame in which it has nothing for him to do", () => {
    expect(carried()).toBeNull();
    const kart = { ...inBasket(), y: 1 };
    runtime.carry = kart;
    expect(carried()).toBe(kart);
    const basket = inBasket();
    runtime.lifted = { carry: basket, waits: { x: 1, y: 2, z: 3 }, eye: { x: 1, y: 0, z: 3, higher: 1 } };
    expect(carried()).toBe(basket);
    runtime.carry = null;
    expect(carried()).toBe(basket);
  });
});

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
    runtime.lifted = { carry: inBasket(), waits: { x: 1, y: 2, z: 3 }, eye: { x: 1, y: 0, z: 3, higher: 1 } };
    placeAtSpawn(getWorld("beach"));
    expect(runtime.carry).toBeNull();
    expect(runtime.lifted).toBeNull();
    expect(runtime.shot).toBeNull();
    expect(runtime.shotKeepsMilo).toBe(true);
    expect(runtime.racing).toBe(false);
    expect(runtime.away).toEqual([]);
    expect(runtime.waitAt).toBeNull();
  });

  it("does not have the camera stand further back than somebody has zoomed, though it did so in the last place", () => {
    runtime.camera.stepsBack = true;
    placeAtSpawn(ALL_WORLDS[0]);
    expect(runtime.camera.stepsBack).toBe(false);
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

  it("looks up at the summit of Breezy Peaks as Milo lands, and not on the next island", () => {
    const peaks = getWorld("peaks");
    placeAtSpawn(peaks);
    expect(runtime.camera).toMatchObject({ pitch: peaks.firstLook, firstLook: true });
    expect(runtime.camera.pitch).toBeLessThan(CAMERA.pitch);
    placeAtSpawn(getWorld("forest"));
    expect(runtime.camera).toMatchObject({ pitch: CAMERA.pitch, firstLook: false });
  });

  it("goes back to the usual view when Milo flies home from the moon", () => {
    placeAtSpawn(getWorld("moon"));
    placeAtSpawn(getWorld("forest"));
    expect(runtime.camera.pitch).toBe(CAMERA.pitch);
  });

  it("is as far off as somebody has zoomed, from one island to the next, and at the party", () => {
    runtime.camera.distance = 7;
    for (const world of [...ALL_WORLDS, PARTY_WORLD]) {
      placeAtSpawn(world);
      expect(runtime.camera.distance, world.name).toBe(7);
      expect(runtime.camera.range, world.name).toEqual({ start: CAMERA.distance, least: CAMERA.minDistance, most: CAMERA.maxDistance });
    }
  });

  it("goes much further off in Friendship Field, for everybody is to be in the picture, and is as usual again afterwards", () => {
    runtime.camera.distance = 7;
    placeAtSpawn(FIELD_WORLD);
    const { start, least, most } = runtime.camera.range;
    expect(runtime.camera.distance).toBe(start);
    expect(start).toBeGreaterThan(CAMERA.maxDistance);
    expect(least).toBeLessThan(start);
    expect(most).toBeGreaterThan(start * 1.3);
    // As far as that the camera is still well below the trees at the rim.
    expect(most).toBeLessThan(32);
    // Whoever flies back to the field has it as they had left it only while they stay there.
    runtime.camera.distance = most;
    placeAtSpawn(getWorld("forest"));
    expect(runtime.camera.distance).toBe(CAMERA.distance);
    placeAtSpawn(FIELD_WORLD);
    expect(runtime.camera.distance).toBe(start);
  });
});
