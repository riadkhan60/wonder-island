import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { gameEvents } from "@/game/state/events";
import { LEAF_DRUM } from "@/game/world/garden/layout";
import { audio } from "./audio";
import { connectAudio } from "./director";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;

beforeEach(() => {
  play = vi.spyOn(audio, "play").mockImplementation(() => undefined);
  disconnect = connectAudio();
  play.mockClear();
});

afterEach(() => {
  disconnect();
  vi.restoreAllMocks();
});

describe("the small answers of an island", () => {
  const heard = () => play.mock.calls.map(([id]) => id);

  it("splashes when Milo comes down in water or mud, the mud lower than the water", () => {
    gameEvents.emit("land", { speed: 2, wet: "water" });
    gameEvents.emit("land", { speed: 2, wet: "mud" });
    gameEvents.emit("land", { speed: 2 });
    expect(heard()).toEqual(["splash", "splash"]);
    expect(play.mock.calls[1][1]!.rate!).toBeLessThan(play.mock.calls[0][1]!.rate!);
  });

  it("booms when he jumps on Griff's leaf drum, and on nothing else", () => {
    gameEvents.emit("bounce", { on: "garden-dewdrop" });
    expect(heard()).toEqual(["bounce"]);
    gameEvents.emit("bounce", { on: LEAF_DRUM.id });
    expect(heard()).toEqual(["bounce", "bounce", "drum"]);
  });

  it("chimes higher at each of the reef's hoops, and glows after all of them", () => {
    for (const index of [0, 1, 2]) gameEvents.emit("hoop", { index, all: index === 2 });
    expect(heard()).toEqual(["chime", "chime", "chime", "glow"]);
    const rates = play.mock.calls.slice(0, 3).map(([, options]) => options!.rate!);
    expect(rates[1]).toBeGreaterThan(rates[0] * 1.05);
    expect(rates[2]).toBeGreaterThan(rates[1] * 1.05);
  });

  it("lets things sound like what they are made of, the crystals each a note higher", () => {
    gameEvents.emit("bump", { kind: "wood", note: 0 });
    for (const note of [0, 1, 2]) gameEvents.emit("bump", { kind: "crystal", note });
    expect(heard()).toEqual(["knock", "chime", "chime", "chime"]);
    const rates = play.mock.calls.slice(1).map(([, options]) => options!.rate!);
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[2]).toBeGreaterThan(rates[1]);
  });

  it("lets a bush rustle, more softly than a step in the leaves", () => {
    gameEvents.emit("rustle", {});
    expect(play).toHaveBeenCalledTimes(1);
    expect(play.mock.calls[0][0]).toBe("rustle");
    expect(play.mock.calls[0][1]?.volume).toBeLessThan(1);
  });
});
