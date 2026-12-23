import { beforeEach, describe, expect, it } from "vitest";
import { createProgress } from "@/game/logic/progression";
import { DOMINO_HOME } from "@/game/logic/castleSite";
import type { Reins } from "@/game/logic/freeRide";
import { FRIEND_SITES } from "@/game/world/castle/sites";
import { MUSIC_BOX } from "@/game/world/castle/layout";
import { getWorld } from "@/game/world/worlds";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, atTheWheel, kartNow, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";

const CASTLE = getWorld("castle");
const game = () => useGameStore.getState();
const STEP = 1 / 30;
const STILL: Reins = { steer: 0, throttle: 0, brake: 0, jump: false };
const FAR = { x: CASTLE.spawn.x, z: CASTLE.spawn.z };
const BESIDE = { x: DOMINO_HOME.x + 1.5, z: DOMINO_HOME.z };

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** Lets time go by between the games, with Milo on Domino's back or, on foot, where he is told. */
function rideOn(seconds: number, reins: Reins = STILL, onFoot: { x: number; z: number } = FAR): void {
  for (let t = 0; t < seconds; t += STEP) {
    runtime.time += STEP;
    const she = game().drive;
    game().tickDrive(runtime.time, reins, she && atTheWheel(game()) ? she.kart : onFoot);
  }
}
function getUp(): void {
  rideOn(STEP, STILL, BESIDE);
  game().interact();
  expect(atTheWheel(game())).toBe(true);
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "castle" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  runtime.time = 0;
  runtime.teleport = null;
  game().play();
});

describe("Domino in Storybook Castle", () => {
  it("waits by the stables, and the button offers her back only to a Milo who stands by her", () => {
    rideOn(0.2);
    expect(kartNow(game())).toMatchObject({ x: DOMINO_HOME.x, z: DOMINO_HOME.z, yaw: DOMINO_HOME.yaw });
    expect(actionNow(game())).toBeNull();
    rideOn(STEP, STILL, BESIDE);
    expect(actionNow(game())).toBe("kart-in");
  });

  it("carries him off at a word, up through her gaits, and tells of each", () => {
    const told = record("pony-event");
    getUp();
    rideOn(4.5, { ...STILL, throttle: 1 });
    expect(told.filter((e) => e.type === "gait").map((e) => e.type === "gait" && e.gait)).toEqual(["walk", "trot", "canter", "gallop"]);
    expect(actionNow(game())).toBe("kart-out");
  });

  it("jumps when the jump key goes down, once", () => {
    const told = record("pony-event");
    getUp();
    rideOn(1, { ...STILL, throttle: 0.3 });
    rideOn(1, { ...STILL, throttle: 0.3, jump: true });
    expect(told.filter((e) => e.type === "hop")).toHaveLength(1);
  });

  it("pulls up and sets him down beside her when he asks to get down, and stays where she is", () => {
    const outs = record("kart-out");
    getUp();
    rideOn(3, { ...STILL, throttle: 1 });
    game().interact();
    rideOn(2);
    expect(outs).toHaveLength(1);
    expect(atTheWheel(game())).toBe(false);
    const { kart } = game().drive!;
    expect(runtime.teleport).not.toBeNull();
    expect(Math.hypot(runtime.teleport!.x - kart.x, runtime.teleport!.z - kart.z)).toBeLessThan(3);
    rideOn(20, { ...STILL, throttle: 1 });
    expect(game().drive!.kart).toEqual(kart);
  });

  it("stands while the settings are open, and goes on when they are shut", () => {
    getUp();
    rideOn(2, { ...STILL, throttle: 0.6 });
    game().openPanel("settings");
    rideOn(1.5, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBe(0);
    expect(atTheWheel(game())).toBe(true);
    game().closePanel();
    rideOn(1, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBeGreaterThan(2);
  });

  it("does not stand between Milo and the music box: from her back the button lets him down there", () => {
    getUp();
    game().setNearMusic(true);
    expect(actionNow(game())).toBe("kart-out");
    expect(Math.hypot(MUSIC_BOX.x - FRIEND_SITES.percy.x, MUSIC_BOX.z - FRIEND_SITES.percy.z)).toBeGreaterThan(4);
  });
});
