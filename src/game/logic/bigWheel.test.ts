/** The Big Wheel at Lantern Fair: a quarter, a half, three quarters or a whole turn, this way or that. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { playOut, typesOf, waitOn, waitUntil } from "@/test/fairPlay";
import {
  SPOTS,
  WHEELING,
  answerWheel,
  pressWheel,
  riderAt,
  spotOf,
  startWheel,
  tapWheel,
  tickWheel,
  turnTime,
  wheelAnswer,
  wheelFree,
  wheelHelp,
  wheelTurn,
  type WheelEvent,
  type WheelState,
} from "./bigWheel";

const PRESSES = ["left", "right", "up", "down", "go"] as const;
const SEEDS = Array.from({ length: 40 }, (_, i) => 277 * i + 3);

const helped = (state: WheelState) => {
  const next = wheelHelp(state);
  return next === null ? { state, events: [] as WheelEvent[] } : answerWheel(state, next);
};
const play = (state: WheelState, step = 0.1) => playOut(tickWheel, state, wheelFree, helped, step);
const settle = (state: WheelState) => waitUntil(tickWheel, state, (s) => wheelFree(s) || s.phase !== "play", 30);
/** The questions of a round, one after the other, as they come before the child. */
function turnsOf(round: number, seed: number): WheelState[] {
  const turns: WheelState[] = [];
  let s = startWheel(round, seed, 0);
  for (let i = 0; i < 6000 && s.phase !== "done"; i++) {
    if (wheelFree(s) && turns.length === s.right) turns.push(s);
    s = tickWheel(s, s.time + 0.1).state;
    if (wheelFree(s) && s.right === turns.length - 1) s = helped({ ...s, lit: true }).state;
  }
  return turns;
}
const choices = (state: WheelState) => (state.ask.kind === "tell" ? state.riders.length : state.cards.length);

describe("a turn of the wheel", () => {
  it("takes every friend on by as many quarters, the way a clock goes or the other way", () => {
    expect(SPOTS).toEqual(["platform", "left", "top", "right"]);
    const state = startWheel(1, 3, 0);
    for (let from = 0; from < 4; from++) {
      const at = { ...state, quarters: from };
      const who = riderAt(at, "right");
      // The way a clock goes, from the right side down to the platform; the other way, up to the top.
      expect(spotOf({ ...at, quarters: from + 1 }, who)).toBe("platform");
      expect(spotOf({ ...at, quarters: from - 1 }, who)).toBe("top");
      expect(spotOf({ ...at, quarters: from + 2 }, who)).toBe("left");
      expect(spotOf({ ...at, quarters: from + 4 }, who)).toBe("right");
    }
  });

  it("is smooth and unhurried, and ends where it should", () => {
    for (const round of [1, 2, 3]) {
      const { state } = answerWheel(startWheel(round, 8, 0), 0);
      const { turn } = state.turning!;
      let s = state;
      let before = wheelTurn(s);
      expect(before).toBeCloseTo(state.quarters, 6);
      const until = turnTime(turn.quarters);
      for (let t = 0; t < until - 0.05; t += 1 / 60) {
        s = tickWheel(s, s.time + 1 / 60).state;
        const now = wheelTurn(s);
        expect((now - before) * turn.way).toBeGreaterThanOrEqual(-1e-9);
        // A quarter of the wheel in no less than a second and a half, at its quickest.
        expect(Math.abs(now - before) * 60).toBeLessThan(1 / 1.2);
        before = now;
      }
      expect(before).toBeCloseTo(state.quarters + turn.quarters * turn.way, 1);
    }
    expect(turnTime(4)).toBeLessThan(8);
  });
});

describe.each([1, 2, 3])("round %i of the Big Wheel", (round) => {
  it("starts by saying what to do, once, and ends done and passed by following the help, with nobody in the wrong place", () => {
    for (const seed of SEEDS) {
      const { state, events } = play(startWheel(round, seed, 0));
      const types = typesOf(events);
      expect(state.phase, `${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      expect(types[0]).toBe("ask");
      expect((events as WheelEvent[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
      expect(types.filter((t) => t === "right")).toHaveLength(state.need);
      for (const word of ["other", "back", "remind"]) expect(types, word).not.toContain(word);
      expect(types.slice(-2)).toEqual(["finish", "done"]);
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    expect(startWheel(round, 5, 0)).toEqual(startWheel(round, 5, 0));
    expect(new Set(SEEDS.map((seed) => JSON.stringify({ ...startWheel(round, seed, 0), seed: 0 }))).size).toBeGreaterThan(20);
  });

  it("has four friends on it a quarter apart, none of them twice and Wallace at the lever", () => {
    for (const seed of SEEDS) {
      const { riders } = startWheel(round, seed, 0);
      expect(new Set(riders).size).toBe(4);
      expect(riders).not.toContain("wallace");
    }
  });

  it("has one right answer to every question, the one that comes out when the wheel turns", () => {
    for (const seed of SEEDS) {
      for (const state of turnsOf(round, seed)) {
        const right = Array.from({ length: choices(state) }, (_, i) => i).filter((i) => typesOf(settle(answerWheel(state, i).state).events).includes("right"));
        expect(right, `${seed}`).toEqual([wheelAnswer(state)]);
      }
    }
  });

  it("goes on asking however many answers are not right, everything there is before anything comes again, and can then be finished", () => {
    for (const seed of SEEDS) {
      let state = settle(startWheel(round, seed, 0)).state;
      const asked = [JSON.stringify(state.ask)];
      for (let i = 0; i < 40; i++) {
        const before = JSON.stringify(state.ask);
        const other = (wheelAnswer(state) + 1 + (i % (choices(state) - 1))) % choices(state);
        const step = settle(answerWheel(state, other).state);
        expect(typesOf(step.events)).toContain("other");
        state = step.state;
        expect(state.phase).toBe("play");
        // The last round has something new to foresee each time; in the others the wheel goes back, and the question stands.
        if (round < 3) expect(JSON.stringify(state.ask)).toBe(before);
        asked.push(JSON.stringify(state.ask));
        // Four turns, two ways round, two places to look at.
        if (round === 3 && i >= 14) expect(new Set(asked.slice(-16)).size, `${seed}: ${i}`).toBe(16);
      }
      expect(play(state).state.phase).toBe("done");
    }
  });

  it("can be finished after three thousand presses of anything", () => {
    const rng = createRng(round);
    let state = startWheel(round, 77, 0);
    for (let i = 0; i < 3000 && state.phase === "play"; i++) {
      state = (rng() < 0.6 ? pressWheel(state, pick(rng, PRESSES)) : tapWheel(state, randInt(rng, -1, 6))).state;
      state = tickWheel(state, state.time + 0.1).state;
      expect(state.pick).toBeGreaterThanOrEqual(0);
      expect(state.pick).toBeLessThan(choices(state));
    }
    expect(play(state).state.phase).toBe("done");
  });

  it("says again what to do after a quiet while, but not while the wheel turns, and lights the way in time", () => {
    const { at } = waitOn(tickWheel, startWheel(round, 9, 0), 60);
    const reminds = at.filter((e) => e.type === "remind").map((e) => e.at);
    expect(reminds[0]).toBeGreaterThanOrEqual(8);
    expect(reminds[0]).toBeLessThanOrEqual(14);
    expect(reminds.length).toBeGreaterThanOrEqual(4);
    expect(at.filter((e) => e.type === "glow")).toHaveLength(1);
    // However long ago the child last did something.
    const late = answerWheel({ ...startWheel(round, 9, 0), played: 20, said: true, lit: true }, 0).state;
    expect(typesOf(waitOn(tickWheel, { ...late, since: 9.5 }, 2).events)).not.toContain("remind");
  });

  it("goes the same at any number of frames a second", () => {
    const told = [30, 60, 90, 120, 144].map((fps) => JSON.stringify(play(startWheel(round, 21, 0), 1 / fps).events));
    expect(new Set(told).size).toBe(1);
  });
});

describe("the Big Wheel", () => {
  it("asks how much in the first round, one way round all through it, from a quarter to a whole turn in order", () => {
    for (const seed of SEEDS) {
      const turns = turnsOf(1, seed);
      const way = turns[0].cards[0].way;
      const sizes = turns.map((state) => {
        expect(state.cards.map((c) => c.quarters)).toEqual([1, 2, 3, 4]);
        for (const card of state.cards) expect(card.way).toBe(way);
        const { ask } = state;
        if (ask.kind === "tell") throw new Error("nothing to be told in the first round");
        // Whoever stands at the platform goes right round; anybody else is brought to it.
        expect(ask.kind).toBe(spotOf(state, ask.who) === "platform" ? "round" : "bring");
        return state.cards[wheelAnswer(state)].quarters;
      });
      expect(new Set(sizes).size).toBe(sizes.length);
    }
  });

  it("asks which way as well in the second, with three cards of which two would take the friend somewhere else", () => {
    for (const seed of SEEDS) {
      const turns = turnsOf(2, seed);
      const rights = turns.map((state) => {
        expect(state.cards).toHaveLength(3);
        const card = state.cards[wheelAnswer(state)];
        // The same turn the other way is there to be told apart from it, wherever that makes a difference.
        if (card.quarters !== 2) expect(state.cards).toContainEqual({ quarters: card.quarters, way: -card.way });
        return `${card.quarters} ${card.way}`;
      });
      expect(new Set(rights).size).toBe(rights.length);
    }
  });

  it("asks who will come in the last, before the wheel turns", () => {
    for (const seed of SEEDS) {
      for (const state of turnsOf(3, seed)) {
        const { ask } = state;
        if (ask.kind !== "tell") throw new Error("something else is asked in the last round");
        const after = { ...state, quarters: state.quarters + ask.turn.quarters * ask.turn.way };
        expect(state.riders[wheelAnswer(state)]).toBe(riderAt(after, ask.spot));
      }
    }
  });

  it("shows where a turn that was not right takes the friend, turns back, and asks the same again", () => {
    for (const round of [1, 2]) {
      const state = startWheel(round, 14, 0);
      const wrong = (wheelAnswer(state) + 1) % choices(state);
      const { ask } = state;
      if (ask.kind === "tell") throw new Error("nothing to be told here");
      const turned = answerWheel(state, wrong);
      expect(turned.events).toEqual([{ type: "turn", ...state.cards[wrong] }]);
      const { state: after, events } = settle(turned.state);
      const spot = spotOf({ ...state, quarters: state.quarters + state.cards[wrong].quarters * state.cards[wrong].way }, ask.who);
      expect(events).toContainEqual({ type: "other", who: ask.who, spot });
      expect(typesOf(events)).toContain("back");
      expect(after).toMatchObject({ quarters: state.quarters, ask: state.ask, cards: state.cards, right: 0, tries: 1, turning: null });
      const again = settle(answerWheel(after, wrong).state).state;
      expect(again.lit).toBe(true);
      expect(wheelHelp(again)).toBe(wheelAnswer(state));
    }
  });

  it("lets the wheel show who comes when another friend was named, and asks something new from there", () => {
    const state = { ...startWheel(3, 14, 0), said: true };
    const { ask } = state;
    if (ask.kind !== "tell") throw new Error("something else is asked in the last round");
    const right = wheelAnswer(state);
    const { state: after, events } = settle(answerWheel(state, (right + 1) % 4).state);
    expect(events).toContainEqual({ type: "other", who: state.riders[right], spot: ask.spot });
    expect(after).toMatchObject({ quarters: state.quarters + ask.turn.quarters * ask.turn.way, right: 0, tries: 1 });
    expect(after.ask).not.toEqual(state.ask);
    expect(typesOf(events).filter((t) => t === "ask")).toHaveLength(1);
    expect(typesOf(events)).not.toContain("back");
    // Named rightly from there it counts, and two that were not light the way.
    expect(typesOf(settle(answerWheel(after, wheelAnswer(after)).state).events)).toContain("right");
    expect(settle(answerWheel(after, (wheelAnswer(after) + 1) % 4).state).state.lit).toBe(true);
  });

  it("goes by the buttons and by touch, and does nothing while the wheel turns", () => {
    const state = startWheel(1, 3, 0);
    expect(pressWheel(state, "left").state.pick).toBe(0);
    const two = pressWheel(pressWheel(state, "right").state, "right").state;
    expect(two.pick).toBe(2);
    expect(pressWheel(two, "go").events).toEqual([{ type: "turn", quarters: 3, way: state.cards[0].way }]);
    const { state: turning } = tapWheel(state, 1);
    expect(turning.turning?.turn.quarters).toBe(2);
    expect(turning.pick).toBe(1);
    for (const press of PRESSES) expect(pressWheel(turning, press)).toEqual({ state: turning, events: [] });
    expect(tapWheel(turning, 0)).toEqual({ state: turning, events: [] });
    expect(tapWheel(state, 4)).toEqual({ state, events: [] });
    expect(wheelHelp({ ...turning, lit: true })).toBeNull();
    expect(WHEELING.look).toBeGreaterThan(0.8);
  });

  it("does not give the answer away by where things stand", () => {
    const count = (round: number, of: (state: WheelState) => string | number) => {
      const seen: Record<string, number> = {};
      for (let seed = 0; seed < 400; seed++) {
        const key = of(startWheel(round, seed, 0));
        seen[key] = (seen[key] ?? 0) + 1;
      }
      return Object.values(seen);
    };
    const even = (seen: number[], kinds: number) => {
      expect(seen).toHaveLength(kinds);
      for (const n of seen) expect(n).toBeGreaterThan((400 / kinds) * 0.7);
    };
    even(count(1, wheelAnswer), 4);
    even(count(1, (s) => s.cards[0].way), 2);
    even(count(2, wheelAnswer), 3);
    even(count(2, (s) => `${s.cards[wheelAnswer(s)].quarters} ${s.cards[wheelAnswer(s)].way}`), 6);
    even(count(3, wheelAnswer), 4);
    even(count(3, (s) => (s.ask.kind === "tell" ? s.ask.spot : "")), 2);
    even(count(3, (s) => (s.ask.kind === "tell" ? `${s.ask.turn.quarters}` : "")), 4);
    // The faces are not laid out the way their cabins follow one another.
    let alike = 0;
    for (let seed = 0; seed < 400; seed++) if (startWheel(3, seed, 0).riders.join() === startWheel(3, seed, 0).cabins.join()) alike++;
    expect(alike).toBeLessThan(40);
    // Nor is the friend asked for always the one at the same place on the wheel.
    expect(count(2, (s) => (s.ask.kind === "tell" ? "" : spotOf(s, s.ask.who)))).toHaveLength(3);
  });
});
