import { beforeEach, describe, expect, it } from "vitest";
import { DROP_OFF, activityKart, type ActivityGame } from "@/game/logic/activities";
import { RACER_HOME } from "@/game/logic/cityDriving";
import type { CityGame } from "@/game/logic/cityGames";
import type { Hover, HoverInput } from "@/game/logic/hover";
import { TUBE_TIME } from "@/game/logic/letterTube";
import { createProgress, isPuzzleComplete, puzzleRounds } from "@/game/logic/progression";
import { TUBE_STOPS } from "@/game/world/city/tube";
import { CITY_GAMES, type NpcId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { STANDING, byKeys } from "@/test/cityGames";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, atTheWheel, isInputBlocked, kartNow, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";

const CITY = getWorld("city");
const STEP = 1 / 60;
const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const IDLE: HoverInput = { steer: 0, throttle: 0, brake: 0 };
const GO: HoverInput = { steer: 0, throttle: 1, brake: 0 };
const FAR = { x: RACER_HOME.x - 20, z: RACER_HOME.z };
const BESIDE = { x: RACER_HOME.x, z: RACER_HOME.z + 1.6 };

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}
/** Lets time go by between the games, with Milo in the racer or, on foot, where he is told. */
function driveOn(seconds: number, input: HoverInput = GO, onFoot = FAR): void {
  for (let frame = 0; frame < Math.round(seconds / STEP); frame++) {
    runtime.time += STEP;
    const { drive } = game();
    game().tickDrive(runtime.time, input, drive && drive.mode !== "parked" ? drive.kart : onFoot);
  }
}
function hopIn(): void {
  driveOn(STEP, IDLE, BESIDE);
  game().interact();
  expect(game().drive!.mode).toBe("driving");
}
/** Says yes to whatever a friend asks. */
function accept(npc: NpcId): void {
  game().setNearbyNpc(npc);
  game().interact();
  for (let i = 0; i < 12 && game().dialog; i++) game().advanceDialog();
}
/** Plays the game that is on by the keys, until it is over or `until` says so. */
function playOn(seconds: number, until: () => boolean = () => false): void {
  let next = runtime.time;
  let held: Partial<HoverInput> = {};
  for (let t = 0; t < seconds && !until() && game().activity; t += 1 / 30) {
    runtime.time += 1 / 30;
    const on = game().activity!.game as CityGame;
    if (on.id === "hovering" || runtime.time >= next) {
      next = runtime.time + 0.4;
      const does = byKeys(on);
      held = does.held ?? {};
      if (does.press) game().pressActivity(does.press);
    }
    game().tickActivity(runtime.time, { ...IDLE, ...held, milo: { x: 0, z: 0 } });
  }
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "city" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  runtime.time = 0;
  runtime.teleport = null;
  game().play();
});

describe("the letter tube over Cogwheel City", () => {
  it("is for whoever is on foot: from the racer's seat the button lets him out, and offers no ride", () => {
    hopIn();
    game().setNearCable("bottom");
    expect(actionNow(game())).toBe("kart-out");
    game().interact();
    expect(game().ride).toBeNull();
  });

  const stepOut = (stop: "bottom" | "top") => ({ x: TUBE_STOPS[stop].x, z: TUBE_STOPS[stop].z, yaw: TUBE_STOPS[stop].yaw });
  function rideOn(seconds: number): void {
    const end = runtime.time + seconds;
    while (runtime.time < end && game().ride) {
      runtime.time += 1 / 30;
      game().tickRide(runtime.time);
    }
  }

  it("puffs Milo from the Letter House up to the tower's balcony and down again, as often as he likes", () => {
    const arrived = record("cable-arrived");
    for (const [from, to] of [["bottom", "top"], ["top", "bottom"], ["bottom", "top"]] as const) {
      game().setNearCable(from);
      expect(actionNow(game())).toBe("cable");
      game().interact();
      expect(game().ride).toMatchObject({ from, to });
      expect(isInputBlocked(game())).toBe(true);
      expect(actionNow(game())).toBeNull();
      rideOn(TUBE_TIME - 0.2);
      expect(game().ride).not.toBeNull();
      rideOn(0.4);
      expect(game().ride).toBeNull();
      expect(runtime.teleport).toMatchObject(stepOut(to));
      expect(isInputBlocked(game())).toBe(false);
    }
    expect(arrived).toEqual([{ at: "top" }, { at: "bottom" }, { at: "top" }]);
  });

  it("sets him down where he was going when the child goes back to the menu, and waits while the game is paused", () => {
    game().setNearCable("bottom");
    game().interact();
    rideOn(3);
    game().pause();
    game().tickRide(runtime.time + 60);
    expect(game().ride).not.toBeNull();
    game().resume();
    game().quitToMenu();
    expect(game().ride).toBeNull();
    expect(runtime.teleport).toMatchObject(stepOut("top"));
  });
});

describe("Milo's hover racer", () => {
  it("waits in its bay, is hopped into beside it, driven about and hopped out of", () => {
    driveOn(STEP, IDLE);
    expect(kartNow(game())).toMatchObject({ x: RACER_HOME.x, z: RACER_HOME.z });
    expect(actionNow(game())).toBeNull();
    driveOn(STEP, IDLE, BESIDE);
    expect(actionNow(game())).toBe("kart-in");
    hopIn();
    expect(atTheWheel(game())).toBe(true);
    driveOn(2);
    const at = kartNow(game())!;
    expect(Math.hypot(at.x - RACER_HOME.x, at.z - RACER_HOME.z)).toBeGreaterThan(5);
    expect(actionNow(game())).toBe("kart-out");
    game().interact();
    driveOn(4, IDLE);
    expect(game().drive!.mode).toBe("parked");
    // On his feet beside it, not in it.
    const spot = runtime.teleport!;
    expect(Math.hypot(spot.x - game().drive!.kart.x, spot.z - game().drive!.kart.z)).toBeGreaterThan(0.8);
  });

  it("hops when Hop is pressed, once for each press, and tells everyone", () => {
    const seen = record("hover-event");
    const hops = () => seen.filter((event) => event.type === "hop").length;
    hopIn();
    driveOn(1);
    driveOn(3, { ...GO, hop: true });
    expect(hops()).toBe(1);
    driveOn(0.1);
    driveOn(0.1, { ...GO, hop: true });
    expect(hops()).toBe(2);
  });
});

describe("the games of Cogwheel City in the store", () => {
  const host = (id: string) => CITY.npcs.find((npc) => npc.id === ({ hovering: "jett", coding: "ada", gearing: "gordon", wiring: "greta", beaming: "iris", sifting: "pascal" } as Record<string, NpcId>)[id])!.id;

  it("are each begun by their friend, played by the keys, and kept the moment they are won", () => {
    for (const id of CITY_GAMES) {
      accept(host(id));
      expect(game().activity?.id, id).toBe(id);
      const at = () => puzzleRounds(progress(), id);
      playOn(420, () => at() === 1);
      expect(at(), id).toBe(1);
      // Won, but the friend is still cheering.
      expect(game().activity, id).not.toBeNull();
      game().leaveActivity();
      expect(game().activity, id).toBeNull();
      expect(at(), id).toBe(1);
      while (game().celebrations.length > 0) game().dismissCelebration();
    }
  }, 60_000);

  it("leave him in the racer after the Hover Cup, wherever it is, to drive on", () => {
    accept("jett");
    playOn(12);
    const before = activityKart(game().activity!.game as ActivityGame) as Hover;
    expect(atTheWheel(game())).toBe(true);
    game().leaveActivity();
    expect(runtime.teleport).toBeNull();
    expect(atTheWheel(game())).toBe(true);
    expect(kartNow(game())).toMatchObject({ x: before.x, z: before.z });
    driveOn(2, { ...GO, steer: 0.4 });
    expect(Math.hypot(kartNow(game())!.x - before.x, kartNow(game())!.z - before.z)).toBeGreaterThan(3);
  });

  it("put the racer out of sight while a game is played standing, and give it back just where it was", () => {
    hopIn();
    driveOn(2);
    game().interact();
    driveOn(4, IDLE);
    const { x, z } = kartNow(game())!;
    for (const id of STANDING) {
      accept(host(id));
      expect(kartNow(game()), id).toBeNull();
      expect(atTheWheel(game()), id).toBe(false);
      game().leaveActivity();
      expect(runtime.teleport, id).toMatchObject(DROP_OFF[id]!);
      expect(kartNow(game()), id).toMatchObject({ x, z });
    }
  });

  it("are finished by a child who wins all three rounds", () => {
    for (const id of CITY_GAMES) {
      accept(host(id));
      for (const round of [1, 2, 3]) {
        playOn(420, () => game().activity!.status !== "playing");
        expect(game().activity, `${id} ${round}`).toMatchObject({ id, round, status: round === 3 ? "finished" : "round-complete" });
        while (game().celebrations.length > 0) game().dismissCelebration();
        if (round < 3) game().nextActivity();
      }
      expect(isPuzzleComplete(progress(), id), id).toBe(true);
      game().leaveActivity();
    }
  }, 120_000);
});
