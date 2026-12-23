import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pressActivity, startActivity, tapActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import type { PressKeys } from "@/game/logic/actionInput";
import { IDLE } from "@/game/logic/kart";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import type { Point3 } from "@/game/world/types";
import { invited } from "@/test/townGames";
import { isWordGame, wordThings, type WordGame } from "./castleKit";
import { WORD_PRESS, pressKeys } from "./presses";

const GAMES = ["spelling", "rhyming", "telling", "shelving"] as const;
const store = () => useGameStore.getState();
const NONE: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
const taps = vi.fn();
const told = vi.fn();

/** A game of the store's in which the first turn has been asked for, a few seconds in; in the tapestry the first of the pictures has been picked out, and read. */
function ready(id: WordGame["id"]): WordGame {
  invited(id);
  let game: ActivityGame = startActivity(id, 1, 4, 0);
  for (let t = 0; t < 1; t += 0.05) game = tickActivity(game, t, { ...IDLE, milo: { x: 0, z: 0 } }).game;
  if (id === "telling") game = pressActivity(game, "right").game;
  for (let t = 1; t < 3; t += 0.05) game = tickActivity(game, t, { ...IDLE, milo: { x: 0, z: 0 } }).game;
  if (!isWordGame(game)) throw new Error(`${id} is no game of words`);
  useGameStore.setState({ phase: "playing", activity: { ...store().activity!, game } });
  gameEvents.clear();
  taps.mockClear();
  told.mockClear();
  gameEvents.on("ui-tap", taps);
  gameEvents.on("activity-event", told);
  return game;
}

/** Where each thing to choose from is, by the place a finger on it chooses. */
function spots(game: WordGame): Map<number, Point3> {
  const across = game.id === "spelling" ? game.state.across * 3 : 0;
  const all = wordThings(game).filter((thing) => thing.place !== undefined);
  return new Map(all.map((thing) => [across + thing.place!, { x: thing.x, y: thing.y, z: thing.z }]));
}

const landing = (point: Point3) => ({ pointerType: "touch", button: 0, point, stopPropagation: vi.fn() });

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  gameEvents.clear();
  store().leaveActivity();
  useGameStore.setState({ activity: null, phase: "playing" });
});

describe("a finger on a stone, a banner, a picture or a book", () => {
  it.each(GAMES)("%s: chooses what it lands on, and every press makes one sound: its own, or a soft tap when nothing comes of it", (id) => {
    const all = spots(ready(id));
    expect(all.size).toBeGreaterThan(2);
    let own = 0;
    for (const place of all.keys()) {
      const game = ready(id);
      const event = landing(all.get(place)!);
      WORD_PRESS[id].onPointerDown(event);
      const after = tapActivity(game, place);
      expect(store().activity!.game, `place ${place}`).toEqual(after.game);
      expect(event.stopPropagation, `place ${place}`).toHaveBeenCalledTimes(1);
      expect(told.mock.calls.length > 0, `place ${place} is heard of`).toBe(after.events.length > 0);
      expect(taps, `place ${place}`).toHaveBeenCalledTimes(after.events.length > 0 ? 0 : 1);
      own += after.events.length > 0 ? 1 : 0;
    }
    expect(own, "something comes of one of them at least").toBeGreaterThan(0);
  });

  it.each(GAMES)("%s: is nothing at all beside the board, or while the game is paused", (id) => {
    const game = ready(id);
    const [first] = spots(game).values();
    const beside = landing({ x: first.x + 40, y: first.y + 40, z: first.z + 40 });
    WORD_PRESS[id].onPointerDown(beside);
    useGameStore.setState({ phase: "paused" });
    WORD_PRESS[id].onPointerDown(landing(first));
    expect(store().activity!.game).toBe(game);
    expect(beside.stopPropagation).not.toHaveBeenCalled();
    expect(taps).not.toHaveBeenCalled();
  });
});

describe("the keys in the castle's games of words", () => {
  it.each(GAMES)("%s: a key moves what is picked out with a soft tap, once however long it is held, and at the end of the row as well", (id) => {
    const game = ready(id);
    const right = { ...NONE, right: true };
    pressKeys(id, right, NONE);
    expect(store().activity!.game, "moved").not.toEqual(game);
    expect(taps).toHaveBeenCalledTimes(1);
    pressKeys(id, right, right);
    expect(taps).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 9; i++) pressKeys(id, right, NONE);
    expect(taps).toHaveBeenCalledTimes(10);
    pressKeys(id, NONE, right);
    expect(taps).toHaveBeenCalledTimes(10);
  });

  it.each(GAMES)("%s: Space chooses it, and what comes of that has its own sound", (id) => {
    ready(id);
    pressKeys(id, { ...NONE, jump: true }, NONE);
    expect(told).toHaveBeenCalled();
    expect(taps).not.toHaveBeenCalled();
  });

  it("leave the two games on Domino's back alone: there they are her reins", () => {
    ready("spelling");
    for (const id of ["galloping", "reading"] as const) pressKeys(id, { left: true, right: true, up: true, down: true, jump: true }, NONE);
    expect(taps).not.toHaveBeenCalled();
    expect(told).not.toHaveBeenCalled();
  });
});
