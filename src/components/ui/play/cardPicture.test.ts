import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { ACTION_GAMES, type ActionGameId } from "@/game/world/types";
import { cardPicture } from "./cardPicture";
import { CardPictureView } from "./CardPictures";

const start = <Id extends ActionGameId>(id: Id, round: number, seed = 5) => startActivity(id, round, seed, 0) as Extract<ActivityGame, { id: Id }>;
const drawn = (game: ActivityGame) => renderToStaticMarkup(createElement(CardPictureView, { picture: cardPicture(game)! }));
const count = (html: string, what: RegExp) => (html.match(what) ?? []).length;

describe("the picture on a friend's card", () => {
  it("shows the house a parcel is for and its letter on the compass, and in the last round the turn to make and not the house", () => {
    const { clue } = start("parcels", 1).state;
    expect(cardPicture(start("parcels", 1))).toEqual({ kind: "compass", lit: clue.house, house: clue.house, turn: null });
    const last = start("parcels", 3).state.clue;
    expect(cardPicture(start("parcels", 3))).toEqual({ kind: "compass", lit: last.turn!.from, house: null, turn: { quarters: last.turn!.quarters, clockwise: last.turn!.clockwise } });
    expect(last.turn!.from).not.toBe(last.house);
  });

  it("draws as many things as are asked for", () => {
    for (const round of [1, 2, 3]) {
      const dig = start("digging", round);
      expect(count(drawn(dig), /<rect/g), `truck ${round}`).toBe(dig.state.truck.boxes);
      expect(count(drawn(dig), /#f0c869/g), `sand ${round}`).toBe(dig.state.truck.load);
      const stack = start("stacking", round);
      expect(count(drawn(stack), /stroke-width="1.4"/g), `blocks ${round}`).toBe(stack.state.plan.flat().length);
      const seeds = start("planting", round);
      expect(count(drawn(seeds), /<ellipse/g), `seeds ${round}`).toBe(round === 3 ? seeds.state.ask.each : seeds.state.ask.rows * seeds.state.ask.each);
      const load = start("weighing", round);
      expect(count(drawn(load), /<rect/g), `load ${round}`).toBe(load.state.show === "sack" ? 0 : load.state.count);
      expect(count(drawn(start("slicing", round)), /#f78fb8/g), `cake ${round}`).toBe([2, 4, start("slicing", 3).state.want][round - 1]);
    }
    expect(drawn(start("jumps", 2))).toContain(`>${(start("jumps", 2).state.target + 1) * 2}<`);
  });

  it("shows skittles while they are to be knocked down, and none while they are to be counted", () => {
    const game = start("skittles", 1);
    expect(cardPicture(game)).toEqual({ kind: "skittles" });
    expect(cardPicture({ ...game, state: { ...game.state, phase: "ask" } })).toBeNull();
  });

  it("measures a ditch only once Hazel has", () => {
    const game = start("bridging", 1);
    expect(cardPicture(game)).toEqual({ kind: "ditch", steps: null, bridged: false });
    const { width } = game.state.ditches[0];
    expect(cardPicture({ ...game, state: { ...game.state, phase: "choose" } })).toEqual({ kind: "ditch", steps: width, bridged: false });
    const over = { ...game.state, ditches: game.state.ditches.map((ditch) => ({ ...ditch, laid: [ditch.width] })) };
    expect(cardPicture({ ...game, state: over })).toMatchObject({ steps: null, bridged: true });
  });

  it("shows the lowest or the highest where that is asked for, and nothing where it is neither", () => {
    const game = start("landing", 3);
    for (const end of ["lowest", "highest"] as const) expect(cardPicture({ ...game, state: { ...game.state, rule: { kind: end } } })).toEqual({ kind: "pick", end });
    expect(cardPicture({ ...game, state: { ...game.state, rule: { kind: "between", low: 300, high: 700 } } })).toBeNull();
  });

  it("never tells what the child is to find out", () => {
    // Who will be at the top of the wheel, how heavy a sack is, how many rows a handful of seeds makes.
    expect(cardPicture(start("wheeling", 3))).toBeNull();
    const sack = start("weighing", 2);
    expect(cardPicture({ ...sack, state: { ...sack.state, show: "sack", count: 4 } })).toEqual({ kind: "load", show: "sack", count: 1 });
    expect(cardPicture(start("planting", 3))).toMatchObject({ rows: 1, more: true });
  });

  it("can be drawn for every game that has one, in every round", () => {
    for (const id of ACTION_GAMES)
      for (const round of [1, 2, 3])
        for (const seed of [1, 2, 3]) {
          const game = start(id, round, seed);
          if (cardPicture(game)) expect(drawn(game), `${id} ${round}`).not.toMatch(/NaN|undefined/);
        }
  });
});
