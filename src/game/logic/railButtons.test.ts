/** The four games of Whistle Junction played with buttons: Tens and Ones Train, Ten Truck Yard, Station Clock and Plan the Route. */
import { describe, expect, it } from "vitest";
import { RAILS } from "@/game/world/railway/tracks";
import { ROUND } from "./railRound";
import { arrowsTo, haltNumber, planEnd, pressRoute, routeGlow, routeOf, startRoute, tickRoute, trainAt, type RouteState } from "./routePlan";
import { CLOCK, clockGlow, handsAt, pressStationClock, startStationClock, tickStationClock, timeFigures, timeWords, type StationClockState } from "./stationClock";
import { TENS, friendsOf, pressTensTrain, seatsOf, startTensTrain, tensGlow, tickTensTrain, type TensTrainState } from "./tensTrain";
import { YARD, pressTenYard, startTenYard, tickTenYard, truckOut, yardGlow, type TenYardState } from "./tenYard";

type Step<S> = { state: S; events: { type: string }[] };

/** Plays a game on, pressing whatever `press` says whenever the game will take a press. */
function play<S extends { time: number; phase: string }, P>(start: S, tick: (s: S, now: number) => Step<S>, push: (s: S, p: P) => Step<S>, press: (s: S) => P | null, seconds = 240, until: (s: S) => boolean = (s) => s.phase === "done") {
  let s = start;
  const events: { type: string }[] = [];
  for (let t = 0; t < seconds && !until(s); t += 0.05) {
    const p = press(s);
    if (p !== null) {
      const pressed = push(s, p);
      s = pressed.state;
      events.push(...pressed.events);
    }
    const step = tick(s, s.time + 0.05);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events, types: events.map((e) => e.type) };
}

/** What every button game shares: always the same for a seed, helped by the light to its end, and lit after two slips or a quiet spell. */
function shared<S extends { time: number; phase: string; lit: boolean; slips: number; asked: readonly unknown[]; right: number; need: number }, P>(
  name: string,
  start: (round: number, seed: number, now: number) => S,
  tick: (s: S, now: number) => Step<S>,
  push: (s: S, p: P) => Step<S>,
  glow: (s: S) => P | null,
  wrong: (s: S) => P | null,
) {
  describe(name, () => {
    it("can always be finished by following the light, in every round, whatever is dealt", () => {
      for (const round of [1, 2, 3]) {
        for (let seed = 1; seed <= 40; seed++) {
          const { s, types } = play(start(round, seed, 0), tick, push, (x) => glow({ ...x, lit: true }));
          expect(s.phase, `round ${round}, seed ${seed}`).toBe("done");
          expect(types.filter((t) => t === "right")).toHaveLength(s.need);
          expect(types).not.toContain("slip");
          expect(types).not.toContain("nudge");
          expect(new Set(s.asked).size).toBe(s.need);
          expect(start(round, seed, 0)).toEqual(start(round, seed, 0));
        }
      }
    });

    it("lights the way after two slips, and not after one", () => {
      for (const round of [1, 2, 3]) {
        const once = play(start(round, 6, 0), tick, push, wrong, 60, (s) => s.slips === 1);
        expect(once.types).toContain("slip");
        expect(once.s.lit).toBe(false);
        const twice = play(once.s, tick, push, wrong, 60, (s) => s.lit);
        expect(twice.types.filter((t) => t === "slip")).toHaveLength(1);
        expect(glow(twice.s)).not.toBeNull();
        expect(twice.s.right).toBe(0);
        // It is still there to be done.
        expect(play(twice.s, tick, push, glow).s.phase === "done" || play(twice.s, tick, push, glow, 30, (s) => s.right > 0).s.right > 0).toBe(true);
      }
    });

    it("lights the way after a long quiet spell, hurries nobody, and takes no press after the cheer", () => {
      const quiet = play(start(2, 6, 0), tick, push, () => null, ROUND.glowTime + 1);
      expect(quiet.types).toEqual(["ask", "glow"]);
      expect(quiet.s.phase).not.toBe("done");
      const { s } = play(start(1, 6, 0), tick, push, (x) => glow({ ...x, lit: true }));
      for (const p of ["left", "right", "up", "down", "go"]) expect(push(s, p as P)).toEqual({ state: s, events: [] });
      expect(glow({ ...s, lit: true })).toBeNull();
    });
  });
}

shared<TensTrainState, "left" | "right" | "up" | "down" | "go">("Tens and Ones Train", startTensTrain, tickTensTrain as never, pressTensTrain, tensGlow, () => "go");
shared<TenYardState, "left" | "right" | "go">("Ten Truck Yard", startTenYard, tickTenYard as never, pressTenYard, (s) => {
  const at = yardGlow(s);
  if (at === null) return null;
  return at === s.at ? "go" : at > s.at ? "right" : "left";
}, (s) => (s.phase !== "choose" ? null : s.trucks[s.at] + s.front === s.goal ? (s.at === 0 ? "right" : "left") : "go"));
shared<StationClockState, "left" | "right" | "up" | "down" | "go">("Station Clock", startStationClock, tickStationClock as never, pressStationClock, clockGlow, () => "go");
shared<RouteState, "left" | "right" | "up" | "down" | "go">("Plan the Route", startRoute, tickRoute as never, pressRoute, routeGlow, (s) => {
  if (s.phase !== "plan") return null;
  const { node, ways } = planEnd(s);
  if (ways.length === 0) return node === s.halt ? "down" : "go";
  // The way that leads somewhere else.
  const off = ways.find((w) => !arrowsTo(s.halt, s.shut, [...s.arrows, w.lever])) ?? ways[0];
  return off.lever === -1 ? "left" : off.lever === 0 ? "up" : "right";
});

describe("the seats of the Tens and Ones Train", () => {
  it("asks for 11 to 29, then for up to 99, then for those waiting and those aboard together", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const [a, b, c] = [1, 2, 3].map((round) => startTensTrain(round, seed, 0));
      expect(friendsOf(a)).toBeGreaterThan(10);
      expect(friendsOf(a)).toBeLessThan(30);
      expect(a.aboard + b.aboard).toBe(0);
      expect(friendsOf(b)).toBeGreaterThan(30);
      expect(friendsOf(b)).toBeLessThan(100);
      expect(c.aboard).toBeGreaterThan(10);
      expect(c.waiting).toBeGreaterThan(10);
      expect((c.aboard % 10) + (c.waiting % 10)).toBeLessThan(10);
      expect(friendsOf(c)).toBeLessThan(100);
      for (const s of [a, b, c]) expect(friendsOf(s) % 10).toBeGreaterThan(0);
    }
  });

  it("counts every press, however quickly they come", () => {
    let s = startTensTrain(2, 1, 0);
    for (let i = 0; i < 5; i++) s = pressTensTrain(s, "up").state;
    for (let i = 0; i < 3; i++) s = pressTensTrain(s, "right").state;
    expect([s.coaches, s.trucks]).toEqual([5, 3]);
  });

  it("counts a coach as ten and a truck as one, and says whether seats are too few or too many", () => {
    let s: TensTrainState = { ...startTensTrain(1, 3, 0), waiting: 12 };
    const push = (p: Parameters<typeof pressTensTrain>[1]) => {
      const step = pressTensTrain({ ...s, played: s.played + 5 }, p);
      s = step.state;
      return step.events;
    };
    expect(push("down")).toEqual([{ type: "nudge", what: "coach", why: "empty" }]);
    expect(push("up")).toEqual([{ type: "couple", what: "coach", on: true, seats: 10 }]);
    expect(push("go")).toEqual([{ type: "slip", seats: 10, friends: 12, why: "few" }]);
    for (let i = 0; i < 3; i++) push("right");
    expect(seatsOf(s)).toBe(13);
    expect(push("go")).toEqual([{ type: "slip", seats: 13, friends: 12, why: "many" }]);
    // What was built stays: only a truck has to come off.
    push("left");
    expect(push("go")[0]).toMatchObject({ type: "right", seats: 12, right: 1 });
    s = { ...s, phase: "build", trucks: TENS.most };
    expect(push("right")).toEqual([{ type: "nudge", what: "truck", why: "full" }]);
  });
});

describe("the trucks of the Ten Truck Yard", () => {
  it("always has exactly one that fits, among four different ones", () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const round of [1, 2, 3]) {
        const s = startTenYard(round, seed, 0);
        expect(s.trucks).toHaveLength(YARD.sidings);
        expect(new Set(s.trucks).size).toBe(YARD.sidings);
        expect(s.trucks.filter((t) => t + s.front === s.goal)).toHaveLength(1);
        expect(Math.min(s.front, ...s.trucks)).toBeGreaterThan(0);
        expect(s.goal).toBe(round === 3 ? 20 : 10);
      }
    }
  });

  it("rolls the truck out, and home again if it does not fit, saying what the two came to", () => {
    let s: TenYardState = { ...startTenYard(1, 2, 0), front: 7, trucks: [2, 3, 4, 9] };
    s = pressTenYard(s, "go").state;
    expect(pressTenYard(s, "right").events).toEqual([]);
    const events: { type: string }[] = [];
    let furthest = 0;
    for (let i = 0; i < 40; i++) {
      const step = tickTenYard(s, s.time + 0.1);
      s = step.state;
      events.push(...step.events);
      furthest = Math.max(furthest, truckOut(s));
    }
    expect(events).toContainEqual({ type: "slip", front: 7, truck: 2, makes: 9, goal: 10 });
    expect(furthest).toBe(1);
    expect(truckOut(s)).toBe(0);
    expect(s.phase).toBe("choose");
    expect(pressTenYard(s, "left").events).toEqual([{ type: "nudge" }]);
  });
});

describe("the times of the Station Clock", () => {
  it("says a time in words and in figures", () => {
    const both = (m: number) => [timeWords(m), timeFigures(m)];
    expect(both(0)).toEqual(["12 o'clock", "12:00"]);
    expect(both(180)).toEqual(["3 o'clock", "3:00"]);
    expect(both(210)).toEqual(["half past 3", "3:30"]);
    expect(both(195)).toEqual(["quarter past 3", "3:15"]);
    expect(both(225)).toEqual(["quarter to 4", "3:45"]);
    expect(both(705)).toEqual(["quarter to 12", "11:45"]);
    expect(both(765 - 720)).toEqual(["quarter to 1", "12:45"]);
  });

  it("asks for hours, then half hours, then quarters, all in reach of the round's own turns", () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const round of [1, 2, 3]) {
        const { s } = play(startStationClock(round, seed, 0), tickStationClock as never, pressStationClock as never, (x: StationClockState) => clockGlow({ ...x, lit: true }));
        for (const t of (s as StationClockState).asked) expect(t % CLOCK.turn[round - 1]).toBe(0);
        if (round > 1) expect((s as StationClockState).asked.some((t) => t % 60 === (round === 2 ? 30 : 15) || t % 60 === 45)).toBe(true);
      }
    }
  });

  it("counts every turn, however quickly the button is pressed, and the hands never jump", () => {
    let s: StationClockState = { ...startStationClock(1, 1, 0), played: 10 };
    const from = s.minutes;
    let shown = handsAt(s);
    for (let i = 0; i < 4; i++) {
      s = pressStationClock(s, "up").state;
      expect(Math.abs(handsAt(s) - shown)).toBeLessThan(1);
      s = tickStationClock(s, s.time + 0.05).state;
      shown = handsAt(s);
    }
    expect((s.minutes - from + 720) % 720).toBe(240);
  });

  it("turns the hands the short way round, back past twelve too", () => {
    let s: StationClockState = { ...startStationClock(3, 1, 0), played: 10 };
    s = pressStationClock(s, "left").state;
    expect(s.minutes).toBe(705);
    const mid = tickStationClock(s, s.time + CLOCK.hands / 2 > 0.1 ? s.time + 0.1 : s.time + CLOCK.hands / 2).state;
    expect(handsAt(mid)).toBeLessThan(0);
    expect(handsAt(mid)).toBeGreaterThan(-15);
    expect(handsAt({ ...s, played: 20 })).toBe(-15);
  });
});

describe("the plans of Plan the Route", () => {
  it("lays one arrow first in round one, none after, and closes a line in round three that the parcel can go round", () => {
    let around = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const one = startRoute(1, seed, 0);
      expect(one.given).toBe(1);
      expect(arrowsTo(one.halt, null, one.arrows)).toHaveLength(2);
      expect(startRoute(2, seed, 0).arrows).toEqual([]);
      expect(arrowsTo(startRoute(2, seed, 0).halt, null)).toHaveLength(3);
      const three = startRoute(3, seed, 0);
      expect(RAILS.edges[three.shut!]).toBeDefined();
      const open = arrowsTo(three.halt, three.shut)!;
      expect(open).not.toBeNull();
      expect(routeOf(open, three.shut)).not.toContain(three.shut);
      if (JSON.stringify(open) !== JSON.stringify(arrowsTo(three.halt, null))) around++;
    }
    // The first parcel of the last round always has to go another way than the first one found.
    expect(around).toBe(60);
  });

  it("does just what the arrows say, and any way there counts", () => {
    for (const arrows of [[-1, 0, 1], [0, 0, -1]] as const) {
      const base: RouteState = { ...startRoute(2, 1, 0), halt: "halt-4", arrows: [...arrows] };
      const { events, s } = play(pressRoute(base, "go").state, tickRoute as never, pressRoute as never, () => null, 30, (x: RouteState) => x.phase !== "run");
      expect(events).toContainEqual(expect.objectContaining({ type: "right", halt: 4 }));
      expect(trainAt(s).edge.endsWith("halt-4")).toBe(true);
    }
    const astray: RouteState = { ...startRoute(2, 1, 0), halt: "halt-1", arrows: [1, 0] };
    const lost = play(pressRoute(astray, "go").state, tickRoute as never, pressRoute as never, () => null, 40, (x: RouteState) => x.phase === "plan");
    expect(lost.events).toContainEqual({ type: "slip", at: 7, halt: 1 });
    // The plan is there still, to be changed.
    expect(lost.s.arrows).toEqual([1, 0]);
    expect(lost.s.run).toBe(0);
    expect(pressRoute(lost.s, "left").events).toEqual([{ type: "nudge", why: "change" }]);
    expect(routeGlow({ ...lost.s, lit: true })).toBe("down");
    expect(pressRoute(lost.s, "down").state.arrows).toEqual([1]);
  });

  it("takes arrows back, but not the one that was laid for the child, and says why an arrow cannot be laid", () => {
    const one = startRoute(1, 1, 0);
    expect(pressRoute(one, "down").events).toEqual([{ type: "nudge", why: "empty" }]);
    expect(pressRoute(one, "go").events).toEqual([{ type: "nudge", why: "short" }]);
    const bare: RouteState = { ...startRoute(3, 1, 0), halt: "halt-4", shut: "left>north-2", arrows: [-1] };
    expect(pressRoute(bare, "right").events).toEqual([{ type: "nudge", why: "no-way" }]);
    expect(pressRoute(bare, "up").events).toEqual([{ type: "nudge", why: "shut" }]);
    expect(routeGlow({ ...bare, lit: true })).toBe("down");
    expect(pressRoute(bare, "down").state.arrows).toEqual([]);
    const whole: RouteState = { ...bare, shut: null, arrows: [-1, 0, 1] };
    expect(pressRoute(whole, "left").events).toEqual([{ type: "nudge", why: "whole" }]);
    expect(haltNumber(planEnd(whole).node)).toBe(4);
  });
});
