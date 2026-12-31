import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { completePuzzleRound, createProgress } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";
import { gameEvents } from "./events";
import { useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { forgetVisit } from "./visit";

const start = useGameStore.getState();
const game = () => useGameStore.getState();
const olive = getWorld("forest").npc("olive");
let told: { npc: string; line: string }[];

beforeEach(() => {
  gameEvents.clear();
  forgetVisit();
  useProgressStore.setState({ progress: createProgress(), world: "forest" });
  useGameStore.setState({ ...start, phase: "playing", worldReady: true, celebrations: [] });
  Object.assign(runtime.player, { x: olive.x, z: olive.z + 2 });
  told = [];
  gameEvents.on("next-thing", ({ npc, line }) => told.push({ npc, line }));
});

afterEach(() => useGameStore.setState(start));

const finish = () => useProgressStore.setState(({ progress }) => ({ progress: [1, 2, 3].reduce((p, round) => completePuzzleRound(p, "colors", round), progress) }));

describe("after a friend's finished game", () => {
  it("the friend says one next thing, once the mat and the cards are gone, and only once", () => {
    game().startMinigame("colors");
    game().tickCards(1);
    finish();
    game().tickCards(2);
    expect(told).toEqual([]);
    useGameStore.setState({ celebrations: [{ kind: "badge", title: "A", subtitle: "B", badges: [] } as never] });
    game().exitMinigame();
    game().tickCards(3);
    expect(told).toEqual([]);
    game().dismissCelebration();
    game().tickCards(4);
    game().tickCards(5);
    expect(told).toEqual([{ npc: "olive", line: "Ten stars are still hiding." }]);
    game().startMinigame("colors");
    game().exitMinigame();
    game().tickCards(6);
    expect(told).toHaveLength(1);
  });

  it.each(["dialog", "ride", "bubble", "fairRide"] as const)("waits while Milo is busy with something else by then (%s)", (what) => {
    game().startMinigame("colors");
    finish();
    game().exitMinigame();
    useGameStore.setState({ [what]: {} });
    game().tickCards(1);
    expect(told).toEqual([]);
    useGameStore.setState({ [what]: null });
    game().tickCards(2);
    expect(told).toHaveLength(1);
  });

  it("nothing is said of a game that is left before it is finished, nor from far away", () => {
    game().startMinigame("colors");
    game().exitMinigame();
    game().tickCards(1);
    game().startMinigame("colors");
    finish();
    game().exitMinigame();
    runtime.player.x = olive.x + 40;
    game().tickCards(2);
    expect(told).toEqual([]);
  });
});

describe("a game that was left", () => {
  it("is not explained twice in a visit, but is after starting all over", () => {
    const talk = () => {
      useGameStore.setState({ nearbyNpc: "olive", dialog: null });
      game().interact();
      return game().dialog!.script.lines;
    };
    expect(talk().length).toBeGreaterThan(1);
    useGameStore.setState({ dialog: null });
    game().startMinigame("colors");
    game().exitMinigame();
    expect(talk()).toEqual(["Welcome back! Shall we go on?"]);
    useGameStore.setState({ dialog: null });
    game().resetProgress();
    useGameStore.setState({ phase: "playing", worldReady: true });
    expect(talk().length).toBeGreaterThan(1);
  });
});
