import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tapActivity, type ActivityGame } from "@/game/logic/activities";
import { dealBeams, startBeams } from "@/game/logic/beamCourt";
import { dealSparks, startSparks } from "@/game/logic/brightSparks";
import { dealGears, startGears } from "@/game/logic/gearTrain";
import { startSorting, type SortShape } from "@/game/logic/sortMachine";
import { useGameStore } from "@/game/state/gameStore";
import type { Point3 } from "@/game/world/types";
import { bounds, corners, facesOf } from "@/test/models";
import { invited } from "@/test/townGames";
import { merge } from "../../lib/geometry";
import { mirrorPress, pegPress, sortPress, sparkPress } from "../boards";
import { BEAM_PIECES } from "./beamsView";
import { BENCH_PIECES } from "./benchKit";
import { boardSpot, courtSpot, SORTER, sorterSpot, sparkSpot, wireMiddle } from "./play";
import { buildToy } from "./sortPieces";
import { SORT_PIECES } from "./sortView";
import { SPARK_PIECES } from "./sparksView";
import { TRAIN_PIECES } from "./trainView";
import { YARD_PIECES } from "./yardView";

const store = () => useGameStore.getState();
const at = (x: number, y: number, z: number): Point3 => ({ x, y, z });

describe("the pieces of the city's games", () => {
  it("are all in one batch, no two of them by the same name", () => {
    const names = [YARD_PIECES, TRAIN_PIECES, SPARK_PIECES, BEAM_PIECES, SORT_PIECES].flatMap((pieces) => Object.keys(pieces));
    expect(new Set(names).size).toBe(names.length);
    expect(Object.keys(BENCH_PIECES).sort()).toEqual([...names].sort());
  });

  it("are none of them inside out: what is nearest to the child is a side that is drawn", () => {
    // The way the camera looks at each game's pieces: straight at the boards, and down on the yard, the court and the belt.
    const looks: [pieces: Record<string, { build: () => THREE.BufferGeometry }>, down: number][] = [[YARD_PIECES, 0.85], [TRAIN_PIECES, 0], [SPARK_PIECES, 0], [BEAM_PIECES, 1.08], [SORT_PIECES, 0.5]];
    const wrong: string[] = [];
    for (const [pieces, down] of looks) {
      for (const [name, { build }] of Object.entries(pieces)) {
        // Stripes and spots are only ever seen on what wears them.
        const [kind, shape] = name.split(":");
        const model = (kind === "coat" ? merge([build(), buildToy(shape as SortShape)]) : build()).rotateX(down);
        const faces = facesOf(model).filter((face) => Math.abs(face.looks.z) > 0.05);
        const { min, max } = bounds(corners(model));
        let [met, hidden] = [0, 0];
        for (let i = 0; i < 144; i++) {
          const [x, y] = [min.x + ((max.x - min.x) * ((i % 12) + 0.47)) / 12, min.y + ((max.y - min.y) * (Math.floor(i / 12) + 0.53)) / 12];
          let near = -Infinity;
          let drawn = true;
          for (const { corners: [a, b, c], looks: { z } } of faces) {
            const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
            const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / area;
            const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const depth = a.z + u * (b.z - a.z) + v * (c.z - a.z);
            if (depth <= near) continue;
            near = depth;
            drawn = z > 0;
          }
          if (near === -Infinity) continue;
          met++;
          if (!drawn) hidden++;
        }
        // The stem of a robot's key is open where it goes into its back: that much may be.
        if (hidden > met * 0.06) wrong.push(`${name}: ${hidden} of ${met}`);
      }
    }
    expect(wrong.join("; ")).toBe("");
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
  wiring: {
    press: sparkPress,
    game: (): ActivityGame => ({ id: "wiring", state: { ...startSparks(1, 5, 0), board: dealSparks(1, 5, 0), pick: 1 } }),
    places: (game: ActivityGame) => (game.id === "wiring" ? game.state.board.places.map((_, i) => i) : []),
    picked: (game: ActivityGame) => (game.id === "wiring" ? game.state.pick : -1),
    spot(game: ActivityGame, place: number) {
      if (game.id !== "wiring") throw new Error("not the wires");
      const { x, y } = wireMiddle(game.state.board.places[place]);
      return sparkSpot(x, y, 0.5);
    },
  },
  beaming: {
    press: mirrorPress,
    // The last court of the second round is the one with four mirrors.
    game: (): ActivityGame => ({ id: "beaming", state: { ...startBeams(2, 5, 0), board: dealBeams(2, 5, 2), angles: dealBeams(2, 5, 2).start, pick: 1 } }),
    places: (game: ActivityGame) => (game.id === "beaming" ? game.state.board.mirrors.map((_, i) => i) : []),
    picked: (game: ActivityGame) => (game.id === "beaming" ? game.state.pick : -1),
    spot(game: ActivityGame, place: number) {
      if (game.id !== "beaming") throw new Error("not the mirrors");
      const { x, z } = game.state.board.mirrors[place];
      return courtSpot(x, z, 0.5);
    },
  },
  sifting: {
    press: sortPress,
    game: (): ActivityGame => ({ id: "sifting", state: startSorting(1, 5, 0) }),
    places: () => [0, 1],
    // Which box the thing at the gate is on its way to.
    picked: (game: ActivityGame) => (game.id !== "sifting" || !game.state.sent ? -1 : game.state.sent.yes ? 0 : 1),
    spot: (_: ActivityGame, place: number) => sorterSpot((place === 0 ? -1 : 1) * SORTER.box.out, 1.1, SORTER.tap),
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
