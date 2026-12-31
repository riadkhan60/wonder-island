/** Hoop Toss at Lantern Fair: hoops over pegs of 2, 3, 5 and 10 to make a number exactly. */
import { describe, expect, it } from "vitest";
import { createRng, pick, randInt } from "@/game/core/rng";
import { playOut, typesOf, waitOn, waitUntil } from "@/test/fairPlay";
import {
  HOOPS,
  PEGS,
  fewestHoops,
  hoopHelp,
  hoopTotal,
  hoopsFree,
  pressHoops,
  startHoops,
  takeHoop,
  tapHoops,
  tossStop,
  throwHoop,
  tickHoops,
  type HoopEvent,
  type HoopState,
} from "./hoopToss";

const PRESSES = ["left", "right", "up", "down", "go"] as const;
const SEEDS = Array.from({ length: 40 }, (_, i) => 331 * i + 11);

/** What the help would have a child do. */
function helped(state: HoopState) {
  const next = hoopHelp(state);
  if (!next) return { state, events: [] as HoopEvent[] };
  if (next.do === "take") return takeHoop(state);
  return throwHoop(state, next.peg);
}
const play = (state: HoopState, step = 0.1) => playOut(tickHoops, state, hoopsFree, helped, step);
/** A turn that asks for `total`, made with these hoops so far. */
const set = (round: number, total: number, over: readonly number[] = []): HoopState => ({ ...startHoops(round, 3, 0), said: true, total, over });
const thrown = (state: HoopState, pegs: readonly number[]) => {
  let s = state;
  const events: HoopEvent[] = [];
  for (const peg of pegs) {
    const step = throwHoop(s, peg);
    events.push(...step.events);
    const on = waitUntil(tickHoops, step.state, hoopsFree, 3);
    s = on.state;
    events.push(...(on.events as HoopEvent[]));
  }
  return { state: s, events };
};
function turnsOf(round: number, seed: number): HoopState[] {
  const turns: HoopState[] = [];
  let s = startHoops(round, seed, 0);
  for (let i = 0; i < 6000 && s.phase !== "done"; i++) {
    if (s.phase === "play" && turns.length === s.right && s.over.length === 0) turns.push(s);
    s = tickHoops(s, s.time + 0.1).state;
    if (hoopsFree(s) && s.right === turns.length - 1) s = { ...helped({ ...s, lit: true }).state, lit: false };
  }
  return turns;
}

describe("the pegs", () => {
  it("are worth 2, 3, 5 and 10, and a total takes so many hoops at the least", () => {
    expect(PEGS).toEqual([2, 3, 5, 10]);
    expect(hoopTotal([2, 3, 10])).toBe(15);
    expect(fewestHoops(10)).toBe(1);
    expect(fewestHoops(9)).toBe(3);
    expect(fewestHoops(1)).toBeNull();
    expect(fewestHoops(0)).toBe(0);
  });
});

describe.each([1, 2, 3])("round %i of Hoop Toss", (round) => {
  it("starts by saying what to do, once, and ends done and passed by following the help, never over", () => {
    for (const seed of SEEDS) {
      const { state, events } = play(startHoops(round, seed, 0));
      const types = typesOf(events);
      expect(state.phase, `${seed}`).toBe("done");
      expect(state.right).toBe(state.need);
      expect(types[0]).toBe("ask");
      expect((events as HoopEvent[]).filter((e) => e.type === "ask" && e.first)).toHaveLength(1);
      expect(types.filter((t) => t === "right")).toHaveLength(state.need);
      for (const word of ["over", "short", "count", "same", "take", "nudge", "remind"]) expect(types, word).not.toContain(word);
      expect(types.slice(-2)).toEqual(["finish", "done"]);
    }
  });

  it("is the same from the same seed, and not from every other", () => {
    expect(startHoops(round, 5, 0)).toEqual(startHoops(round, 5, 0));
    expect(new Set(SEEDS.map((seed) => turnsOf(round, seed).map((s) => s.total).join())).size).toBeGreaterThan(12);
  });

  it("asks for numbers that take a few hoops and never many, another one each time", () => {
    for (const seed of SEEDS) {
      const turns = turnsOf(round, seed);
      expect(turns).toHaveLength(turns[0].need);
      const totals = turns.map((s) => s.total);
      if (round < 3) expect(new Set(totals).size).toBe(totals.length);
      else for (let i = 0; i < totals.length; i += 2) expect(totals[i + 1]).toBe(totals[i]);
      for (const { total } of turns) {
        const least = fewestHoops(total)!;
        // Ten is one hoop on one peg; with three it is something to think about.
        expect(least).toBeGreaterThanOrEqual(round === 2 && total === 10 ? 1 : 2);
        expect(least).toBeLessThanOrEqual(3);
      }
    }
  });

  it("can be finished after three thousand presses of anything", () => {
    const rng = createRng(round);
    let state = startHoops(round, 77, 0);
    for (let i = 0; i < 3000 && state.phase === "play"; i++) {
      state = (rng() < 0.6 ? pressHoops(state, pick(rng, PRESSES)) : tapHoops(state, randInt(rng, -1, 5))).state;
      state = tickHoops(state, state.time + 0.1).state;
      expect(state.over.length).toBeLessThanOrEqual(HOOPS.most);
      expect(state.pick).toBeGreaterThanOrEqual(0);
      expect(state.pick).toBeLessThan(PEGS.length);
    }
    expect(play(state).state.phase).toBe("done");
  });

  it("helps truly from every state it can be in", () => {
    const rng = createRng(round + 70);
    for (let k = 0; k < 150; k++) {
      const turns = turnsOf(round, k % 12);
      const turn = turns[k % turns.length];
      const pegs = Array.from({ length: randInt(rng, 0, HOOPS.most) }, () => pick(rng, PEGS));
      if (hoopTotal(pegs) === turn.total) continue;
      let state: HoopState = { ...turn, over: pegs, lit: true };
      let steps = 0;
      const right = state.right;
      while (state.right === right && steps < 40) {
        const next = helped(state);
        expect(typesOf(next.events)).not.toContain("nudge");
        state = { ...waitUntil(tickHoops, next.state, (s) => hoopsFree(s) || s.right > right, 3).state, lit: true };
        steps++;
      }
      expect(state.right, `${turn.total} from ${pegs}`).toBe(right + 1);
      // No more hoops taken back than were on, and none thrown for nothing.
      expect(steps).toBeLessThanOrEqual(pegs.length + 4);
    }
  });

  it("says again what to do after a quiet while, and lights the way in time", () => {
    const { at } = waitOn(tickHoops, startHoops(round, 9, 0), 60);
    const reminds = at.filter((e) => e.type === "remind").map((e) => e.at);
    expect(reminds[0]).toBeGreaterThanOrEqual(8);
    expect(reminds[0]).toBeLessThanOrEqual(14);
    expect(reminds.length).toBeGreaterThanOrEqual(4);
    expect(at.filter((e) => e.type === "glow")).toHaveLength(1);
  });

  it("goes the same at any number of frames a second", () => {
    const told = [30, 60, 90, 120, 144].map((fps) => JSON.stringify(play(startHoops(round, 21, 0), 1 / fps).events));
    expect(new Set(told).size).toBe(1);
  });
});

describe("Hoop Toss", () => {
  it("lands every hoop on the peg it is thrown at, counts it once it is on, and is done when the number is made", () => {
    const state = set(1, 10);
    const step = throwHoop(state, 5);
    expect(step.events).toEqual([{ type: "throw", peg: 5 }]);
    expect(step.state.flying).not.toBeNull();
    // Counted when it lands, not before.
    expect(step.state.over).toEqual([]);
    const { state: two, events } = thrown(state, [5, 3]);
    expect(events).toContainEqual({ type: "land", peg: 5, sum: 5, left: 5 });
    expect(events).toContainEqual({ type: "land", peg: 3, sum: 8, left: 2 });
    expect(typesOf(events)).not.toContain("right");
    const { events: last } = thrown(two, [2]);
    expect(last).toContainEqual({ type: "right", pegs: [5, 3, 2], total: 10, right: 1, need: state.need });
  });

  it("asks for one back when it is over, and takes back the last that was thrown", () => {
    const { state, events } = thrown(set(1, 9), [5, 3, 2]);
    expect(events).toContainEqual({ type: "over", sum: 10, by: 1 });
    expect(state).toMatchObject({ over: [5, 3, 2], tries: 1, right: 0 });
    // Nothing more is thrown while it is over: the friend says what to do first.
    expect(throwHoop(state, 2)).toMatchObject({ state: { over: [5, 3, 2], flying: null }, events: [{ type: "nudge", why: "over" }] });
    const back = takeHoop(state);
    expect(back.events).toEqual([{ type: "take", peg: 2, sum: 8 }]);
    expect(back.state.over).toEqual([5, 3]);
    expect(takeHoop(set(1, 9)).events).toEqual([{ type: "nudge", why: "empty" }]);
  });

  it("keeps in mind that a hoop was refused until one is taken back, however often it is tried", () => {
    let { state } = thrown(set(1, 9), [10]);
    expect(state.refused).toBe(false);
    for (let i = 0; i < 5; i++) state = waitOn(tickHoops, throwHoop(state, 5).state, 3).state;
    expect(state).toMatchObject({ refused: true, over: [10] });
    expect(takeHoop(state).state).toMatchObject({ refused: false, over: [] });
    // And a new number begins without it.
    expect(turnsOf(3, 5).map((turn) => turn.refused)).not.toContain(true);
  });

  it("wants just three hoops in the second round, and says so when the number is there with fewer, or three are on and it is not", () => {
    const two = thrown(set(2, 10), [5, 5]);
    expect(two.events).toContainEqual({ type: "count", hoops: 2 });
    expect(two.state).toMatchObject({ right: 0, over: [5, 5] });
    expect(throwHoop(two.state, 2).events).toEqual([{ type: "nudge", why: "there" }]);
    const three = thrown(set(2, 10), [2, 2, 3]);
    expect(three.events).toContainEqual({ type: "short", sum: 7, by: 3 });
    expect(three.state.right).toBe(0);
    // With three on there is no room for a fourth.
    expect(throwHoop(three.state, 3).events).toEqual([{ type: "nudge", why: "three" }]);
    expect(typesOf(thrown(set(2, 10), [5, 3, 2]).events)).toContain("right");
    // Its numbers can all be made with three.
    for (const seed of SEEDS) {
      for (const { total } of turnsOf(2, seed)) expect(PEGS.some((a) => PEGS.some((b) => PEGS.some((c) => a + b + c === total)))).toBe(true);
    }
  });

  it("tells what keeps another hoop from being tossed, just when one that is tossed is not taken", () => {
    const rng = createRng(4);
    const seen = new Set<string | null>();
    for (let i = 0; i < 600; i++) {
      const state = set(randInt(rng, 1, 3), randInt(rng, 4, 20), Array.from({ length: randInt(rng, 0, 4) }, () => pick(rng, PEGS)));
      const why = tossStop(state);
      seen.add(why);
      const { events } = throwHoop(state, pick(rng, PEGS));
      expect(events).toEqual(why === null ? [expect.objectContaining({ type: "throw" })] : [{ type: "nudge", why }]);
      if (why !== null) expect(hoopHelp({ ...state, lit: true })).toEqual({ do: "take" });
    }
    expect([...seen].sort()).toEqual([null, "over", "there", "three"].sort());
  });

  it("wants the same number another way in the last round: other pegs, not the same in another order", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const [first, second] = turnsOf(3, seed);
      expect(first.before).toBeNull();
      expect(second.before).not.toBeNull();
      expect(hoopTotal(second.before!)).toBe(second.total);
      const again = thrown(second, [...second.before!].reverse());
      expect(again.events).toContainEqual({ type: "same", pegs: [...second.before!].reverse() });
      expect(again.state).toMatchObject({ right: second.right, tries: 1 });
      // Taking one off again is always the way on from there.
      expect(hoopHelp({ ...again.state, lit: true })).toEqual({ do: "take" });
    }
  });

  it("has at least two ways to every number of the last round, whichever way it was made first", () => {
    for (const seed of SEEDS) {
      for (const { total } of turnsOf(3, seed)) {
        const ways = new Set<string>();
        const add = (pegs: number[], least: number) => {
          const sum = hoopTotal(pegs);
          if (sum === total) ways.add(pegs.join());
          if (sum < total && pegs.length < HOOPS.most) for (const peg of PEGS) if (peg >= least) add([...pegs, peg], peg);
        };
        add([], 0);
        expect(ways.size, `${total}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("goes by the buttons and by touch: along the pegs, a throw, and one back", () => {
    let state = set(1, 12);
    expect(pressHoops(state, "left").state.pick).toBe(0);
    state = pressHoops(pressHoops(state, "right").state, "right").state;
    expect(state.pick).toBe(2);
    expect(pressHoops(state, "go").events).toEqual([{ type: "throw", peg: 5 }]);
    expect(pressHoops(set(1, 12, [5]), "down").events).toEqual([{ type: "take", peg: 5, sum: 0 }]);
    expect(tapHoops(set(1, 12), 3).events).toEqual([{ type: "throw", peg: 10 }]);
    expect(tapHoops(set(1, 12), 3).state.pick).toBe(3);
    expect(tapHoops(set(1, 12), 4).events).toEqual([]);
    // After a throw the same peg stays picked out.
    const landed = waitUntil(tickHoops, pressHoops(state, "go").state, hoopsFree, 3).state;
    expect(landed.pick).toBe(2);
  });

  it("does nothing while a hoop flies, and it does not fly long", () => {
    const { state } = throwHoop(set(1, 12), 5);
    for (const press of PRESSES) expect(pressHoops(state, press)).toEqual({ state, events: [] });
    expect(tapHoops(state, 1)).toEqual({ state, events: [] });
    expect(hoopHelp({ ...state, lit: true })).toBeNull();
    expect(HOOPS.flight).toBeLessThan(1.2);
    expect(hoopsFree(waitOn(tickHoops, state, HOOPS.flight + 0.2).state)).toBe(true);
  });

  it("can hold as many hoops as any number could want", () => {
    // Twos all the way: the longest way there is to the biggest number, or one hoop over it.
    let most = 0;
    for (const round of [1, 3]) for (const seed of SEEDS) for (const { total } of turnsOf(round, seed)) most = Math.max(most, Math.ceil(total / 2));
    expect(HOOPS.most).toBeGreaterThanOrEqual(most);
  });

  it("does not give the answer away by where things stand", () => {
    // The first hoop of the shortest way is at every peg often enough, and the numbers are spread.
    const pegs: Record<number, number> = {};
    const totals: Record<number, number> = {};
    for (let seed = 0; seed < 400; seed++) {
      const { total } = startHoops(1, seed, 0);
      totals[total] = (totals[total] ?? 0) + 1;
      for (const peg of PEGS) if (fewestHoops(total - peg) === fewestHoops(total)! - 1) pegs[peg] = (pegs[peg] ?? 0) + 1;
    }
    expect(Object.keys(totals).length).toBeGreaterThanOrEqual(6);
    for (const n of Object.values(totals)) expect(n).toBeLessThan(400 / 4);
    for (const peg of PEGS) expect(pegs[peg], `${peg}`).toBeGreaterThan(100);
  });
});
