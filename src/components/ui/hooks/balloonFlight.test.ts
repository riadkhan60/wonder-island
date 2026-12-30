import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProgress } from "@/game/logic/progression";
import { isVeiled, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { DEFAULT_SETTINGS } from "@/game/state/save";
import { useSettingsStore } from "@/game/state/settingsStore";
import { getWorld } from "@/game/world/worlds";
import { flyTo, watchRide } from "./balloonFlight";

const FOREST = getWorld("forest");
const game = () => useGameStore.getState();
const world = () => useProgressStore.getState().world;

/** Milo stands beside the balloon, or somewhere else, and has chosen where to go. */
function takesOff(beside = true): void {
  const { balloon } = FOREST;
  Object.assign(runtime.player, { x: balloon.x + 2, y: balloon.y, z: balloon.z, yaw: 1 });
  game().setNearBalloon(beside);
  expect(game().takeOff("snow")).toBe(true);
}

beforeEach(() => {
  vi.useFakeTimers();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, openWorlds: true });
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  game().setWorldReady(true);
  game().play();
});
afterEach(() => vi.useRealTimers());

describe("the flight behind the veil", () => {
  it("changes the island once the veil has closed, and not before", () => {
    takesOff(false);
    flyTo("snow", false);
    vi.advanceTimersByTime(500);
    expect(world()).toBe("forest");
    vi.advanceTimersByTime(100);
    expect(world()).toBe("snow");
  });

  it("is over when the new island has been ready for a moment, and never in a wink", () => {
    for (const [readyAfter, over] of [[0, 1900], [3000, 4100]] as const) {
      useProgressStore.setState({ world: "forest" });
      game().setWorldReady(true);
      takesOff(false);
      flyTo("snow", true);
      vi.advanceTimersByTime(600 + readyAfter);
      game().setWorldReady(true);
      vi.advanceTimersByTime(over - 600 - readyAfter - 300);
      expect(game().flight, `ready after ${readyAfter}`).toBe("snow");
      vi.advanceTimersByTime(300);
      expect(game().flight, `ready after ${readyAfter}`).toBeNull();
    }
  });

  it("begins to count afresh if the island is not ready after all", () => {
    takesOff(false);
    flyTo("snow", true);
    vi.advanceTimersByTime(1600);
    game().setWorldReady(true);
    vi.advanceTimersByTime(200);
    game().setWorldReady(false);
    vi.advanceTimersByTime(2000);
    game().setWorldReady(true);
    vi.advanceTimersByTime(300);
    expect(game().flight).toBe("snow");
    vi.advanceTimersByTime(300);
    expect(game().flight).toBeNull();
  });

  it("has the balloon wait over the new island and come down with him as the veil lifts", () => {
    takesOff();
    game().endRide();
    flyTo("snow", false);
    vi.advanceTimersByTime(700);
    expect(game().aloft).toMatchObject({ way: "down", seen: false });
    game().setWorldReady(true);
    vi.advanceTimersByTime(2000);
    expect(game().aloft).toMatchObject({ way: "down", seen: true });
    expect(isVeiled(game())).toBe(false);
    // He is not on his feet yet.
    expect(game().flight).toBe("snow");
  });

  it("has him stand there already for a child who asked for less motion", () => {
    takesOff(false);
    flyTo("snow", true);
    vi.advanceTimersByTime(700);
    game().setWorldReady(true);
    vi.advanceTimersByTime(2000);
    expect([game().flight, game().aloft]).toEqual([null, null]);
  });

  it("sets him down where he was if the way there has closed", () => {
    takesOff(false);
    flyTo("snow", false);
    useSettingsStore.setState({ openWorlds: false });
    vi.advanceTimersByTime(700);
    expect([game().flight, world()]).toEqual([null, "forest"]);
  });

  it("can be called off at any time", () => {
    takesOff(false);
    const off = flyTo("snow", false);
    off();
    vi.advanceTimersByTime(3000);
    expect(world()).toBe("forest");
    const offLater = flyTo("snow", true);
    vi.advanceTimersByTime(700);
    game().setWorldReady(true);
    offLater();
    vi.advanceTimersByTime(3000);
    expect(game().flight).toBe("snow");
  });
});

describe("the ride that is to be seen", () => {
  it("goes by faster from a press or a key on, but not from the very press that chose where to go", () => {
    for (const press of ["pointerdown", "keydown"]) {
      takesOff();
      const page = new EventTarget();
      const off = watchRide(page, false);
      page.dispatchEvent(new Event(press));
      expect(game().aloft?.hurried, press).toBe(false);
      vi.advanceTimersByTime(400);
      page.dispatchEvent(new Event(press));
      expect(game().aloft?.hurried, press).toBe(true);
      off();
      game().land();
      // Then nobody listens any more.
      takesOff();
      page.dispatchEvent(new Event(press));
      expect(game().aloft?.hurried, press).toBe(false);
      game().land();
    }
  });

  it("is over after a while even if not one picture of it is drawn", () => {
    takesOff();
    watchRide(new EventTarget(), false);
    vi.advanceTimersByTime(4000);
    expect(game().aloft?.seen).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(isVeiled(game())).toBe(true);
  });

  it("is over at once for a child who asked for less motion", () => {
    takesOff();
    watchRide(new EventTarget(), true);
    expect(isVeiled(game())).toBe(true);
  });

  it("leaves the next ride alone once it is over", () => {
    takesOff();
    watchRide(new EventTarget(), false)();
    vi.advanceTimersByTime(10000);
    expect(game().aloft?.seen).toBe(true);
  });
});
