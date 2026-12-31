import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { RUN_FINISH, RUN_FORKS, RUN_TRACK, runHalfWidth } from "@/game/world/peaks/run";
import { FORK_MARKERS } from "@/game/world/peaks/layout";
import {
  cueLevel,
  MARMOTS,
  PASS_WHOOSHES,
  raceCalls,
  raceResult,
  READY_WORDS,
  RUNS,
  rematch,
  forkShown,
  SLED,
  startRace,
  tickRace,
  type RaceCourse,
  type RaceEvent,
  type RaceState,
  type Side,
} from "./sledRace";
import { CALL_SOON, WAIT } from "./waiting";

/** A plain test run: straight, 60 long, widening round forks at 16, 32 and 46 like the real one. */
const COURSE: RaceCourse = {
  length: 60,
  finish: 54,
  forks: [{ at: 16 }, { at: 32 }, { at: 46 }],
  markerRadius: 1.1,
  halfWidth: (along) => {
    let widest = 0;
    for (const fork of [16, 32, 46]) {
      const away = Math.abs(along - fork);
      if (away < 8) {
        const t = Math.min(1, Math.max(0, (8 - away) / (8 - 3.6)));
        widest = Math.max(widest, t * t * (3 - 2 * t));
      }
    }
    return 3 + 2 * widest;
  },
};

/** The real sled run of Breezy Peaks. */
const MOUNTAIN: RaceCourse = {
  length: RUN_TRACK.length,
  finish: RUN_FINISH,
  forks: RUN_FORKS,
  markerRadius: FORK_MARKERS[0].radius,
  halfWidth: runHalfWidth,
};

const DT = 1 / 60;
const sign = (side: Side) => (side === "left" ? -1 : 1);

type Policy = (state: RaceState, now: number) => number;

/** Steers towards the side Yuki called for the next fork, once she has called it. */
const listening: Policy = (state) => {
  const fork = state.next;
  if (fork >= state.calls.length || state.called <= fork) return 0;
  const want = sign(state.calls[fork]) * 2.4;
  return Math.abs(want - state.milo.across) < 0.15 ? 0 : Math.sign(want - state.milo.across);
};

/** Steers the other way from every call. */
const contrary: Policy = (state) => {
  const fork = state.next;
  if (fork >= state.calls.length || state.called <= fork) return 0;
  const want = -sign(state.calls[fork]) * 2.4;
  return Math.abs(want - state.milo.across) < 0.15 ? 0 : Math.sign(want - state.milo.across);
};

/** Follows the calls at the first `right` forks, and steers the other way after that. */
const rightFor =
  (right: number): Policy =>
  (state, now) =>
    state.next < right ? listening(state, now) : contrary(state, now);

/** Wiggles about at random, changing its mind every few tenths of a second. */
function wiggly(seed: number): Policy {
  const rng = createRng(seed);
  let steer = 0;
  let until = 0;
  return (_state, now) => {
    if (now >= until) {
      steer = rng() < 0.2 ? 0 : rng() < 0.5 ? -1 : 1;
      until = now + 0.15 + rng() * 0.6;
    }
    return steer;
  };
}

/** Runs a race to its end (or for `seconds`), steering by `policy`, and keeps every state and event. */
function race(policy: Policy, course = COURSE, options: { seed?: number; round?: number; seconds?: number } = {}) {
  let state = startRace(options.round ?? 1, 1, options.seed ?? 7, 0, course);
  const states: RaceState[] = [state];
  const events: (RaceEvent & { at: number })[] = [];
  for (let now = DT; now < (options.seconds ?? 120); now += DT) {
    const result = tickRace(state, now, policy(state, now), course);
    state = result.state;
    states.push(state);
    for (const event of result.events) events.push({ ...event, at: now });
    if (state.phase === "done") break;
  }
  return { state, states, events };
}

describe("the start of a sled race", () => {
  it("says ready, steady and go in words, never counting down in numbers", () => {
    expect(READY_WORDS).toHaveLength(3);
    for (const word of READY_WORDS) expect(word).not.toMatch(/\d/);
    const { events } = race(listening, COURSE, { seconds: 4 });
    expect(events.filter((e) => ["ready", "steady", "go"].includes(e.type)).map((e) => e.type)).toEqual(["ready", "steady", "go"]);
  });

  it("keeps every sled still at the start until go, then sets them off", () => {
    const { states, events } = race(listening, COURSE, { seconds: 6 });
    const go = events.find((e) => e.type === "go")!.at;
    for (const state of states.filter((s) => s.time < go)) {
      expect(state.phase).toBe("ready");
      expect(state.milo.speed).toBe(0);
      for (const marmot of state.marmots) expect(marmot.speed).toBe(0);
    }
    const later = states.find((s) => s.time > go + 1.5)!;
    expect(later.phase).toBe("race");
    expect(later.milo.along).toBeGreaterThan(2);
    for (const marmot of later.marmots) expect(marmot.along).toBeGreaterThan(2);
  });

  it("lines Milo up in the middle of the run and the three marmots in the lanes beside him", () => {
    const state = startRace(1, 1, 7, 0, COURSE);
    expect(state.milo.across).toBe(0);
    expect(state.marmots.map((m) => m.id)).toEqual(MARMOTS.map((m) => m.id));
    for (const marmot of state.marmots) expect(Math.abs(marmot.across)).toBeGreaterThan(1.5);
  });
});

describe("racing down", () => {
  it("calls every fork once, well before the sled gets there, with lefts and rights both called", () => {
    const { events, states } = race(listening);
    const calls = events.filter((e) => e.type === "call");
    expect(calls.map((e) => (e.type === "call" ? e.fork : -1))).toEqual([0, 1, 2]);
    for (const call of calls) {
      if (call.type !== "call") continue;
      const then = states.find((s) => s.time >= call.at - 1e-9)!;
      expect(COURSE.forks[call.fork].at - then.milo.along).toBeGreaterThan(SLED.callAhead - 1);
    }
    const sides = new Set(calls.map((e) => (e.type === "call" ? e.side : null)));
    expect(sides).toEqual(new Set(["left", "right"]));
  });

  it("gives a whoosh for each fork passed on the called side, and a burst of speed with it", () => {
    const { events, states, state } = race(listening);
    expect(events.filter((e) => e.type === "whoosh")).toHaveLength(3);
    expect(events.some((e) => e.type === "missed")).toBe(false);
    expect(state.whooshes).toBe(3);
    const firstWhoosh = events.find((e) => e.type === "whoosh")!.at;
    const before = states.find((s) => s.time >= firstWhoosh - 0.2)!;
    const after = states.find((s) => s.time >= firstWhoosh + 0.3)!;
    expect(after.milo.speed).toBeGreaterThan(before.milo.speed + 1);
  });

  it("lets the burst of speed fade away again", () => {
    // Only the first call followed, so there is one burst and no other.
    const { events, states } = race(rightFor(1));
    const whoosh = events.find((e) => e.type === "whoosh")!.at;
    const longAfter = states.find((s) => s.time >= whoosh + SLED.boostTime + 0.5)!;
    expect(longAfter.phase).toBe("race");
    expect(longAfter.milo.speed).toBeLessThan(SLED.cruise + 0.3);
    expect(longAfter.milo.speed).toBeGreaterThan(SLED.cruise - 0.3);
  });

  it("only says the other way gently when the sled passes on the other side, and races on", () => {
    const { events, state } = race(contrary);
    const missed = events.filter((e) => e.type === "missed");
    expect(missed).toHaveLength(3);
    for (const event of missed) if (event.type === "missed") expect(event.taken).not.toBe(event.called);
    expect(events.some((e) => e.type === "whoosh")).toBe(false);
    expect(state.phase).toBe("done");
  });

  it("waits at a fork for a child who has not steered, reminding them soon and then only now and then, and goes on once they do", () => {
    // Steer nowhere for 80 seconds, then follow the calls.
    const { states, events } = race((state, now) => (now < 80 ? 0 : listening(state, now)));
    const waiting = states.filter((s) => s.time > 10 && s.time < 80);
    for (const s of waiting) {
      expect(s.milo.speed).toBe(0);
      expect(COURSE.forks[0].at - s.milo.along).toBeGreaterThan(SLED.markerZone);
    }
    const [wait, ...more] = events.filter((e) => e.type === "wait");
    expect(more).toEqual([]);
    const told = [wait.at, ...events.filter((e) => e.type === "remind" && e.at > wait.at && e.at < 80).map((e) => e.at)];
    // The first time soon, and then in the rhythm of the other games.
    const gaps = told.slice(1).map((at, i) => at - told[i]);
    [CALL_SOON, WAIT.again, WAIT.help, WAIT.help].forEach((gap, i) => expect(gaps[i], `${i}`).toBeCloseTo(gap, 1));
    expect(gaps).toHaveLength(4);
    // Once it has been said twice more, the way is shown until the sled is off again.
    expect(waiting.map((s) => forkShown(s))).toEqual(waiting.map((s) => s.time >= told[2] - 1e-6));
    expect(states.filter((s) => s.time > 82).some(forkShown)).toBe(false);
    expect(events.filter((e) => e.type === "whoosh")).toHaveLength(3);
    expect(states[states.length - 1].phase).toBe("done");
  });

  it("never lets a sled run into the snowman, the rock or the pine in the middle of a fork, however it is steered", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { states } = race(wiggly(seed), COURSE, { seed });
      for (const s of states) {
        for (const sled of [s.milo, ...s.marmots]) {
          for (const fork of COURSE.forks) {
            if (Math.abs(sled.along - fork.at) < COURSE.markerRadius + SLED.halfLength) {
              expect(Math.abs(sled.across), `seed ${seed}`).toBeGreaterThanOrEqual(COURSE.markerRadius + SLED.halfWidth - 1e-6);
            }
          }
          expect(Math.abs(sled.across)).toBeLessThanOrEqual(COURSE.halfWidth(sled.along) - SLED.halfWidth + 1e-6);
        }
      }
    }
  });

  it("never lets a marmot's sled bump into Milo's, or into another marmot's", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const policy of [wiggly(seed), listening, contrary, rightFor(seed % 4)]) {
        const { states } = race(policy, COURSE, { seed });
        for (const s of states) {
          const sleds = [s.milo, ...s.marmots];
          for (let i = 0; i < sleds.length; i++) {
            for (let j = i + 1; j < sleds.length; j++) {
              if (Math.abs(sleds[i].along - sleds[j].along) < SLED.halfLength * 2) {
                expect(Math.abs(sleds[i].across - sleds[j].across), `seed ${seed}`).toBeGreaterThanOrEqual(SLED.halfWidth * 2);
              }
            }
          }
        }
      }
    }
  });
});

describe("the finish", () => {
  it("places Milo by his whooshes: every whoosh passes one marmot", () => {
    for (let right = 0; right <= 3; right++) {
      const { state, events, states } = race(rightFor(right));
      expect(state.whooshes).toBe(right);
      const finish = events.find((e) => e.type === "finish")!;
      expect(finish).toMatchObject({ type: "finish", placing: 4 - right, whooshes: right });
      expect(raceResult(state)).toEqual({ whooshes: right, placing: 4 - right, passed: right >= PASS_WHOOSHES });
      // The marmots cross the line in that order too: the ones passed after Milo, the rest before him.
      const crossing = states.find((s) => s.milo.along >= COURSE.finish)!;
      const ahead = crossing.marmots.filter((m) => m.along > crossing.milo.along).length;
      expect(ahead).toBe(3 - right);
    }
  });

  it("tells of each marmot Milo passes, as he passes it", () => {
    const { events } = race(listening);
    const overtakes = events.filter((e) => e.type === "overtake");
    expect(overtakes.map((e) => (e.type === "overtake" ? e.marmot : null)).sort()).toEqual(MARMOTS.map((m) => m.id).sort());
  });

  it("tells of no passing once Milo is over the line, where the marmots only glide to their places beside him", () => {
    for (const course of [COURSE, MOUNTAIN]) {
      for (const [name, policy] of [["listening", listening], ["contrary", contrary], ["right for 1", rightFor(1)], ["right for 2", rightFor(2)], ["wiggly", wiggly(3)]] as const) {
        const { events } = race(policy, course);
        const finish = events.findIndex((e) => e.type === "finish");
        expect(finish, name).toBeGreaterThanOrEqual(0);
        expect(events.slice(finish + 1).filter((e) => e.type === "overtake"), name).toEqual([]);
      }
    }
  });

  it("gives Milo a moment over the line to be cheered before the race is done, wherever he comes in", () => {
    for (const course of [COURSE, MOUNTAIN]) {
      for (const [name, policy] of [["listening", listening], ["contrary", contrary], ["right for 1", rightFor(1)], ["wiggly", wiggly(3)]] as const) {
        const { events } = race(policy, course);
        const finish = events.find((e) => e.type === "finish");
        const done = events.find((e) => e.type === "done");
        expect(finish, name).toBeDefined();
        expect(done, name).toBeDefined();
        // "Over the line! Hooray!" takes about two seconds to say; the race-again question comes once the race is done.
        expect(done!.at - finish!.at, name).toBeGreaterThanOrEqual(2.4);
      }
    }
  });

  it("slows every sled to a stop on the flat past the finish line, before the end of the run", () => {
    for (const policy of [listening, contrary, wiggly(3)]) {
      const { state, states } = race(policy);
      expect(state.phase).toBe("done");
      for (const sled of [state.milo, ...state.marmots]) {
        expect(sled.speed).toBe(0);
        expect(sled.along).toBeGreaterThan(COURSE.finish);
        expect(sled.along).toBeLessThanOrEqual(COURSE.length - SLED.stopBeforeEnd + 1e-6);
      }
      for (const s of states) for (const sled of [s.milo, ...s.marmots]) expect(sled.along).toBeLessThanOrEqual(COURSE.length - SLED.stopBeforeEnd + 1e-6);
    }
  });

  it("finishes a round with two whooshes or more, and otherwise races again, as often as it takes", () => {
    const one = race(rightFor(1)).state;
    expect(raceResult(one).passed).toBe(false);
    let again = rematch(one, 11, 100, COURSE);
    expect(again.round).toBe(one.round);
    expect(again.tries).toBe(2);
    expect(again.phase).toBe("ready");
    expect(again.milo.along).toBe(0);
    for (let i = 0; i < 20; i++) again = rematch(again, 11 + i, 100 + i, COURSE);
    expect(again.tries).toBe(22);
    expect(raceResult(race(rightFor(2)).state).passed).toBe(true);
  });
});

describe("help with left and right", () => {
  it("shows the most help in the first round and less in each round after, and more again on every race after a miss", () => {
    expect(cueLevel(1, 1)).toBe(2);
    expect(cueLevel(2, 1)).toBe(1);
    expect(cueLevel(3, 1)).toBe(0);
    expect(cueLevel(3, 2)).toBe(1);
    expect(cueLevel(3, 3)).toBe(2);
    expect(cueLevel(3, 9)).toBe(2);
    expect(cueLevel(1, 4)).toBe(2);
    expect(startRace(2, 1, 5, 0, COURSE).cue).toBe(1);
    expect(rematch(startRace(3, 1, 5, 0, COURSE), 6, 1, COURSE).cue).toBe(1);
  });

  it("calls a new mix of sides each race, always with some lefts and some rights, the same every time from the same seed", () => {
    const mixes = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const calls = raceCalls(seed, 3);
      expect(calls).toEqual(raceCalls(seed, 3));
      expect(calls).toContain("left");
      expect(calls).toContain("right");
      mixes.add(calls.join());
    }
    expect(mixes.size).toBe(6);
  });
});

describe("on the mountain's own sled run", () => {
  it("races from the start gate to the meadow in a short, happy ride", () => {
    const { state, events } = race(listening, MOUNTAIN);
    expect(state.whooshes).toBe(RUN_FORKS.length);
    const go = events.find((e) => e.type === "go")!.at;
    const finish = events.find((e) => e.type === "finish")!.at;
    expect(finish - go).toBeGreaterThan(7);
    expect(finish - go).toBeLessThan(15);
    expect(state.milo.along).toBeLessThanOrEqual(MOUNTAIN.length - SLED.stopBeforeEnd + 1e-6);
  });

  it("keeps every sled clear of the fork markers and of each other on the real run too", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { states } = race(wiggly(seed), MOUNTAIN, { seed });
      for (const s of states) {
        const sleds = [s.milo, ...s.marmots];
        for (const sled of sleds) {
          expect(Math.abs(sled.across)).toBeLessThanOrEqual(runHalfWidth(sled.along) - SLED.halfWidth + 1e-6);
          for (const fork of RUN_FORKS) {
            if (Math.abs(sled.along - fork.at) < MOUNTAIN.markerRadius + SLED.halfLength) {
              expect(Math.abs(sled.across)).toBeGreaterThanOrEqual(MOUNTAIN.markerRadius + SLED.halfWidth - 1e-6);
            }
          }
        }
        for (let i = 0; i < sleds.length; i++) {
          for (let j = i + 1; j < sleds.length; j++) {
            if (Math.abs(sleds[i].along - sleds[j].along) < SLED.halfLength * 2) {
              expect(Math.abs(sleds[i].across - sleds[j].across)).toBeGreaterThanOrEqual(SLED.halfWidth * 2);
            }
          }
        }
      }
    }
  });
});

describe("the later rounds of the sled race", () => {
  const types = (events: readonly RaceEvent[], type: RaceEvent["type"]) => events.filter((e) => e.type === type);

  it("are two runs down the hill and three, one straight after the other, and only the last one ends", () => {
    for (const round of [1, 2, 3]) {
      const { state, events } = race(listening, MOUNTAIN, { round });
      expect(state.phase).toBe("done");
      expect(types(events, "again")).toMatchObject(Array.from({ length: round - 1 }, (_, i) => ({ left: round - 1 - i })));
      expect(types(events, "go")).toHaveLength(round);
      // The words to get ready are said once: after that it is up and off again.
      expect(types(events, "ready")).toHaveLength(1);
      expect(types(events, "whoosh")).toHaveLength(3 * round);
      expect(types(events, "finish")).toMatchObject([{ placing: 1, whooshes: 3 * round }]);
      expect(events[events.length - 1]).toMatchObject({ type: "done", passed: true, placing: 1 });
    }
  });

  it("have new calls on every run, always with some of each side, the same from the same seed", () => {
    let differ = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sides = types(race(listening, COURSE, { round: 3, seed }).events, "call").map((e) => (e.type === "call" ? e.side : ""));
      const runs = [0, 3, 6].map((from) => sides.slice(from, from + 3));
      for (const run of runs) expect(new Set(run).size).toBe(2);
      if (new Set(runs.map(String)).size > 1) differ++;
      expect(types(race(listening, COURSE, { round: 3, seed }).events, "call").map((e) => (e.type === "call" ? e.side : ""))).toEqual(sides);
    }
    expect(differ).toBeGreaterThan(15);
  });

  it("keep nobody waiting in between, and start everybody from the top again", () => {
    const { states, events } = race(listening, MOUNTAIN, { round: 2 });
    const [over, off] = [types(events, "again")[0], types(events, "go")[1]] as unknown as { at: number }[];
    expect(off.at - over.at).toBeGreaterThan(1.5);
    expect(off.at - over.at).toBeLessThan(3.2);
    const top = states[states.findIndex((s) => s.run === 2)];
    expect(top.milo).toEqual({ along: 0, across: 0, speed: 0 });
    expect(top.marmots.map((m) => m.along)).toEqual(MARMOTS.map((m) => m.start));
    expect(states.every((s, i) => i === 0 || s.run >= states[i - 1].run)).toBe(true);
  });

  it("are finished by two whooshes on the last run, or by half of all there were; and another go is one run only", () => {
    const at = (before: number, whooshes: number, round: number) => raceResult({ ...startRace(round, 1, 1, 0, COURSE), run: round, before, whooshes });
    expect(at(0, 2, 3)).toMatchObject({ passed: true, placing: 2, whooshes: 2 });
    expect(at(4, 1, 3).passed).toBe(true);
    expect(at(3, 1, 3).passed).toBe(false);
    expect(at(2, 1, 2).passed).toBe(true);
    expect(at(1, 1, 2).passed).toBe(false);
    expect(at(0, 1, 1).passed).toBe(false);
    const missed = race(contrary, COURSE, { round: 3 }).state;
    expect(raceResult(missed).passed).toBe(false);
    expect(missed.runs).toBe(RUNS.rounds[2]);
    expect(rematch(missed, 4, 0, COURSE).runs).toBe(1);
  });
});
