import { afterEach, describe, expect, it, vi } from "vitest";
import { pressActivity, startActivity, tapActivity, tickActivity, type ActivityGame } from "@/game/logic/activities";
import { IDLE } from "@/game/logic/kart";
import { useGameStore } from "@/game/state/gameStore";
import type { Point3 } from "@/game/world/types";
import { invited } from "@/test/townGames";
import { boatPress, rowPress, tilePress, wingPress } from "./boards";
import { BOARD, placeSpot, squareSpot } from "./garden/play";
import { SHARE_WATER, shareBoatX } from "./harbour/quayKit";
import { tileSpot } from "./town/playKit";

const FAR = { x: 0, z: -400 };
const store = () => useGameStore.getState();
const at = (x: number, y: number, z: number): Point3 => ({ x, y, z });

/** The four boards: each one's game, how its board is pressed, how many places it has, and where a place is. */
const BOARDS = {
  piping: {
    press: tilePress,
    places: (game: ActivityGame) => (game.id === "piping" ? game.state.board.tiles.length : 0),
    spot(game: ActivityGame, place: number) {
      const out = { x: 0, z: 0 };
      if (game.id === "piping") tileSpot(game.state.board, place, out);
      return at(out.x, 0, out.z);
    },
  },
  sharing: {
    press: boatPress,
    places: (game: ActivityGame) => (game.id === "sharing" ? game.state.boats.length : 0),
    spot: (game: ActivityGame, place: number) => at(shareBoatX(place, game.id === "sharing" ? game.state.boats.length : 0), SHARE_WATER.y, SHARE_WATER.z),
  },
  mirroring: {
    press: wingPress,
    places: (game: ActivityGame) => (game.id === "mirroring" ? game.state.wing.length : 0),
    spot(game: ActivityGame, place: number) {
      if (game.id !== "mirroring") throw new Error("not the wings");
      const flat = squareSpot(game.state.rows, game.state.cols, place, 1);
      return at(BOARD.x + flat.x, BOARD.y + flat.y, BOARD.z);
    },
  },
  drumming: {
    press: rowPress,
    places: (game: ActivityGame) => (game.id === "drumming" ? game.state.row.length : 0),
    spot: (game: ActivityGame, place: number) => placeSpot(game.id === "drumming" ? game.state.row.length : 0, place),
  },
} as const;
const GAMES = Object.keys(BOARDS) as (keyof typeof BOARDS)[];

/** A game of the store's, begun and gone on with until its board can be pressed. The drum's row is the child's own to make in the last round. */
function ready(id: keyof typeof BOARDS): ActivityGame {
  invited(id);
  let game = startActivity(id, id === "drumming" ? 3 : 1, 4, 0);
  for (let t = 0; t < 60 && tapActivity(game, 0).game === game; t += 0.05) game = tickActivity(game, t, { ...IDLE, milo: FAR }).game;
  expect(tapActivity(game, 0).game, `${id} takes a press`).not.toBe(game);
  useGameStore.setState({ phase: "playing", activity: { ...store().activity!, game } });
  return game;
}

/** A finger, a pen or the mouse landing on a spot in the scene. */
const landing = (point: Point3, more: { pointerType?: string; button?: number; isPrimary?: boolean } = {}) => ({ pointerType: "touch", button: 0, ...more, point, stopPropagation: vi.fn() });

afterEach(() => {
  store().leaveActivity();
  useGameStore.setState({ activity: null, phase: "playing" });
});

describe("pressing a board in the scene", () => {
  it.each(GAMES)("%s: is taken the moment a finger lands, at whichever place it lands on, so one that slides before it lifts is answered too", (id) => {
    const { press, places, spot } = BOARDS[id];
    // Nothing waits for the finger to lift.
    expect(Object.keys(press)).toEqual(["onPointerDown"]);
    const count = places(ready(id));
    expect(count).toBeGreaterThan(1);
    for (let place = 0; place < count; place++) {
      const game = ready(id);
      const event = landing(spot(game, place));
      press.onPointerDown(event);
      expect(store().activity?.game, `place ${place}`).toEqual(tapActivity(game, place).game);
      expect(event.stopPropagation, `place ${place}`).toHaveBeenCalledTimes(1);
    }
  });

  it.each(GAMES)("%s: answers a second finger while the first is still down, a pen and the mouse's main button, and none of its others", (id) => {
    const { press, spot } = BOARDS[id];
    for (const [how, taken] of [
      [{ pointerType: "touch", isPrimary: false }, true],
      [{ pointerType: "pen" }, true],
      // The other end of a pen, or its button held down, is still the child pointing.
      [{ pointerType: "pen", button: 5 }, true],
      [{ pointerType: "pen", button: 2 }, true],
      [{ pointerType: "mouse", button: 0 }, true],
      [{ pointerType: "mouse", button: 1 }, false],
      [{ pointerType: "mouse", button: 2 }, false],
    ] as const) {
      const game = ready(id);
      press.onPointerDown(landing(spot(game, 0), how));
      expect(store().activity?.game !== game, JSON.stringify(how)).toBe(taken);
    }
  });

  it.each(GAMES)("%s: leaves a press beside the board, or while the game is paused or another is on, to whatever else is there", (id) => {
    const { press, spot } = BOARDS[id];
    const game = ready(id);
    const beside = landing(at(spot(game, 0).x + 60, 40, spot(game, 0).z + 60));
    press.onPointerDown(beside);
    expect(store().activity?.game).toBe(game);
    expect(beside.stopPropagation).not.toHaveBeenCalled();

    useGameStore.setState({ phase: "paused" });
    const paused = landing(spot(game, 0));
    press.onPointerDown(paused);
    expect(store().activity?.game).toBe(game);
    expect(paused.stopPropagation).not.toHaveBeenCalled();

    const other = GAMES.find((each) => each !== id)!;
    const theirs = ready(other);
    const event = landing(spot(game, 0));
    press.onPointerDown(event);
    expect(store().activity?.game).toBe(theirs);
    expect(event.stopPropagation).not.toHaveBeenCalled();
  });

  it("puts no more crates in the boats once they are shared out and Winnie asks how many each has", () => {
    let game = ready("sharing");
    for (let i = 0; game.id === "sharing" && game.state.left > 0; i++) game = tapActivity(game, i % game.state.boats.length).game;
    game = pressActivity(game, "go").game;
    if (game.id !== "sharing") throw new Error("not the boats");
    expect(game.state.step).not.toBe("share");
    useGameStore.setState({ activity: { ...store().activity!, game } });
    const event = landing(BOARDS.sharing.spot(game, 0));
    boatPress.onPointerDown(event);
    expect(store().activity?.game).toBe(game);
    expect(event.stopPropagation).not.toHaveBeenCalled();
  });
});
