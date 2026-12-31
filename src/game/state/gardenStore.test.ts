import { beforeEach, describe, expect, it } from "vitest";
import { DROP_OFF, activityShimmer } from "@/game/logic/activities";
import type { FlightHands } from "@/game/logic/dragonflyFlight";
import { sliceToward } from "@/game/logic/petalCake";
import { GARDEN_AIR } from "@/game/logic/gardenAir";
import { createProgress } from "@/game/logic/progression";
import { PATCH } from "@/game/world/garden/sites";
import { GARDEN_GAMES } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { pondHands } from "@/test/gardenGames";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, onWings, shimmerNow, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";

const GARDEN = getWorld("garden");
const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const STEP = 1 / 30;
const STILL: FlightHands = { go: 0, turn: 0, lift: 0 };
const [HOME] = GARDEN_AIR.landings;
const support = (x: number, z: number) => GARDEN_AIR.support(x, z);
const FAR = { x: GARDEN.spawn.x, y: GARDEN.groundHeight(GARDEN.spawn.x, GARDEN.spawn.z), z: GARDEN.spawn.z };
const BESIDE = { x: HOME.x + 1.2, y: support(HOME.x + 1.2, HOME.z), z: HOME.z };
const IDLE = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** Lets time go by between the games, with Milo on Shimmer's back or, on foot, where he is told. */
function flyOn(seconds: number, hands: FlightHands = STILL, onFoot = FAR): void {
  for (let t = 0; t < seconds; t += STEP) {
    runtime.time += STEP;
    const she = game().shimmer;
    game().tickShimmer(runtime.time, hands, she && onWings(game()) ? she : onFoot);
  }
}
function hopOn(): void {
  flyOn(STEP, STILL, BESIDE);
  game().interact();
  expect(onWings(game())).toBe(true);
}
/** Lets a game of the garden go by, Pond Laps flown well. */
function playOn(seconds: number, until: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !until(); t += STEP) {
    runtime.time += STEP;
    const session = game().activity!;
    game().tickActivity(runtime.time, { ...IDLE, flight: pondHands(session.game) });
    if (session.game.id === "slicing") game().pressActivity(sliceToward(session.game.state));
  }
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "garden" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  runtime.time = 0;
  runtime.teleport = null;
  game().play();
});

describe("Shimmer in Dewdrop Garden", () => {
  it("waits on her leaf in the garden and is nowhere else", () => {
    useProgressStore.setState({ world: "forest" });
    flyOn(0.2);
    expect(game().shimmer).toBeNull();
    useProgressStore.setState({ world: "garden" });
    // She is there behind the menu too.
    game().quitToMenu();
    flyOn(STEP);
    expect(game().shimmer).toMatchObject({ mode: "parked", x: HOME.x, z: HOME.z });
  });

  it("does not wake whoever is watching while she only waits", () => {
    flyOn(0.2);
    const before = game();
    flyOn(1);
    expect(game()).toBe(before);
  });

  it("is hopped on when Milo is beside her, flown about, and hopped off where he can stand", () => {
    const [ins, outs] = [record("wings-in"), record("wings-out")];
    flyOn(0.2);
    expect(actionNow(game())).toBeNull();
    game().hopShimmer();
    expect(onWings(game())).toBe(false);
    flyOn(STEP, STILL, BESIDE);
    expect(actionNow(game())).toBe("wings-in");
    game().interact();
    expect(ins).toHaveLength(1);
    expect(actionNow(game())).toBe("wings-out");
    flyOn(4, { go: 0.6, turn: 0.2, lift: 1 });
    const up = game().shimmer!;
    expect(up.y).toBeGreaterThan(HOME.y + 3);
    game().interact();
    expect(outs).toHaveLength(0);
    flyOn(20);
    expect(outs).toHaveLength(1);
    expect(onWings(game())).toBe(false);
    const spot = runtime.teleport!;
    expect(spot.y).toBeCloseTo(support(spot.x, spot.z), 1);
  });

  it("only hovers while a friend is talking or a card is up, and cannot be hopped off then", () => {
    hopOn();
    flyOn(3, { go: 1, turn: 0, lift: 0 });
    game().openPanel("worlds");
    flyOn(2, { go: 1, turn: 0, lift: 1 });
    const at = game().shimmer!;
    flyOn(1, { go: 1, turn: 0, lift: 1 });
    expect(Math.hypot(game().shimmer!.x - at.x, game().shimmer!.z - at.z)).toBeLessThan(0.1);
    game().hopShimmer();
    expect(game().shimmer!.mode).toBe("flying");
  });

  it("leaves the music box to be played on foot, and lets friends be talked to from her back", () => {
    hopOn();
    game().setNearMusic(true);
    expect(actionNow(game())).toBe("wings-out");
    game().setNearbyNpc(GARDEN.npcs[0].id);
    expect(actionNow(game())).toBe("talk");
    // Once that friend has said everything, the button is there to land her again.
    for (let i = 0; i < 12 && (i === 0 || game().dialog); i++) game().interact();
    expect(actionNow(game())).toBe("wings-out");
  });

  it("flies to a leaf to wait when Milo goes off to a game on the ground", () => {
    hopOn();
    flyOn(3, { go: 1, turn: 0, lift: 0.4 });
    game().startMinigame("planting");
    const waiting = game().shimmer!;
    expect(waiting.mode).toBe("parked");
    expect(GARDEN_AIR.landings.some((leaf) => leaf.x === waiting.x && leaf.z === waiting.z)).toBe(true);
    // The game has the floor now: nothing moves her.
    flyOn(1, { go: 1, turn: 0, lift: 1 });
    expect(game().shimmer).toBe(waiting);
  });

  it("is out of sight while a game is played standing up, so she hides none of it, and just where she was left when it is over", () => {
    hopOn();
    // Left standing among Anton's rows, where seeds are to be counted.
    const { west, east, north, south } = PATCH.ground;
    const [x, z] = [(west + east) / 2, (north + south) / 2];
    useGameStore.setState({ shimmer: { ...game().shimmer!, mode: "parked", x, y: support(x, z), z } });
    const left = game().shimmer!;
    expect(shimmerNow(game())).toBe(left);
    for (const id of GARDEN_GAMES) {
      if (id === "skimming") continue;
      game().startMinigame(id);
      expect(shimmerNow(game()), id).toBeNull();
      game().leaveActivity();
      expect(shimmerNow(game()), id).toBe(left);
    }
    // Pond Laps is flown on her, so there she is.
    game().startMinigame("skimming");
    expect(shimmerNow(game())).toBe(activityShimmer(game().activity!.game));
  });

  it("stays in the garden when the balloon goes, and is on her leaf again when Milo comes back", () => {
    useSettingsStore.setState({ ...DEFAULT_SETTINGS, openWorlds: true });
    hopOn();
    flyOn(3, { go: 1, turn: 0, lift: 0.4 });
    expect(game().takeOff("forest")).toBe(true);
    expect(game().shimmer!.mode).toBe("parked");
    expect(game().travel("forest")).toBe(true);
    expect(game().shimmer).toBeNull();
    game().land();
    expect(game().travel("garden")).toBe(true);
    game().land();
    flyOn(STEP);
    expect(game().shimmer).toMatchObject({ mode: "parked", x: HOME.x, z: HOME.z });
    game().resetProgress();
    expect(game().shimmer).toBeNull();
  });
});

describe("the garden's games in the store", () => {
  it("can each be started, left at once and started again, with nothing lost", () => {
    for (const id of GARDEN_GAMES) {
      game().startMinigame(id);
      expect(game().activity!.id).toBe(id);
      playOn(1);
      runtime.teleport = null;
      game().leaveActivity();
      expect(game().activity, id).toBeNull();
      const drop = DROP_OFF[id];
      if (drop) expect(runtime.teleport, id).toMatchObject({ x: drop.x, z: drop.z });
      else expect(runtime.teleport).toBeNull();
    }
    expect(progress()).toEqual(createProgress());
  });

  it("saves each round of Petal Cake as it is finished, and sets Milo down before Barnaby after the third", () => {
    game().startMinigame("slicing");
    for (let round = 1; round <= 3; round++) {
      playOn(120, () => game().activity!.status !== "playing");
      expect(game().activity!.status).toBe(round === 3 ? "finished" : "round-complete");
      expect(progress().garden.puzzles.slicing).toBe(round);
      game().nextActivity();
    }
    expect(game().activity).toBeNull();
    expect(runtime.teleport).toMatchObject({ x: DROP_OFF.slicing!.x });
  });

  it("leaves Milo on Shimmer's back over the pond after Pond Laps, to fly on", () => {
    game().startMinigame("skimming");
    playOn(200, () => game().activity!.status !== "playing");
    expect(progress().garden.puzzles.skimming).toBe(1);
    const over = shimmerNow(game())!;
    expect(onWings(game())).toBe(true);
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(onWings(game())).toBe(true);
    expect(game().shimmer).toMatchObject({ x: over.x, y: over.y, z: over.z, mode: "flying" });
    while (game().celebrations.length > 0) game().dismissCelebration();
    flyOn(2, { go: 1, turn: 0, lift: 0 });
    expect(Math.hypot(game().shimmer!.x - over.x, game().shimmer!.z - over.z)).toBeGreaterThan(5);
  });

  it("keeps him on her back when he leaves Pond Laps for the menu in the middle", () => {
    game().startMinigame("skimming");
    playOn(6);
    const over = shimmerNow(game())!;
    game().quitToMenu();
    expect(game().activity).toBeNull();
    expect(game().shimmer).toMatchObject({ x: over.x, z: over.z, mode: "flying" });
  });
});
