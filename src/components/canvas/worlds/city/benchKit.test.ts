import { afterEach, describe, expect, it, vi } from "vitest";
import { tapActivity, type ActivityGame } from "@/game/logic/activities";
import { dealGears, startGears } from "@/game/logic/gearTrain";
import { useGameStore } from "@/game/state/gameStore";
import type { Point3 } from "@/game/world/types";
import { invited } from "@/test/townGames";
import { pegPress } from "../boards";
import { BENCH_PIECES } from "./benchKit";
import { boardSpot } from "./play";
import { TRAIN_PIECES } from "./trainView";
import { YARD_PIECES } from "./yardView";

const store = () => useGameStore.getState();
const at = (x: number, y: number, z: number): Point3 => ({ x, y, z });

describe("the pieces of the city's games", () => {
  it("are all in one batch, no two of them by the same name", () => {
    const names = [YARD_PIECES, TRAIN_PIECES].flatMap((pieces) => Object.keys(pieces));
    expect(new Set(names).size).toBe(names.length);
    expect(Object.keys(BENCH_PIECES).sort()).toEqual([...names].sort());
  });
});

/** What of a game is pressed right in the scene: its places a finger can land on, and where each is. */
const BOARDS = {
  gearing: {
    press: pegPress,
    // The third train is the one with three pegs to fill.
    game(): ActivityGame {
      const board = dealGears(1, 7, 2);
      return { id: "gearing", state: { ...startGears(1, 7, 0), turn: 2, board, gears: board.teeth, pick: 1 } };
    },
    places: (game: ActivityGame) => (game.id === "gearing" ? game.state.board.open : []),
    picked: (game: ActivityGame) => (game.id === "gearing" ? game.state.pick : -1),
    spot(game: ActivityGame, place: number) {
      if (game.id !== "gearing") throw new Error("not the gears");
      const peg = game.state.board.pegs[place];
      return boardSpot(peg.x, peg.y, 0.5);
    },
  },
} as const;
const GAMES = Object.keys(BOARDS) as (keyof typeof BOARDS)[];

/** A game of the store's in which there is more than one place to press. */
function ready(id: keyof typeof BOARDS): ActivityGame {
  invited(id);
  const game = BOARDS[id].game();
  expect(BOARDS[id].places(game).length).toBeGreaterThan(1);
  useGameStore.setState({ phase: "playing", activity: { ...store().activity!, game } });
  return game;
}

/** A finger, a pen or the mouse landing on a spot in the scene. */
const landing = (point: Point3, more: { pointerType?: string; button?: number } = {}) => ({ pointerType: "touch", button: 0, ...more, point, stopPropagation: vi.fn() });

afterEach(() => {
  store().leaveActivity();
  useGameStore.setState({ activity: null, phase: "playing" });
});

describe("pressing what a game of the city is played on", () => {
  it.each(GAMES)("%s: is taken the moment a finger lands, at whichever place it lands on", (id) => {
    const { press, places, spot } = BOARDS[id];
    expect(Object.keys(press)).toEqual(["onPointerDown"]);
    for (const place of places(ready(id))) {
      const game = ready(id);
      const event = landing(spot(game, place));
      press.onPointerDown(event);
      expect(store().activity?.game, `place ${place}`).toEqual(tapActivity(game, place).game);
      expect(BOARDS[id].picked(store().activity!.game), `place ${place}`).toBe(place);
      expect(event.stopPropagation, `place ${place}`).toHaveBeenCalledTimes(1);
    }
  });

  it.each(GAMES)("%s: leaves a press beside its places, or while the game is paused, to whatever else is there", (id) => {
    const { press, places, spot } = BOARDS[id];
    const game = ready(id);
    const first = spot(game, places(game)[0]);
    const beside = landing(at(first.x + 30, first.y + 12, first.z));
    press.onPointerDown(beside);
    expect(store().activity?.game).toBe(game);
    expect(beside.stopPropagation).not.toHaveBeenCalled();
    useGameStore.setState({ phase: "paused" });
    const paused = landing(first);
    press.onPointerDown(paused);
    expect(store().activity?.game).toBe(game);
    expect(paused.stopPropagation).not.toHaveBeenCalled();
  });
});
