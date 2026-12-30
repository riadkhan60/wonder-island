import { beforeEach, describe, expect, it } from "vitest";
import { BASKET, RIDE, newRun, type RideRun } from "@/game/logic/balloonRide";
import { createProgress } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";
import { tickBalloon } from "./balloonLift";
import { gameEvents, type GameEventMap } from "./events";
import { isVeiled, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { placeAtSpawn, runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";

const FOREST = getWorld("forest");
const SNOW = getWorld("snow");
const FRAME = 1 / 60;
const game = () => useGameStore.getState();
let run: RideRun;
let heard: GameEventMap["balloon-ride"]["moment"][];

/** Lets the frames of so many seconds go by. The last one tells where the balloon is. */
function watch(seconds: number, island = FOREST): ReturnType<typeof tickBalloon> {
  let balloon: ReturnType<typeof tickBalloon> = null;
  for (let left = seconds; left > 1e-9; left -= FRAME) balloon = tickBalloon(run, island, FRAME);
  return balloon;
}

/** He stands beside the balloon and has chosen where to go. */
function hopsIn(): void {
  const { balloon } = FOREST;
  Object.assign(runtime.player, { x: balloon.x + 2, y: balloon.y, z: balloon.z, yaw: 1 });
  game().setNearBalloon(true);
  game().takeOff("snow");
}

/** The new island is there, and the veil may go. */
function arrives(): void {
  game().endRide();
  game().travel("snow");
  placeAtSpawn(SNOW);
  run = newRun();
  game().bringDown();
}

beforeEach(() => {
  gameEvents.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, openWorlds: true });
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  placeAtSpawn(FOREST);
  game().setWorldReady(true);
  game().play();
  run = newRun();
  heard = [];
  gameEvents.on("balloon-ride", ({ moment }) => heard.push(moment));
});

describe("the balloon and Milo, from frame to frame", () => {
  it("has nothing to do with him while it stands in its place", () => {
    expect(watch(1)).toBeNull();
    expect(runtime.lifted).toBeNull();
    expect(heard).toEqual([]);
  });

  it("takes him along in its basket, and the little ones wait where he hopped in", () => {
    hopsIn();
    const { x, y, z } = runtime.player;
    watch(FRAME);
    expect(runtime.lifted?.carry.x).toBeCloseTo(x, 1);
    expect(runtime.lifted?.carry.hops).toBeGreaterThan(0);
    expect(runtime.lifted?.waits).toEqual({ x, y, z });
    const balloon = watch(RIDE.up - 2 * FRAME)!;
    expect(balloon.y).toBeGreaterThan(FOREST.balloon.y + 1);
    expect(runtime.lifted?.carry).toMatchObject({ x: balloon.x, y: balloon.y + BASKET.stands, z: balloon.z, pose: "stand" });
    expect(runtime.lifted?.carry.hops).toBeUndefined();
    expect(runtime.lifted?.carry.cheer).toBeGreaterThan(0.5);
    // The camera stays down there and looks up after him.
    expect(runtime.lifted?.eye).toMatchObject({ x: FOREST.balloon.x, y: FOREST.balloon.y, z: FOREST.balloon.z });
    expect(runtime.lifted?.eye.higher).toBeGreaterThan(0.9);
    expect(runtime.lifted?.waits).toEqual({ x, y, z });
    expect(isVeiled(game())).toBe(false);
  });

  it("then lets the veil close, and rises on behind it until the island is changed", () => {
    hopsIn();
    const seen = watch(RIDE.up + FRAME)!;
    expect(isVeiled(game())).toBe(true);
    expect(watch(0.4)!.y).toBeGreaterThan(seen.y);
    expect(runtime.lifted).not.toBeNull();
    expect(heard).toEqual(["hops", "lands", "lifts"]);
  });

  it("has him turn round in the basket, to look at the child wherever the camera is", () => {
    for (const yaw of [0.4, 2.9]) {
      runtime.camera.yaw = yaw;
      hopsIn();
      watch(RIDE.up - FRAME);
      const { carry } = runtime.lifted!;
      // He looks the other way than the camera does.
      expect(Math.cos(carry.yaw - yaw)).toBeLessThan(-0.99);
      game().quitToMenu();
      game().land();
      game().play();
    }
  });

  it("has him squash a little as he comes down on something, as after any hop", () => {
    hopsIn();
    watch(FRAME);
    expect(runtime.player.sinceJump).toBe(0);
    runtime.player.sinceLand = 9;
    watch(RIDE.hop);
    expect(runtime.player.sinceLand).toBe(0);
    expect(runtime.player.landImpact).toBeGreaterThan(5);
  });

  it("hangs over the new island until there is something to see, brings him down, and flies to its place without him", () => {
    hopsIn();
    watch(RIDE.up);
    arrives();
    heard = [];
    const waits = watch(5, SNOW)!;
    expect(waits.y).toBeGreaterThan(SNOW.balloon.y + 5);
    expect(runtime.lifted?.carry.y).toBeCloseTo(waits.y + BASKET.stands, 9);
    expect(runtime.lifted?.waits).toMatchObject({ x: SNOW.spawn.x, z: SNOW.spawn.z });
    game().setWorldReady(true);
    game().arrive();
    const down = watch(RIDE.down - FRAME, SNOW)!;
    expect(down.y).toBeLessThan(SNOW.balloon.y + 5);
    expect(game().flight).toBe("snow");
    watch(2 * FRAME, SNOW);
    // He is on his feet, and may run off at once.
    expect([game().flight, game().aloft, runtime.lifted]).toEqual([null, null, null]);
    expect(runtime.teleport).toMatchObject({ x: SNOW.spawn.x, z: SNOW.spawn.z, yaw: SNOW.spawn.yaw });
    expect(heard).toEqual(["hops", "lands"]);
    expect(watch(1, SNOW)).not.toBeNull();
    expect(runtime.lifted).toBeNull();
    expect(watch(RIDE.home - RIDE.down, SNOW)).toBeNull();
  });

  it("is there again at once if he goes to the menu on the way up", () => {
    hopsIn();
    watch(1.2);
    game().quitToMenu();
    expect(watch(FRAME)).toBeNull();
    expect(runtime.lifted).toBeNull();
  });
});
