import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ACTIVITY_HOSTS, startActivity, type ActivityEvent } from "@/game/logic/activities";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import type { NpcId } from "@/game/world/types";
import { audio, SFX_IDS, type SfxId } from "./audio";
import { connectAudio } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
const played = () => play.mock.calls.map(([id]) => id);

/** What one thing that happens in a garden game sounds like. */
function sounds<G extends ActivityEvent["game"]>(game: G, event: Extract<ActivityEvent, { game: G }>["event"]): string[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game, event } as ActivityEvent);
  return played();
}

beforeEach(() => {
  vi.useFakeTimers();
  play.mockClear();
  setMusic.mockClear();
  speak.mockClear();
  disconnect = connectAudio();
});
afterEach(() => {
  disconnect();
  useGameStore.setState({ activity: null });
  useProgressStore.getState().reset();
  vi.useRealTimers();
});

describe("the garden's sounds", () => {
  it("greet Milo in seven voices, each a friend's own", () => {
    const voices: [NpcId, SfxId][] = [
      ["lacey", "tickle"],
      ["darcy", "whir"],
      ["anton", "tictac"],
      ["ember", "twinkle"],
      ["bert", "brrm"],
      ["barnaby", "bumble"],
      ["griff", "zither"],
    ];
    for (const [speaker, sound] of voices) {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      expect(played(), speaker).toEqual([sound]);
      gameEvents.emit("dialog-closed", {});
    }
  });

  it("squeak for a buglet, the smallest of all the little ones, higher than for any other", () => {
    const rate = (kind: "mouseling" | "buglet") => {
      play.mockClear();
      gameEvents.emit("little-one-found", { id: "x", name: "Dot", kind, count: 1, total: 5 });
      expect(played()).toEqual(["peep"]);
      return play.mock.lastCall?.[1]?.rate ?? 1;
    };
    expect(rate("buglet")).toBeGreaterThan(rate("mouseling"));
  });

  it("have a tune of their own", () => {
    useProgressStore.getState().travel("garden");
    expect(setMusic.mock.lastCall).toEqual(["music-garden"]);
  });

  it("ask for a seedling to be propped, and sound like string wound round a twig", () => {
    gameEvents.emit("job-done", { id: "x", kind: "prop", count: 2, total: 6 } as never);
    expect(played()).toEqual(["twine"]);
  });

  it("whirr as Milo hops on Shimmer and settle as he lands", () => {
    gameEvents.emit("wings-in", {});
    gameEvents.emit("wings-out", {});
    expect(played()).toEqual(["liftwings", "foldwings"]);
    play.mockClear();
    gameEvents.emit("wings-event", { type: "brush" });
    gameEvents.emit("wings-event", { type: "edge" });
    gameEvents.emit("wings-event", { type: "in" });
    expect(played()).toEqual(["rustle", "swish"]);
  });

  it("never use a sound that is not there", () => {
    for (const id of ["tickle", "whir", "seed", "drip", "dab", "slice", "drum", "twine"] as SfxId[]) expect(SFX_IDS).toContain(id);
  });
});

describe("the garden's games", () => {
  it("chime when it is right, and make the same gentle sound as ever when it is something else", () => {
    expect(sounds("planting", { type: "right", rows: 2, each: 5, total: 10, right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("doubling", { type: "right", one: 3, both: 6, done: 1, need: 3 })).toEqual(["glow", "correct"]);
    expect(sounds("mirroring", { type: "match", flown: 1, need: 3 })).toEqual(["flutter", "correct"]);
    expect(sounds("slicing", { type: "right", round: 1, want: 2, right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("drumming", { type: "right", right: 1, need: 3 })).toEqual(["correct"]);
    expect(sounds("planting", { type: "slip", chosen: 9, total: 10 })).toEqual(["tryagain"]);
    expect(sounds("doubling", { type: "other", left: 3, right: 4 })).toEqual(["tryagain"]);
    expect(sounds("slicing", { type: "other", round: 1, bigger: "left", at: 1, want: 2 })).toEqual(["tryagain"]);
    expect(sounds("drumming", { type: "other", why: "beat" })).toEqual(["tryagain"]);
  });

  it("count the rows on a rising note, and drip higher as a leaf fills", () => {
    sounds("planting", { type: "row", row: 1, total: 5 });
    const low = play.mock.lastCall![1]!.rate!;
    expect(sounds("planting", { type: "row", row: 4, total: 20 })).toEqual(["seed"]);
    expect(play.mock.lastCall![1]!.rate!).toBeGreaterThan(low);
    sounds("doubling", { type: "drop", way: "on", left: 6, right: 1 });
    const drip = play.mock.lastCall![1]!.rate!;
    sounds("doubling", { type: "drop", way: "on", left: 6, right: 5 });
    expect(play.mock.lastCall![1]!.rate!).toBeGreaterThan(drip);
  });

  it("drum on every beat, and keep quiet in every rest", () => {
    expect(sounds("drumming", { type: "hear", place: 0, beat: true, band: false })).toEqual(["drum"]);
    expect(sounds("drumming", { type: "hear", place: 1, beat: false, band: false })).toEqual([]);
    expect(sounds("drumming", { type: "hear", place: 2, beat: true, band: true })).toEqual(["drum", "zither"]);
    expect(sounds("drumming", { type: "tap", place: 0, good: true })).toEqual(["drum"]);
    expect(sounds("drumming", { type: "tap", place: 1, good: false })).toEqual(["drum"]);
  });

  it("ring for a ring flown through, and toot nothing at a miss", () => {
    expect(sounds("skimming", { type: "ring", through: 2 })).toEqual(["swish", "correct"]);
    expect(sounds("skimming", { type: "miss", misses: 1 })).not.toContain("correct");
    expect(sounds("skimming", { type: "lap", lap: 1, left: 1 })).toEqual(["ding"]);
    expect(sounds("skimming", { type: "fly", event: { type: "brush" } })).toEqual(["rustle"]);
  });

  it("have a host whose voice is there for every game", () => {
    for (const id of ["skimming", "planting", "doubling", "mirroring", "slicing", "drumming"] as const) {
      expect(ACTIVITY_HOSTS[id]).toBeTruthy();
      expect(startActivity(id, 1, 1, 0).id).toBe(id);
    }
  });
});

describe("the friends' words in the garden's games", () => {
  it("ask for the next one after what is said of the last", () => {
    const game = startActivity("planting", 1, 5, 0);
    useGameStore.setState({ activity: { id: "planting", round: 1, game, status: "playing", leaving: false } as never });
    sounds("planting", { type: "right", rows: 2, each: 5, total: 10, right: 1, need: 3 });
    sounds("planting", { type: "ask", round: 1, rows: 3, each: 5, total: 15, first: false });
    expect(speak).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(12_000);
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.lastCall![0]).toMatch(/3 rows|three rows/i);
  });
});
