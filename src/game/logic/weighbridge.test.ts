import { describe, expect, it } from "vitest";
import {
  WEIGHING,
  heavier,
  pressWeigh,
  startWeigh,
  tickWeigh,
  weighGlow,
  weighResult,
  type WeighEvent,
  type WeighPress,
  type WeighState,
} from "./weighbridge";

const FPS = 60;
const STEP = 1 / FPS;

interface Played {
  state: WeighState;
  events: WeighEvent[];
}

/** Lets the game run on, a frame at a time. */
function run(from: WeighState, seconds: number): Played {
  let state = from;
  const events: WeighEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickWeigh(state, from.time + frame * STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

const of = <T extends WeighEvent["type"]>(events: readonly WeighEvent[], type: T) =>
  events.filter((event): event is Extract<WeighEvent, { type: T }> => event.type === type);

/** A game that has just begun: the first load asked for, and nothing pressed. */
const begun = (round = 1, seed = 7): WeighState => tickWeigh(startWeigh(round, seed, 0), STEP).state;

/** A press, and the beam left to settle after it. */
function act(from: WeighState, press: WeighPress): Played {
  const pressed = pressWeigh(from, press);
  const settled = run(pressed.state, WEIGHING.swing + 0.05);
  return { state: settled.state, events: [...pressed.events, ...settled.events] };
}

/** Up pressed, and the beam left to settle each time, until the truck holds `bricks`. */
function upTo(from: WeighState, bricks: number): WeighState {
  let state = from;
  for (let presses = 0; state.bricks < bricks; presses++) {
    if (presses > WEIGHING.most) throw new Error("the truck never holds that many");
    state = act(state, "up").state;
  }
  return state;
}

/** The press that brings the scale towards level. */
const toward = (state: WeighState): WeighPress => (heavier(state) === "left" ? "up" : "down");

/** Bricks loaded or taken off, one press at a time, until the scale balances. */
function balance(from: WeighState): Played {
  let state = from;
  const events: WeighEvent[] = [];
  for (let presses = 0; state.phase === "load"; presses++) {
    if (presses > WEIGHING.most) throw new Error("the scale never balances");
    const pressed = act(state, toward(state));
    state = pressed.state;
    events.push(...pressed.events);
  }
  return { state, events };
}

/** The load balanced and the rest after it over: the next load on the scale. */
const nextLoad = (state: WeighState) => run(balance(state).state, WEIGHING.rest + 0.05).state;

/** A whole round: every load balanced, the rest after each, and then, unless told not to wait for it, the cheer. */
function playRound(round: number, seed: number, cheer = true): Played {
  const first = tickWeigh(startWeigh(round, seed, 0), STEP);
  let state = first.state;
  const events: WeighEvent[] = [...first.events];
  for (let loads = 0; state.phase !== "finish"; loads++) {
    if (loads > WEIGHING.loads) throw new Error("the round never ends");
    const balanced = balance(state);
    state = balanced.state;
    events.push(...balanced.events);
    if (state.phase === "finish") break;
    const rested = run(state, WEIGHING.rest + 0.05);
    state = rested.state;
    events.push(...rested.events);
  }
  if (!cheer) return { state, events };
  const cheered = run(state, WEIGHING.cheer + 0.1);
  return { state: cheered.state, events: [...events, ...cheered.events] };
}

/** The first seed whose round passes the check. */
function seedWhere(check: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 200; seed++) if (check(seed)) return seed;
  throw new Error("no seed found");
}

/** A first-round game whose first load is at least three bricks, so a few presses leave it unbalanced. */
const heavyFirst = () => begun(1, seedWhere((seed) => startWeigh(1, seed, 0).weight >= 3));

/** A first-round game balanced once, with a next load lighter than the bricks the truck holds. */
const truckHeavier = () => nextLoad(begun(1, seedWhere((seed) => nextLoad(begun(1, seed)).weight < startWeigh(1, seed, 0).weight)));

describe("Weighbridge", () => {
  it("starts with the truck empty and asks for the first load once", () => {
    const start = startWeigh(1, 7, 0);
    expect(start.phase).toBe("load");
    expect(start.bricks).toBe(0);
    expect(start.presses).toBe(0);
    expect(start.asked).toEqual([start.weight]);
    expect(heavier(start)).toBe("left");
    expect(weighResult(start)).toEqual({ right: 0, need: 3, passed: false });
    const first = tickWeigh(start, STEP);
    expect(first.events).toEqual([{ type: "ask", weight: start.weight, show: "bricks", count: start.weight, first: true }]);
    expect(tickWeigh(first.state, 2 * STEP).events).toEqual([]);
    // A round there is none of is played as the nearest there is.
    expect(startWeigh(0, 7, 0).round).toBe(1);
    expect(startWeigh(9, 7, 0).round).toBe(3);
  });

  it("names the heavier side, or level", () => {
    expect(heavier({ weight: 3, bricks: 2 })).toBe("left");
    expect(heavier({ weight: 3, bricks: 3 })).toBe("level");
    expect(heavier({ weight: 3, bricks: 4 })).toBe("right");
  });

  it("puts one to five bricks on Mabel's side in the first round, a sack of four to eight in the second, and two to four big blocks in the third", () => {
    const seen: Record<number, Set<number>> = { 1: new Set(), 2: new Set(), 3: new Set() };
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        for (const ask of of(playRound(round, seed).events, "ask")) {
          if (round === 1) {
            expect(ask.show).toBe("bricks");
            expect(ask.count).toBe(ask.weight);
          } else if (round === 2) {
            expect(ask.show).toBe("sack");
            expect(ask.count).toBe(1);
          } else {
            expect(ask.show).toBe("blocks");
            expect(ask.weight).toBe(2 * ask.count);
          }
          seen[round].add(round === 3 ? ask.count : ask.weight);
        }
      }
    }
    const sorted = (values: Set<number>) => [...values].sort((a, b) => a - b);
    expect(sorted(seen[1])).toEqual([1, 2, 3, 4, 5]);
    expect(sorted(seen[2])).toEqual([4, 5, 6, 7, 8]);
    expect(sorted(seen[3])).toEqual([2, 3, 4]);
  });

  it("counts a big block as two small bricks", () => {
    const s = begun(3, 7);
    expect(s.show).toBe("blocks");
    expect(s.weight).toBe(2 * s.count);
    // As many bricks as there are blocks is not enough.
    let state = s;
    for (let n = 0; n < s.count; n++) state = act(state, "up").state;
    expect(state.bricks).toBe(s.count);
    expect(heavier(state)).toBe("left");
    expect(state.phase).toBe("load");
    // Two bricks for each block balance them.
    const level = balance(state);
    expect(level.state.bricks).toBe(2 * s.count);
    expect(of(level.events, "balanced")).toEqual([{ type: "balanced", weight: 2 * s.count, right: 1, need: 3 }]);
  });

  it("adds a brick for Up and takes one off for Down, never below none or above twelve, with a gentle nudge at either end", () => {
    const s = heavyFirst();
    // Down with the truck empty only nudges, and the beam does not move.
    const empty = pressWeigh(s, "down");
    expect(empty.events).toEqual([{ type: "nudge", why: "empty" }]);
    expect(empty.state.bricks).toBe(0);
    expect(empty.state.busy).toBe(s.busy);
    const up = act(empty.state, "up");
    expect(up.events[0]).toEqual({ type: "add", bricks: 1 });
    expect(up.state.bricks).toBe(1);
    const down = act(up.state, "down");
    expect(down.events[0]).toEqual({ type: "take", bricks: 0 });
    expect(down.state.bricks).toBe(0);
    // Twelve is all the truck holds: heavier than Mabel's load already, Up runs on to twelve and then only nudges.
    let state = truckHeavier();
    expect(heavier(state)).toBe("right");
    state = upTo(state, WEIGHING.most);
    expect(state.phase).toBe("load");
    const full = pressWeigh(state, "up");
    expect(full.events).toEqual([{ type: "nudge", why: "full" }]);
    expect(full.state.bricks).toBe(WEIGHING.most);
    expect(full.state.busy).toBe(state.busy);
    expect(pressWeigh(full.state, "down").events[0]).toEqual({ type: "take", bricks: WEIGHING.most - 1 });
  });

  it("tips the heavier side down after each press, and says which", () => {
    const s = heavyFirst();
    expect(pressWeigh(s, "up").events).toEqual([
      { type: "add", bricks: 1 },
      { type: "tip", side: "left", bricks: 1, weight: s.weight },
    ]);
    // Loaded up to Mabel's load, the last press levels the beam.
    const tips = of(balance(s).events, "tip");
    expect(tips).toHaveLength(s.weight);
    expect(tips.map((tip) => tip.side)).toEqual([...Array<string>(s.weight - 1).fill("left"), "level"]);
    expect(tips.map((tip) => tip.bricks)).toEqual(Array.from({ length: s.weight }, (_, i) => i + 1));
    // With the truck heavier, its side goes down.
    const truck = truckHeavier();
    expect(pressWeigh(truck, "up").events).toEqual([
      { type: "add", bricks: truck.bricks + 1 },
      { type: "tip", side: "right", bricks: truck.bricks + 1, weight: truck.weight },
    ]);
  });

  it("balances when both sides weigh the same, rests, then brings the next load", () => {
    const s = heavyFirst();
    const state = upTo(s, s.weight - 1);
    // The press that levels the beam: the beam swings level, and then the scale is balanced.
    const last = pressWeigh(state, "up");
    expect(last.events).toEqual([
      { type: "add", bricks: s.weight },
      { type: "tip", side: "level", bricks: s.weight, weight: s.weight },
    ]);
    const swinging = run(last.state, WEIGHING.swing - 0.1);
    expect(swinging.events).toEqual([]);
    const level = run(swinging.state, 0.15);
    expect(level.events).toEqual([{ type: "balanced", weight: s.weight, right: 1, need: 3 }]);
    expect(level.state.phase).toBe("level");
    // It rests level a moment, and then Mabel's next load is on the scale, with the truck's bricks still in it.
    const resting = run(level.state, WEIGHING.rest - 0.1);
    expect(resting.events).toEqual([]);
    const next = run(resting.state, 0.2);
    const { weight, show, count } = next.state;
    expect(next.events).toEqual([{ type: "ask", weight, show, count, first: false }]);
    expect(weight).not.toBe(s.weight);
    expect(next.state.phase).toBe("load");
    expect(next.state.bricks).toBe(s.weight);
    expect(next.state.presses).toBe(0);
    expect(next.state.asked).toEqual([s.weight, weight]);
    expect(heavier(next.state)).toBe(weight > s.weight ? "left" : "right");
  });

  it("never asks the same load twice in a round", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const weights = of(playRound(round, seed).events, "ask").map((ask) => ask.weight);
        expect(weights).toHaveLength(WEIGHING.loads);
        expect(new Set(weights).size).toBe(WEIGHING.loads);
      }
    }
  });

  it("ignores presses while the beam is still swinging", () => {
    const s = heavyFirst();
    const first = pressWeigh(s, "up");
    expect(pressWeigh(first.state, "up")).toEqual({ state: first.state, events: [] });
    expect(pressWeigh(first.state, "down")).toEqual({ state: first.state, events: [] });
    const halfway = run(first.state, WEIGHING.swing / 2).state;
    expect(pressWeigh(halfway, "up")).toEqual({ state: halfway, events: [] });
    const still = run(first.state, WEIGHING.swing + 0.02).state;
    expect(pressWeigh(still, "up").events[0]).toEqual({ type: "add", bricks: 2 });
    // Nor while the scale rests level, nor once the round is over.
    const level = balance(s).state;
    expect(level.phase).toBe("level");
    expect(pressWeigh(level, "up")).toEqual({ state: level, events: [] });
    const over = playRound(1, 7).state;
    expect(pressWeigh(over, "down")).toEqual({ state: over, events: [] });
  });

  it("lights the button that brings the scale level after six presses without balancing", () => {
    const s = heavyFirst();
    let state = s;
    // Down with nothing in the truck, five times: only nudges, and no light.
    for (let n = 1; n < WEIGHING.glowAfter; n++) {
      const press = pressWeigh(state, "down");
      expect(press.events).toEqual([{ type: "nudge", why: "empty" }]);
      state = press.state;
    }
    expect(weighGlow(state)).toBe(null);
    const sixth = pressWeigh(state, "down");
    expect(sixth.events).toEqual([{ type: "nudge", why: "empty" }, { type: "glow", press: "up" }]);
    expect(weighGlow(sixth.state)).toBe("up");
    // Lit while the bricks go in, and out as soon as a press levels the beam, while it swings level.
    const loading = upTo(sixth.state, sixth.state.weight - 1);
    expect(weighGlow(loading)).toBe("up");
    expect(weighGlow(pressWeigh(loading, "up").state)).toBe(null);
    // The light stays on, without being told of again, until the scale balances; then the presses count afresh.
    const level = balance(sixth.state);
    expect(of(level.events, "glow")).toEqual([]);
    expect(weighGlow(level.state)).toBe(null);
    const next = run(level.state, WEIGHING.rest + 0.05).state;
    expect(next.lit).toBe(false);
    expect(next.presses).toBe(0);
    // With the truck heavier, six presses the wrong way light Down.
    let truck = truckHeavier();
    for (let n = 1; n < WEIGHING.glowAfter; n++) {
      const pressed = act(truck, "up");
      expect(of(pressed.events, "glow")).toEqual([]);
      truck = pressed.state;
    }
    const lit = act(truck, "up");
    expect(lit.events.slice(2)).toEqual([{ type: "glow", press: "down" }]);
    expect(weighGlow(lit.state)).toBe("down");
  });

  it("lights nothing on the press that brings the scale level, even the sixth", () => {
    const s = heavyFirst();
    let state = s;
    // Nudges first, and then just enough bricks that the sixth press levels the beam.
    for (let n = 0; n < WEIGHING.glowAfter - s.weight; n++) state = pressWeigh(state, "down").state;
    state = upTo(state, s.weight - 1);
    expect(state.presses).toBe(WEIGHING.glowAfter - 1);
    expect(pressWeigh(state, "up").events).toEqual([
      { type: "add", bricks: s.weight },
      { type: "tip", side: "level", bricks: s.weight, weight: s.weight },
    ]);
  });

  it("lights the button that brings the scale level after thirty seconds without a press", () => {
    // Counted from the moment the game starts, whatever the clock read then.
    const s = tickWeigh(startWeigh(1, 7, 500), 500 + STEP).state;
    const quiet = run(s, WEIGHING.glowTime - 0.2);
    expect(quiet.events).toEqual([]);
    expect(weighGlow(quiet.state)).toBe(null);
    const lit = run(quiet.state, 0.4);
    expect(lit.events).toEqual([{ type: "glow", press: "up" }]);
    expect(weighGlow(lit.state)).toBe("up");
    // A press starts the quiet spell again: a nudge, or a brick into the truck.
    const pressed = pressWeigh(run(s, 20).state, "down");
    expect(of(pressed.events, "nudge")).toHaveLength(1);
    expect(run(pressed.state, WEIGHING.glowTime - 0.2).events).toEqual([]);
    expect(run(pressed.state, WEIGHING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "up" }]);
    const added = pressWeigh(run(heavyFirst(), 20).state, "up");
    expect(of(added.events, "add")).toHaveLength(1);
    expect(run(added.state, WEIGHING.glowTime - 0.2).events).toEqual([]);
    expect(run(added.state, WEIGHING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "up" }]);
    // And so does each new load.
    const next = nextLoad(heavyFirst());
    expect(run(next, WEIGHING.glowTime - 0.2).events).toEqual([]);
    expect(run(next, WEIGHING.glowTime + 0.2).events).toEqual([{ type: "glow", press: toward(next) }]);
  });

  it("finishes after three loads", () => {
    const played = playRound(1, 7);
    const balanced = of(played.events, "balanced");
    expect(balanced.map((event) => event.right)).toEqual([1, 2, 3]);
    const finish = played.events.findIndex((event) => event.type === "finish");
    expect(played.events.slice(finish - 1)).toEqual([
      { type: "balanced", weight: balanced[2].weight, right: 3, need: 3 },
      { type: "finish" },
      { type: "done", passed: true },
    ]);
    expect(of(played.events, "ask")).toHaveLength(3);
    expect(played.state.phase).toBe("done");
    expect(weighResult(played.state)).toEqual({ right: 3, need: 3, passed: true });
    // The cheer takes its time, with the buttons let go by, before the game is done.
    const cheering = playRound(1, 7, false).state;
    expect(cheering.phase).toBe("finish");
    expect(pressWeigh(cheering, "up")).toEqual({ state: cheering, events: [] });
    const almost = run(cheering, WEIGHING.cheer - 0.1);
    expect(almost.events).toEqual([]);
    expect(run(almost.state, 0.2).events).toEqual([{ type: "done", passed: true }]);
    expect(run(played.state, 3).events).toEqual([]);
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const s = begun();
    const later = tickWeigh(s, s.time + 100);
    expect(later.state.played - s.played).toBeCloseTo(0.1, 9);
    expect(later.events).toEqual([]);
    expect(later.state.time).toBe(s.time + 100);
    // A game counts from its own start, whatever the clock read then.
    expect(tickWeigh(startWeigh(1, 7, 500), 500 + STEP).state.played).toBeCloseTo(STEP, 9);
    // And a clock that runs back plays nothing.
    const back = tickWeigh(s, s.time - 1);
    expect(back.state.played).toBe(s.played);
    expect(back.events).toEqual([]);
  });

  it("deals the same loads from the same seed", () => {
    expect(startWeigh(2, 11, 0)).toEqual(startWeigh(2, 11, 0));
    expect(playRound(2, 11).events).toEqual(playRound(2, 11).events);
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => startWeigh(2, seed, 0).weight));
    expect(firsts.size).toBeGreaterThan(1);
  });
});
