import { describe, expect, it } from "vitest";
import {
  ROLLING,
  barrelAt,
  pressRoll,
  rollDistance,
  rollGlow,
  rollResult,
  startRoll,
  tickRoll,
  type RollEvent,
  type RollPress,
  type RollState,
} from "./rampRoll";

const FPS = 60;
const STEP = 1 / FPS;

interface Played {
  state: RollState;
  events: RollEvent[];
}

/** Lets the game run on, a frame at a time. */
function run(from: RollState, seconds: number): Played {
  let state = from;
  const events: RollEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickRoll(state, from.time + frame * STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

const of = <T extends RollEvent["type"]>(events: readonly RollEvent[], type: T) =>
  events.filter((event): event is Extract<RollEvent, { type: T }> => event.type === type);

/** A game that has just begun: the first target asked for, and nothing pressed. */
const begun = (round = 1, seed = 7): RollState => tickRoll(startRoll(round, seed, 0), STEP).state;

/** Higher or Lower pressed until the ramp stands at `notch`. */
function setTo(from: RollState, notch: number): RollState {
  let state = from;
  for (let presses = 0; state.notch !== notch; presses++) {
    if (presses > 5) throw new Error("the ramp never reaches that notch");
    state = pressRoll(state, state.notch < notch ? "up" : "down").state;
  }
  return state;
}

/** Let go, and the barrel left to roll until it stops. */
function letGo(from: RollState): Played {
  const go = pressRoll(from, "go");
  let state = go.state;
  const events = [...go.events];
  for (let frame = 0; !events.some((event) => event.type === "stop"); frame++) {
    if (frame > 10 * FPS) throw new Error("the barrel never stops");
    const tick = tickRoll(state, state.time + STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** One barrel rolled from `notch`: the ramp set, let go, and the barrel stopped. */
const rollFrom = (state: RollState, notch: number) => letGo(setTo(state, notch));

/** The barrel left to rest where it stopped and come back up to the top of the ramp. */
const comeBack = (state: RollState) => run(state, ROLLING.rest + ROLLING.back + 0.05);

/** Where the barrel is, frame by frame, from the moment it is let go until it stops. */
function path(from: RollState): number[] {
  let state = pressRoll(from, "go").state;
  const along = [barrelAt(state).along];
  for (let frame = 0; state.phase === "roll"; frame++) {
    if (frame > 10 * FPS) throw new Error("the barrel never stops");
    state = tickRoll(state, state.time + STEP).state;
    along.push(barrelAt(state).along);
  }
  return along;
}

/** How far the barrel went in each frame. */
const paces = (along: readonly number[]) => along.slice(1).map((at, i) => at - along[i]);

/** A whole round: every target hit, the barrel back after each, and then, unless told not to wait for it, the cheer. */
function playRound(round: number, seed: number, cheer = true): Played {
  const first = tickRoll(startRoll(round, seed, 0), STEP);
  let state = first.state;
  const events: RollEvent[] = [...first.events];
  for (let targets = 0; state.phase !== "finish"; targets++) {
    if (targets > ROLLING.targets) throw new Error("the round never ends");
    const rolled = rollFrom(state, state.target);
    state = rolled.state;
    events.push(...rolled.events);
    if (state.phase === "finish") break;
    const back = comeBack(state);
    state = back.state;
    events.push(...back.events);
  }
  if (!cheer) return { state, events };
  const cheered = run(state, ROLLING.cheer + 0.1);
  return { state: cheered.state, events: [...events, ...cheered.events] };
}

/** The first seed that passes the check. */
function seedWhere(check: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 200; seed++) if (check(seed)) return seed;
  throw new Error("no seed found");
}

/** A first-round game whose first target is the top notch, so lower notches fall short. */
const farFirst = () => begun(1, seedWhere((seed) => startRoll(1, seed, 0).target === 3));

/** A second-round game whose first target is the middle notch or nearer, so the top notch rolls long. */
const nearFirst = () => begun(2, seedWhere((seed) => startRoll(2, seed, 0).target <= 3));

describe("Ramp Roll", () => {
  it("starts with the ramp at its lowest notch and asks for the first target once", () => {
    const start = startRoll(1, 7, 0);
    expect(start.phase).toBe("set");
    expect(start.notch).toBe(1);
    expect(start.rolled).toBe(0);
    expect(start.asked).toEqual([start.target]);
    expect(rollResult(start)).toEqual({ right: 0, need: 3, passed: false });
    expect(barrelAt(start)).toEqual({ along: -ROLLING.ramp, turn: 0 });
    const first = tickRoll(start, STEP);
    expect(first.events).toEqual([{ type: "ask", target: start.target, first: true }]);
    expect(tickRoll(first.state, 2 * STEP).events).toEqual([]);
    // A round there is none of is played as the nearest there is.
    expect(startRoll(0, 7, 0).round).toBe(1);
    expect(startRoll(9, 7, 0).round).toBe(3);
  });

  it("rolls the barrel one step further for every notch higher", () => {
    expect(rollDistance(1)).toBe(ROLLING.first);
    for (let notch = 1; notch < 5; notch++) expect(rollDistance(notch + 1) - rollDistance(notch)).toBe(ROLLING.step);
    // Let go from every notch of the second round, the barrel stops a step further each time.
    const s = begun(2, 7);
    const stops = [1, 2, 3, 4, 5].map((notch) => rollFrom(s, notch).state);
    expect(stops.map((state) => barrelAt(state).along)).toEqual([1, 2, 3, 4, 5].map(rollDistance));
    expect(stops.map((state) => state.rolled)).toEqual([1, 2, 3, 4, 5]);
  });

  it("rolls down the ramp gathering speed, then slows along the ground to a gentle stop", () => {
    const s = setTo(begun(2, 7), 3);
    expect(pressRoll(s, "go").events).toEqual([{ type: "roll", notch: 3 }]);
    const along = path(s);
    expect(along[0]).toBe(-ROLLING.ramp);
    expect(along[along.length - 1]).toBe(rollDistance(3));
    // Faster every frame down to the foot of the ramp, and slower every frame after it.
    const pace = paces(along);
    const fastest = pace.indexOf(Math.max(...pace));
    expect(along[fastest]).toBeLessThan(0.5);
    expect(along[fastest + 1]).toBeGreaterThan(-0.5);
    for (let i = 1; i < pace.length; i++) {
      if (i <= fastest) expect(pace[i]).toBeGreaterThan(pace[i - 1]);
      else expect(pace[i]).toBeLessThan(pace[i - 1]);
    }
    // The barrel turns as far as it rolls.
    let state = pressRoll(s, "go").state;
    for (let frame = 0; frame < 90; frame++) {
      state = tickRoll(state, state.time + STEP).state;
      const at = barrelAt(state);
      expect(at.turn).toBeCloseTo(at.along + ROLLING.ramp, 9);
    }
    // From the lowest notch it leaves the ramp at the game's speed, and faster from every notch higher;
    // and no roll keeps a child waiting more than four seconds.
    const r = begun(2, 7);
    const fastests = [1, 2, 3, 4, 5].map((notch) => Math.max(...paces(path(setTo(r, notch)))) / STEP);
    expect(Math.abs(fastests[0] - ROLLING.speed)).toBeLessThan(0.15);
    for (let i = 1; i < 5; i++) expect(fastests[i]).toBeGreaterThan(fastests[i - 1]);
    expect(path(setTo(r, 5)).length - 1).toBeLessThanOrEqual(4 * FPS);
  });

  it("stops the barrel in the cart when the notch matches the target", () => {
    const s = begun(1, 7);
    const hit = rollFrom(s, s.target);
    expect(hit.events.slice(-2)).toEqual([
      { type: "stop", hit: true, short: false, by: 0 },
      { type: "hit", right: 1, need: 3 },
    ]);
    expect(barrelAt(hit.state).along).toBe(rollDistance(s.target));
    expect(hit.state.phase).toBe("back");
    expect(hit.state.right).toBe(1);
  });

  it("says short or long by how many notches, and brings the barrel back to the top", () => {
    const s = farFirst();
    const short = rollFrom(s, 1);
    expect(of(short.events, "stop")).toEqual([{ type: "stop", hit: false, short: true, by: 2 }]);
    expect(of(short.events, "hit")).toEqual([]);
    expect(short.state.misses).toBe(1);
    expect(barrelAt(short.state).along).toBe(rollDistance(1));
    // It rests where it stopped a moment, then comes back up to the top of the ramp, and never past it.
    const resting = run(short.state, ROLLING.rest - 0.1);
    expect(resting.events).toEqual([]);
    expect(barrelAt(resting.state).along).toBe(rollDistance(1));
    let state = resting.state;
    const way = [barrelAt(state).along];
    for (let frame = 0; state.phase === "back"; frame++) {
      if (frame > 3 * FPS) throw new Error("the barrel never comes back");
      state = tickRoll(state, state.time + STEP).state;
      way.push(barrelAt(state).along);
    }
    expect(paces(way).every((pace) => pace <= 0)).toBe(true);
    expect(Math.min(...way)).toBe(-ROLLING.ramp);
    expect(barrelAt(state)).toEqual({ along: -ROLLING.ramp, turn: 0 });
    expect(state.phase).toBe("set");
    expect(run(short.state, ROLLING.rest + ROLLING.back - 0.1).state.phase).toBe("back");
    // Let go from the top notch at a nearer cart, it rolls long.
    const near = nearFirst();
    const long = rollFrom(near, 5);
    expect(of(long.events, "stop")).toEqual([{ type: "stop", hit: false, short: false, by: 5 - near.target }]);
  });

  it("keeps the notch the child chose when the barrel comes back", () => {
    const s = farFirst();
    const missed = comeBack(rollFrom(s, 2).state);
    expect(missed.events).toEqual([]);
    expect(missed.state.phase).toBe("set");
    expect(missed.state.notch).toBe(2);
    expect(missed.state.target).toBe(3);
    // After a hit, the ramp stays where it was while the next target is asked.
    const hit = comeBack(rollFrom(missed.state, 3).state);
    expect(hit.state.phase).toBe("set");
    expect(hit.state.notch).toBe(3);
    expect(hit.events).toEqual([{ type: "ask", target: hit.state.target, first: false }]);
    expect(hit.state.target).not.toBe(3);
    expect(hit.state.asked).toEqual([3, hit.state.target]);
    expect(hit.state.misses).toBe(0);
  });

  it("moves the ramp one notch a press, from one to the round's top notch, with a gentle nudge at either end", () => {
    const s = begun(1, 7);
    const bottom = pressRoll(s, "down");
    expect(bottom.events).toEqual([{ type: "nudge", why: "bottom" }]);
    expect(bottom.state.notch).toBe(1);
    let state = s;
    for (let notch = 2; notch <= 3; notch++) {
      const up = pressRoll(state, "up");
      expect(up.events).toEqual([{ type: "set", notch }]);
      state = up.state;
    }
    const top = pressRoll(state, "up");
    expect(top.events).toEqual([{ type: "nudge", why: "top" }]);
    expect(top.state.notch).toBe(3);
    expect(pressRoll(top.state, "down").events).toEqual([{ type: "set", notch: 2 }]);
    // Five notches from the second round on.
    const five = setTo(begun(2, 7), 5);
    expect(pressRoll(five, "up").events).toEqual([{ type: "nudge", why: "top" }]);
    expect(setTo(begun(3, 7), 5).notch).toBe(5);
  });

  it("ignores presses while the barrel is rolling or coming back", () => {
    const s = farFirst();
    const go = pressRoll(s, "go");
    for (const press of ["up", "down", "go"] as RollPress[]) {
      expect(pressRoll(go.state, press)).toEqual({ state: go.state, events: [] });
    }
    const rolling = run(go.state, 1).state;
    expect(rolling.phase).toBe("roll");
    expect(pressRoll(rolling, "up")).toEqual({ state: rolling, events: [] });
    const stopped = letGo(s).state;
    expect(stopped.phase).toBe("back");
    expect(pressRoll(stopped, "down")).toEqual({ state: stopped, events: [] });
    const coming = run(stopped, ROLLING.rest + ROLLING.back / 2).state;
    expect(coming.phase).toBe("back");
    expect(pressRoll(coming, "go")).toEqual({ state: coming, events: [] });
    // Nor once the round is over.
    const over = playRound(1, 7).state;
    expect(pressRoll(over, "up")).toEqual({ state: over, events: [] });
  });

  it("asks three different targets a round, with three notches in the first round and five after", () => {
    expect(ROLLING.rounds.map((round) => round.notches)).toEqual([3, 5, 5]);
    const seen: Record<number, Set<number>> = { 1: new Set(), 2: new Set(), 3: new Set() };
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const targets = of(playRound(round, seed).events, "ask").map((ask) => ask.target);
        expect(targets).toHaveLength(ROLLING.targets);
        expect(new Set(targets).size).toBe(ROLLING.targets);
        for (const target of targets) seen[round].add(target);
      }
    }
    const sorted = (values: Set<number>) => [...values].sort((a, b) => a - b);
    expect(sorted(seen[1])).toEqual([1, 2, 3]);
    expect(sorted(seen[2])).toEqual([1, 2, 3, 4, 5]);
    expect(sorted(seen[3])).toEqual([1, 2, 3, 4, 5]);
  });

  it("lights Up or Down after three misses on one target", () => {
    const s = farFirst();
    let state = s;
    for (let miss = 1; miss < ROLLING.glowAfter; miss++) {
      const back = comeBack(rollFrom(state, 1).state);
      expect(of(back.events, "glow")).toEqual([]);
      state = back.state;
    }
    expect(rollGlow(state)).toBe(null);
    // The third miss lights Higher once the barrel is back at the top, ready for the next press.
    const third = rollFrom(state, 1);
    expect(of(third.events, "glow")).toEqual([]);
    expect(third.state.misses).toBe(ROLLING.glowAfter);
    const lit = comeBack(third.state);
    expect(lit.events).toEqual([{ type: "glow", press: "up" }]);
    expect(rollGlow(lit.state)).toBe("up");
    // The light follows the ramp: set right, it is Let go; and it is off while the barrel rolls.
    expect(rollGlow(setTo(lit.state, 3))).toBe("go");
    expect(rollGlow(pressRoll(lit.state, "go").state)).toBe(null);
    // Another miss lights nothing new, and a hit puts the light out.
    const fourth = comeBack(rollFrom(lit.state, 2).state);
    expect(of(fourth.events, "glow")).toEqual([]);
    expect(rollGlow(fourth.state)).toBe("up");
    const hit = rollFrom(fourth.state, 3);
    expect(hit.state.lit).toBe(false);
    expect(hit.state.misses).toBe(0);
    expect(rollGlow(comeBack(hit.state).state)).toBe(null);
    // Rolling long three times lights Lower.
    let long = setTo(nearFirst(), 5);
    for (let miss = 1; miss < ROLLING.glowAfter; miss++) long = comeBack(letGo(long).state).state;
    const lower = comeBack(letGo(long).state);
    expect(lower.events).toEqual([{ type: "glow", press: "down" }]);
    expect(rollGlow(lower.state)).toBe("down");
  });

  it("lights the next thing to do after a quiet spell", () => {
    // Counted from the moment the game starts, whatever the clock read then.
    const far = seedWhere((seed) => startRoll(1, seed, 0).target === 3);
    const s = tickRoll(startRoll(1, far, 500), 500 + STEP).state;
    const quiet = run(s, ROLLING.glowTime - 0.2);
    expect(quiet.events).toEqual([]);
    expect(rollGlow(quiet.state)).toBe(null);
    const lit = run(quiet.state, 0.4);
    expect(lit.events).toEqual([{ type: "glow", press: "up" }]);
    expect(rollGlow(lit.state)).toBe("up");
    // With the ramp already right, it lights Let go.
    const right = begun(1, seedWhere((seed) => startRoll(1, seed, 0).target === 1));
    expect(run(right, ROLLING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "go" }]);
    // A press starts the quiet spell again, a nudge or a notch,
    const nudged = pressRoll(run(s, 20).state, "down");
    expect(of(nudged.events, "nudge")).toHaveLength(1);
    expect(run(nudged.state, ROLLING.glowTime - 0.2).events).toEqual([]);
    expect(run(nudged.state, ROLLING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "up" }]);
    const moved = pressRoll(run(s, 20).state, "up");
    expect(of(moved.events, "set")).toHaveLength(1);
    expect(run(moved.state, ROLLING.glowTime - 0.2).events).toEqual([]);
    expect(run(moved.state, ROLLING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "up" }]);
    // and so does the barrel coming back to the top.
    const back = comeBack(rollFrom(farFirst(), 1).state).state;
    expect(run(back, ROLLING.glowTime - 0.2).events).toEqual([]);
    expect(run(back, ROLLING.glowTime + 0.2).events).toEqual([{ type: "glow", press: "up" }]);
  });

  it("finishes after the third target", () => {
    const played = playRound(1, 7);
    expect(of(played.events, "hit").map((hit) => hit.right)).toEqual([1, 2, 3]);
    const finish = played.events.findIndex((event) => event.type === "finish");
    expect(played.events.slice(finish - 2)).toEqual([
      { type: "stop", hit: true, short: false, by: 0 },
      { type: "hit", right: 3, need: 3 },
      { type: "finish" },
      { type: "done", passed: true },
    ]);
    expect(of(played.events, "ask")).toHaveLength(3);
    expect(played.state.phase).toBe("done");
    expect(rollResult(played.state)).toEqual({ right: 3, need: 3, passed: true });
    // The last barrel stays in its cart while the cheer takes its time, with the buttons let go by.
    const cheering = playRound(1, 7, false).state;
    expect(cheering.phase).toBe("finish");
    expect(pressRoll(cheering, "go")).toEqual({ state: cheering, events: [] });
    const almost = run(cheering, ROLLING.cheer - 0.1);
    expect(almost.events).toEqual([]);
    expect(barrelAt(almost.state).along).toBe(rollDistance(cheering.target));
    expect(run(almost.state, 0.2).events).toEqual([{ type: "done", passed: true }]);
    expect(run(played.state, 3).events).toEqual([]);
    expect(barrelAt(played.state).along).toBe(rollDistance(played.state.target));
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const s = begun();
    const later = tickRoll(s, s.time + 100);
    expect(later.state.played - s.played).toBeCloseTo(0.1, 9);
    expect(later.events).toEqual([]);
    expect(later.state.time).toBe(s.time + 100);
    // A game counts from its own start, whatever the clock read then.
    expect(tickRoll(startRoll(1, 7, 500), 500 + STEP).state.played).toBeCloseTo(STEP, 9);
    // And a clock that runs back plays nothing.
    const back = tickRoll(s, s.time - 1);
    expect(back.state.played).toBe(s.played);
    expect(back.events).toEqual([]);
  });

  it("deals the same targets from the same seed", () => {
    expect(startRoll(2, 11, 0)).toEqual(startRoll(2, 11, 0));
    expect(playRound(2, 11).events).toEqual(playRound(2, 11).events);
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => startRoll(2, seed, 0).target));
    expect(firsts.size).toBeGreaterThan(1);
  });
});
