/** A word of help goes as soon as it is not needed any more. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { followTips } from "./tips";

const start = useGameStore.getState();
let shown: string | null;
let stop: () => void;

beforeEach(() => {
  gameEvents.clear();
  useGameStore.setState({ ...start, phase: "playing", worldReady: true });
  shown = null;
  stop = followTips((line) => (shown = line));
  gameEvents.emit("tip", { line: "Push the blue ball up!" });
});

afterEach(() => {
  stop();
  useGameStore.setState(start);
});

describe("a tip", () => {
  it("is shown, and stays while nothing else happens", () => {
    expect(shown).toBe("Push the blue ball up!");
    useGameStore.getState().setNearBalloon(true);
    expect(shown).toBe("Push the blue ball up!");
  });

  it("goes when Milo sets out to what has been touched, and stays when he only waves", () => {
    gameEvents.emit("touched", { kind: "milo", id: "wave" });
    expect(shown).not.toBeNull();
    gameEvents.emit("touched", { kind: "star", id: "star-home" });
    expect(shown).toBeNull();
  });

  it("goes when a card comes up", () => {
    useGameStore.getState().openPanel("worlds");
    expect(shown).toBeNull();
  });

  it("is followed no longer once that has been stopped", () => {
    stop();
    useGameStore.getState().openPanel("worlds");
    expect(shown).not.toBeNull();
  });
});
