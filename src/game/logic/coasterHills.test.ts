/** Build the Coaster at Lantern Fair: hills that a car has to get over, in the order that lets it. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { playOut, typesOf, waitOn, waitUntil } from "@/test/fairPlay";
import {
  COASTER,
  carAt,
  coasterFree,
  coasterHelp,
  hillShown,
  goLeft,
  lowestStart,
  pressCoaster,
  rideOf,
  startCoaster,
  tapCoaster,
  tickCoaster,
  tooTall,
  trackAt,
  type CoasterEvent,
  type CoasterState,
} from "./coasterHills";
import { FAIR } from "./fairGame";
import { QUAY } from "./quayGame";

const PRESSES = ["left", "right", "up", "down", "go"] as const;
const SEEDS = Array.from({ length: 40 }, (_, i) => 613 * i + 5);

/** What the help would have a child press, one press at a time. */
function helped(state: CoasterState) {
  const next = coasterHelp(state);
  if (!next) return { state, events: [] as CoasterEvent[] };
  if (next.do === "up" || next.do === "down") return pressCoaster(state, next.do);
  if (next.do === "drop") return pressCoaster(state, "go");
  const to = next.do === "send" ? 0 : next.do === "lift" ? next.at : next.to;
  if (state.pick !== to) return pressCoaster(state, state.pick < to ? "right" : "left");
  return pressCoaster(state, "go");
}
const play = (state: CoasterState, step = 0.1) => playOut(tickCoaster, state, coasterFree, helped, step);
/** One turn with these hills, all of them standing as given. */
const set = (round: number, hills: number[], start: number = COASTER.start): CoasterState => ({ ...startCoaster(round, 3, 0), said: true, hills, start });
const sent = (state: CoasterState) => waitUntil(tickCoaster, pressCoaster({ ...state, pick: 0 }, "go").state, (s) => !s.car || s.phase === "rest");

describe("what a car can get over", () => {
  it("is every hill no higher than what the car has left, one step less for each hill on the way", () => {
    expect(goLeft(8, 1)).toBe(7);
    expect(goLeft(8, 3)).toBe(5);
    expect(tooTall(8, [7, 6, 5])).toBeNull();
    expect(tooTall(8, [6, 7, 5])).toBe(2);
    expect(tooTall(8, [5, 6, 7])).toBe(3);
    expect(tooTall(7, [7, 1])).toBe(1);
    expect(lowestStart([3, 5, 2])).toBe(7);
    expect(lowestStart([5, 2, 4])).toBe(7);
  });

  it("looks like what it is: the track is as high as each hill, and the car never higher than what it has left", () => {
    const rng = createRng(4);
    for (let k = 0; k < 60; k++) {
      const hills = Array.from({ length: randInt(rng, 3, 5) }, () => randInt(rng, 1, 7));
      const start = randInt(rng, 6, 10);
      hills.forEach((h, i) => expect(trackAt(start, hills, i + 1)).toBeCloseTo(h, 6));
      expect(trackAt(start, hills, 0)).toBeCloseTo(start, 6);
      expect(trackAt(start, hills, 1.5)).toBeCloseTo(0, 6);
      expect(trackAt(start, hills, hills.length + 1)).toBe(0);
      const ride = rideOf(start, hills);
      const stop = tooTall(start, hills);
      let highest = 0;
      let before = 0;
      for (let t = 0; t <= ride.total + 0.5; t += 1 / 60) {
        const u = carAt(ride, t);
        // It runs without a jump, and only ever turns back at a hill that is too tall.
        expect(Math.abs(u - before)).toBeLessThan(0.06);
        if (stop === null) expect(u).toBeGreaterThanOrEqual(before - 1e-9);
        else expect(u).toBeLessThan(stop);
        before = u;
        if (stop !== null && u > stop - 0.5) highest = Math.max(highest, trackAt(start, hills, u));
      }
      if (stop === null) expect(before).toBeCloseTo(hills.length + 1, 3);
      else {
        // It got just as high as the number it is told, and rests in the dip before the hill.
        expect(highest).toBeCloseTo(goLeft(start, stop), 1);
        expect(before).toBeCloseTo(stop - 0.5, 1);
      }
    }
  });

  it("takes a few seconds and never long, with a gentler run once Milo is on board", () => {
    for (const hills of [[7, 6, 5], [7, 6, 5, 4, 3], [4, 6, 5, 6], [1, 1, 1]]) {
      const start = lowestStart(hills);
      expect(rideOf(start, hills).total).toBeGreaterThan(3);
      expect(rideOf(start, hills).total).toBeLessThan(12);
      const ride = rideOf(start, hills, true);
      expect(ride.total).toBeGreaterThan(rideOf(start, hills).total);
      expect(ride.total).toBeLessThan(18);
      for (let t = 0; t < ride.total; t += 0.05) {
        const [a, b] = [carAt(ride, t), carAt(ride, t + 0.05)];
        const metres = Math.hypot((b - a) * COASTER.pitch, (trackAt(start, hills, b) - trackAt(start, hills, a)) * COASTER.step);
        expect(metres / 0.05).toBeLessThan(5);
      }
    }
  });
});

describe.each([1, 2, 3])("round %i of Build the Coaster", (round) => {
  it("starts by saying what to do, once, and ends done and passed by following the help, never told of a hill too tall", () => {
    for (const seed of SEEDS) {
      const { state, events } = play(startCoaster(round, seed, 0));
      const types = typesOf(events);
      expect(state.phase, `${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      expect(types[0]).toBe("ask");
      expect((events as CoasterEvent[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
      expect(types.filter((t) => t === "right")).toHaveLength(state.need);
      for (const word of ["short", "spare", "nudge", "remind"]) expect(types, word).not.toContain(word);
      expect(types.filter((t) => t === "finish")).toHaveLength(1);
      expect(types[types.length - 1]).toBe("done");
      // The round is won before Milo gets on, and he rides what was built.
      expect(types.indexOf("ride")).toBe(types.indexOf("finish") + 1);
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    expect(startCoaster(round, 5, 0)).toEqual(startCoaster(round, 5, 0));
    expect(new Set(SEEDS.map((seed) => startCoaster(round, seed, 0).hills.join())).size).toBeGreaterThan(12);
  });

  it("never stands finished at the start of a turn, can always be done, and is never the same twice in a round", () => {
    for (let seed = 0; seed < 160; seed++) {
      let state = startCoaster(round, seed, 0);
      const seen: string[] = [];
      for (let turn = 0; turn < state.need; turn++) {
        const key = round === 3 ? `${lowestStart(state.hills)}` : [...state.hills].sort().join();
        expect(seen, `${seed}`).not.toContain(key);
        seen.push(key);
        if (round < 3) {
          expect(state.hills).toHaveLength(round === 1 ? 3 : 5);
          expect(new Set(state.hills).size).toBe(state.hills.length);
          expect(tooTall(state.start, state.hills)).not.toBeNull();
          expect(tooTall(state.start, [...state.hills].sort((a, b) => b - a))).toBeNull();
        } else {
          const lowest = lowestStart(state.hills);
          expect(state.start).not.toBe(lowest);
          expect(lowest).toBeGreaterThanOrEqual(COASTER.lowest);
          expect(lowest).toBeLessThanOrEqual(COASTER.highest);
        }
        const done = playUntilTurn(state, turn + 1);
        if (!done) break;
        state = done;
      }
    }
  });

  it("can be finished after three thousand presses of anything", () => {
    const rng = createRng(round);
    let state = startCoaster(round, 77, 0);
    for (let i = 0; i < 3000 && state.phase === "play"; i++) {
      state = (rng() < 0.6 ? pressCoaster(state, pick(rng, PRESSES)) : tapCoaster(state, randInt(rng, -1, 7))).state;
      state = tickCoaster(state, state.time + 0.1).state;
      expect(state.hills.length).toBe(round === 1 ? 3 : round === 2 ? 5 : 4);
      expect(state.start).toBeGreaterThanOrEqual(round === 3 ? COASTER.lowest : COASTER.start);
      expect(state.start).toBeLessThanOrEqual(round === 3 ? COASTER.highest : COASTER.start);
      expect(state.pick).toBeGreaterThanOrEqual(0);
      expect(state.pick).toBeLessThanOrEqual(state.hills.length);
    }
    expect(play(state).state.phase).toBe("done");
  });

  it("helps truly from every state it can be in: each step lit brings the car nearer over the last hill", () => {
    const rng = createRng(round + 40);
    for (let k = 0; k < 120; k++) {
      let state = startCoaster(round, k, 0);
      state = tickCoaster(state, 0.1).state;
      for (let i = 0; i < randInt(rng, 0, 30); i++) {
        const press = pick(rng, PRESSES);
        // Without sending the car, so that every muddle of hills is met with the help lit.
        if (press === "go" && state.pick === 0 && !state.held) continue;
        if (round === 3 && press === "go") continue;
        state = pressCoaster(state, press).state;
      }
      state = { ...state, lit: true };
      let steps = 0;
      while (!state.car && steps < 60) {
        expect(coasterHelp(state)).not.toBeNull();
        const next = helped(state);
        expect(typesOf(next.events)).not.toContain("nudge");
        state = { ...next.state, lit: true };
        steps++;
      }
      expect(steps).toBeLessThan(60);
      expect(state.car!.ride.stop).toBeNull();
      if (round === 3) expect(state.start).toBe(lowestStart(state.hills));
    }
  });

  it("says again what to do after a quiet while, and after the next, and lights the way in time", () => {
    const { at } = waitOn(tickCoaster, startCoaster(round, 9, 0), 60);
    const reminds = at.filter((e) => e.type === "remind").map((e) => e.at);
    expect(reminds[0]).toBeGreaterThanOrEqual(8);
    expect(reminds[0]).toBeLessThanOrEqual(14);
    for (let i = 1; i < reminds.length; i++) expect(reminds[i] - reminds[i - 1]).toBeLessThanOrEqual(14);
    expect(reminds.length).toBeGreaterThanOrEqual(4);
    expect(at.filter((e) => e.type === "glow")).toHaveLength(1);
    // Not while the car is on its way, though, however long that takes.
    const rolling = pressCoaster({ ...set(1, [6, 7, 5]), pick: 0, since: 0, played: FAIR.remindAfter - 0.1 }, "go").state;
    expect(typesOf(waitOn(tickCoaster, rolling, rolling.car!.ride.total - 0.2).events)).not.toContain("remind");
  });

  it("goes the same at any number of frames a second", () => {
    const told = [30, 60, 90, 120, 144].map((fps) => {
      const { state, events } = play(startCoaster(round, 21, 0), 1 / fps);
      expect(state.phase).toBe("done");
      return JSON.stringify(events);
    });
    expect(new Set(told).size).toBe(1);
  });
});

/** Plays on until so many turns are done and the next is in front of the child; null when there is no next. */
function playUntilTurn(state: CoasterState, turns: number): CoasterState | null {
  let s = state;
  for (let i = 0; i < 4000; i++) {
    s = tickCoaster(s, s.time + 0.1).state;
    if (s.phase === "finish" || s.phase === "done") return null;
    if (s.right === turns && s.phase === "play") return s;
    if (coasterFree(s)) s = { ...helped({ ...s, lit: true }).state, lit: false };
  }
  throw new Error("this turn is never done");
}

describe("Build the Coaster", () => {
  it("lets a hill be picked up, carried along and put down, by the buttons and by touch", () => {
    let state = { ...set(1, [2, 7, 4]), pick: 2 };
    let step = pressCoaster(state, "go");
    expect(step.state.held).toBe(true);
    expect(step.events).toEqual([{ type: "lift", height: 7, at: 2 }]);
    step = pressCoaster(step.state, "left");
    expect(step.state.hills).toEqual([7, 2, 4]);
    expect(step.state.pick).toBe(1);
    expect(step.events).toEqual([{ type: "swap", height: 7, at: 1 }]);
    // There is no going past the front with it.
    expect(pressCoaster(step.state, "left").events).toEqual([{ type: "nudge", why: "end" }]);
    expect(pressCoaster(step.state, "left").state.hills).toEqual([7, 2, 4]);
    step = pressCoaster(step.state, "go");
    expect(step.state.held).toBe(false);
    expect(step.events).toEqual([{ type: "drop", height: 7, at: 1 }]);
    // By touch: the hill, and then the place it goes to; the others move up.
    state = set(2, [3, 7, 6, 5, 4]);
    state = tapCoaster(state, 1).state;
    expect(state.held).toBe(true);
    step = tapCoaster(state, 5);
    expect(step.state.hills).toEqual([7, 6, 5, 4, 3]);
    expect(step.state.held).toBe(false);
    expect(step.events[step.events.length - 1]).toEqual({ type: "drop", height: 3, at: 5 });
    // Tapped again, it is put down where it was.
    expect(tapCoaster(tapCoaster(set(1, [2, 7, 4]), 3).state, 3).state).toMatchObject({ hills: [2, 7, 4], held: false });
    // The car goes when it is tapped, whatever is being held.
    expect(tapCoaster(tapCoaster(set(1, [2, 7, 4]), 3).state, 0).state).toMatchObject({ held: false, car: { ride: { stop: 2 } } });
  });

  it("tells which hill was too tall and how high the car got, and takes nothing away", () => {
    const before = set(1, [2, 7, 4]);
    const { state, events } = sent(before);
    expect(events).toContainEqual({ type: "over", hill: 1, of: 3 });
    expect(events).toContainEqual({ type: "short", hill: 2, height: 7, reach: 6 });
    expect(typesOf(events)).not.toContain("right");
    expect(state).toMatchObject({ hills: [2, 7, 4], right: 0, tries: 1, car: null, phase: "play", held: false });
  });

  it("has more than one right order when the hills allow it", () => {
    for (const hills of [[7, 5, 4], [7, 4, 5]]) expect(typesOf(sent(set(1, hills)).events)).toContain("right");
  });

  it("asks for a lower start when there is height to spare, and tells by how much nothing", () => {
    const hills = [3, 5, 2, 1];
    const spare = sent(set(3, hills, 9));
    expect(spare.events).toContainEqual({ type: "spare", start: 9 });
    expect(spare.state).toMatchObject({ right: 0, tries: 1, car: null, phase: "play" });
    expect(typesOf(sent(set(3, hills, 7)).events)).toContain("right");
    expect(sent(set(3, hills, 6)).events).toContainEqual({ type: "short", hill: 2, height: 5, reach: 4 });
  });

  it("lifts and lowers the start within its rungs, and leaves the hills standing in the last round", () => {
    let state = set(3, [3, 5, 2, 1], COASTER.highest);
    expect(pressCoaster(state, "up").events).toEqual([{ type: "nudge", why: "top" }]);
    expect(pressCoaster(state, "down").events).toEqual([{ type: "start", start: COASTER.highest - 1 }]);
    expect(pressCoaster(state, "right").events).toEqual(pressCoaster(state, "up").events);
    state = { ...state, start: COASTER.lowest };
    expect(pressCoaster(state, "down").events).toEqual([{ type: "nudge", why: "bottom" }]);
    expect(tapCoaster(state, 2).state.held).toBe(false);
    expect(tapCoaster(state, 0).state.car).not.toBeNull();
  });

  it("lights the hill to begin with after one run that did not come out, and the start after two", () => {
    for (const round of [1, 2]) {
      const once = sent(set(round, [2, 7, 4]));
      expect(once.state.lit, `round ${round}`).toBe(true);
      expect(typesOf(once.events).filter((t) => t === "glow")).toHaveLength(1);
      expect(coasterHelp(once.state)).toEqual({ do: "lift", at: 2 });
    }
    const once = sent(set(3, [2, 7, 4], 6));
    expect(once.state.lit).toBe(false);
    expect(sent(once.state).state.lit).toBe(true);
    expect(QUAY.litAfter).toBe(2);
  });

  it("lifts and settles the hills one after another as a round begins, where they can be moved, until something is pressed", () => {
    for (const round of [1, 2, 3]) {
      const begun = startCoaster(round, 3, 0);
      const { events } = waitOn(tickCoaster, begun, 8);
      const shown = (events as CoasterEvent[]).filter((e) => e.type === "show");
      expect(shown, `round ${round}`).toEqual(round === 3 ? [] : begun.hills.map((height, i) => ({ type: "show", height, at: i + 1 })));
    }
    const at = (played: number): CoasterState => ({ ...set(1, [2, 7, 4]), played });
    const middle = (hill: number) => COASTER.showAfter + (hill - 0.5) * COASTER.show;
    for (const hill of [1, 2, 3]) expect([1, 2, 3].map((other) => hillShown(at(middle(hill)), other))).toEqual([1, 2, 3].map((other) => (other === hill ? 1 : 0)));
    expect(hillShown({ ...at(middle(2)), since: 1 }, 2)).toBe(0);
    expect(hillShown({ ...at(middle(2)), right: 1 }, 2)).toBe(0);
  });

  it("does nothing hard while the car is rolling: a press waits, and nothing changes under the car", () => {
    const rolling = pressCoaster({ ...set(2, [3, 7, 6, 5, 4]), pick: 0 }, "go").state;
    for (const press of PRESSES) {
      expect(pressCoaster(rolling, press).state.hills).toBe(rolling.hills);
      expect(pressCoaster(rolling, press).events).toEqual([]);
    }
    expect(tapCoaster(rolling, 2).state).toEqual(rolling);
    expect(coasterHelp({ ...rolling, lit: true })).toBeNull();
  });

  it("lets Milo ride what he built once the round is won, and get off at any moment", () => {
    const state = playUntilWon(startCoaster(1, 8, 0));
    expect(state.riding).toBe(true);
    expect(state.phase).toBe("finish");
    // To the very end, and then the cheer.
    const whole = waitUntil(tickCoaster, state, (s) => s.phase === "done");
    expect(typesOf(whole.events).filter((t) => t === "done")).toHaveLength(1);
    expect(whole.state.played - state.played).toBeGreaterThan(state.car!.ride.total);
    // Or off at once, by any button or a touch.
    for (const press of PRESSES) {
      const off = pressCoaster(state, press);
      expect(off.state.riding).toBe(false);
      expect(off.events).toEqual([{ type: "off" }]);
      const on = waitUntil(tickCoaster, off.state, (s) => s.phase === "done");
      expect(on.state.played - off.state.played).toBeLessThan(3);
    }
    expect(tapCoaster(state, 1).state.riding).toBe(false);
  });

  it("does not give the answer away by where things stand", () => {
    const tallest = [0, 0, 0, 0, 0];
    const lowest: Record<number, number> = {};
    let above = 0;
    for (let seed = 0; seed < 400; seed++) {
      const { hills } = startCoaster(2, seed, 0);
      tallest[hills.indexOf(Math.max(...hills))]++;
      const last = startCoaster(3, seed, 0);
      const need = lowestStart(last.hills);
      lowest[need] = (lowest[need] ?? 0) + 1;
      if (last.start > need) above++;
    }
    // Now and then it is in its place already, and has only to be left alone.
    expect(tallest[0]).toBeGreaterThan(15);
    for (const count of tallest.slice(1)) expect(count).toBeGreaterThan(65);
    expect(Object.keys(lowest)).toHaveLength(COASTER.highest - COASTER.lowest + 1);
    for (const count of Object.values(lowest)) expect(count).toBeGreaterThan(400 / 6 / 2);
    expect(above).toBeGreaterThan(130);
    expect(above).toBeLessThan(270);
  });

  it("does not come out by the tallest hill alone in the last round: often a lower one further on asks for more", () => {
    let other = 0;
    for (let seed = 0; seed < 400; seed++) {
      const { hills } = startCoaster(3, seed, 0);
      const need = lowestStart(hills);
      const at = hills.findIndex((h, i) => h + i + 1 === need);
      if (hills[at] < Math.max(...hills)) other++;
    }
    expect(other).toBeGreaterThan(150);
  });

  it("takes more than one hill moved to come out in the second round", () => {
    for (let seed = 0; seed < 200; seed++) {
      const { hills, start } = startCoaster(2, seed, 0);
      hills.forEach((height, from) => {
        const others = hills.filter((_, i) => i !== from);
        for (let to = 0; to < hills.length; to++) expect(tooTall(start, [...others.slice(0, to), height, ...others.slice(to)]), `${seed}`).not.toBeNull();
      });
    }
  });

  it("asks the first time for the tallest alone, and then for the next as well", () => {
    for (const seed of SEEDS) {
      const first = startCoaster(1, seed, 0);
      const [a, b] = first.hills.filter((h) => h !== 7);
      expect(tooTall(COASTER.start, [7, a, b])).toBeNull();
      expect(tooTall(COASTER.start, [7, b, a])).toBeNull();
      const second = playUntilTurn(first, 1)!;
      expect(second.hills).toContain(7);
      expect(second.hills).toContain(6);
    }
  });
});

/** Plays until the last turn is won. */
function playUntilWon(state: CoasterState): CoasterState {
  let s = state;
  for (let i = 0; i < 4000 && s.phase !== "finish"; i++) {
    s = tickCoaster(s, s.time + 0.1).state;
    if (coasterFree(s)) s = { ...helped({ ...s, lit: true }).state, lit: false };
  }
  return s;
}
