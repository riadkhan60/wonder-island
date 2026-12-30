import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { FALLS } from "@/game/world/jungle/layout";
import { getWorld } from "@/game/world/worlds";
import { audio } from "./audio";
import { connectPlaces, LOOK_MS, placeNow } from "./placesNow";

const UNDER = { x: FALLS.x, z: FALLS.landZ, y: 0 };
const AWAY = { x: 30, y: getWorld("jungle").groundHeight(30, 20), z: 20 };
const card = { id: 1, kind: "badge", title: "First Star", subtitle: "You found your very first star!" } as never;
const fresh = () => useGameStore.getInitialState();
let disconnect = () => {};
let setPlace = vi.spyOn(audio, "setPlace");

beforeEach(() => {
  vi.useFakeTimers();
  setPlace = vi.spyOn(audio, "setPlace").mockImplementation(() => {});
  useProgressStore.setState({ world: "jungle" });
  useGameStore.setState({ ...fresh(), phase: "playing", worldReady: true });
  Object.assign(runtime.player, UNDER);
  disconnect = connectPlaces();
});
afterEach(() => {
  disconnect();
  useGameStore.setState(fresh());
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the places round Milo", () => {
  it("are heard as he comes by, told only when what is to be heard changes, and gone as he goes", () => {
    vi.advanceTimersByTime(LOOK_MS);
    expect(setPlace.mock.lastCall![0]).toMatchObject({ id: "place-water", volume: 1 });
    vi.advanceTimersByTime(20 * LOOK_MS);
    expect(setPlace).toHaveBeenCalledTimes(1);
    Object.assign(runtime.player, { z: FALLS.landZ + 14 });
    vi.advanceTimersByTime(LOOK_MS);
    expect(setPlace.mock.lastCall![0]!.volume).toBeLessThan(1);
    Object.assign(runtime.player, AWAY);
    vi.advanceTimersByTime(LOOK_MS);
    expect(setPlace.mock.lastCall).toEqual([null]);
  });

  it("are still at once under a card, a panel, the storybook and while the game is paused, and are back after it", () => {
    for (const hush of [{ phase: "paused" }, { panel: "storybook" }, { panel: "worlds" }, { celebrations: [card] }, { flight: "snow" }] as const) {
      vi.advanceTimersByTime(LOOK_MS);
      expect(setPlace.mock.lastCall![0], JSON.stringify(hush)).not.toBeNull();
      useGameStore.setState(hush as never);
      expect(setPlace.mock.lastCall, JSON.stringify(hush)).toEqual([null]);
      useGameStore.setState({ ...fresh(), phase: "playing", worldReady: true });
    }
  });

  it("are not heard on the title screen, nor in the last chapter", () => {
    const state = useGameStore.getState();
    expect(placeNow(state, "jungle", UNDER)).not.toBeNull();
    expect(placeNow({ ...state, phase: "menu" }, "jungle", UNDER)).toBeNull();
    expect(placeNow({ ...state, chapter: { stage: "sea" } as never }, "jungle", UNDER)).toBeNull();
  });

  it("get softer as he flies up over them, and are gone high up", () => {
    const state = useGameStore.getState();
    const volumes = [0, 3, 8, 12, 30].map((y) => placeNow(state, "jungle", { ...UNDER, y })?.volume ?? 0);
    expect(volumes[0]).toBe(1);
    expect(volumes[1]).toBe(1);
    expect(volumes[2]).toBeLessThan(1);
    expect(volumes[3]).toBeLessThan(volumes[2]);
    expect(volumes[4]).toBe(0);
  });

  it("fade away when the sound is taken off the game", () => {
    vi.advanceTimersByTime(LOOK_MS);
    disconnect();
    expect(setPlace.mock.lastCall).toEqual([null]);
    setPlace.mockClear();
    vi.advanceTimersByTime(10 * LOOK_MS);
    expect(setPlace).not.toHaveBeenCalled();
  });
});
