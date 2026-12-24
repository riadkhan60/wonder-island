import { describe, expect, it } from "vitest";
import { FAIR } from "./fairGame";
import { LOADING, holdStep, levelHelp, pressLevel, startLevelLoad, tapHold, tickLevelLoad, tipOf, type LevelLoadEvent, type LevelLoadState } from "./levelLoad";
import { QUAY } from "./quayGame";

type Child = (s: LevelLoadState) => number | null;

const sum = (steps: readonly number[]) => steps.reduce((a, b) => a + b, 0);
/** The hold with that step, on Milo's side. */
const hold = (s: LevelLoadState, step: number) => [0, 1, 2, 3].find((i) => holdStep(s, i) === step)!;
/** A child who has understood: puts each crate where it belongs. */
const knows: Child = (s) => {
  if (s.played - s.since < 0.7) return null;
  const left = sum(s.theirs) - sum(s.ours);
  const hand = s.crates - s.ours.length;
  return hold(s, hand === 1 ? left : Math.max(1, Math.min(LOADING.steps, Math.ceil(left / 2))));
};
/** Tries one hold after another from the middle out, whatever happens. */
const triesAll = (): Child => {
  let n = 0;
  return (s) => (s.played - s.since < 0.7 ? null : n++ % 4);
};
const waits: Child = (s) => (s.lit ? levelHelp(s)!.hold : null);

function play(round: number, seed: number, child: Child, { fps = 30, most = 500, look }: { fps?: number; most?: number; look?: (s: LevelLoadState, events: readonly LevelLoadEvent[]) => void } = {}): { state: LevelLoadState; events: LevelLoadEvent[]; took: number } {
  let state = startLevelLoad(round, seed, 0);
  const events: LevelLoadEvent[] = [];
  let i = 0;
  while (state.phase !== "done" && i < most * fps) {
    const step = tickLevelLoad(state, ++i / fps);
    state = step.state;
    const told = [...step.events];
    const tap = state.phase === "play" ? child(state) : null;
    if (tap !== null) {
      const now = tapHold(state, tap);
      state = now.state;
      told.push(...now.events);
    }
    events.push(...told);
    look?.(state, told);
  }
  return { state, events, took: i / fps };
}
const of = <T extends LevelLoadEvent["type"]>(events: readonly LevelLoadEvent[], type: T) => events.filter((e): e is Extract<LevelLoadEvent, { type: T }> => e.type === type);
/** The loads of a round, one after another. */
function loads(round: number, seed: number): LevelLoadState[] {
  const all: LevelLoadState[] = [];
  play(round, seed, knows, { look: (s, events) => events.some((e) => e.type === "ask") && all.push(s) });
  return all;
}
/** All the ways to load so many crates that make that sum. */
function ways(crates: number, total: number): number[][] {
  const steps = [1, 2, 3, 4];
  return crates === 1 ? steps.filter((a) => a === total).map((a) => [a]) : steps.flatMap((a) => steps.filter((b) => b >= a && a + b === total).map((b) => [a, b]));
}

describe("what Rufus has loaded already", () => {
  it("is one crate against one at first, then two against one, and then one far out against two", () => {
    for (let seed = 0; seed < 60; seed++) {
      const [first, second, third] = [1, 2, 3].map((round) => loads(round, seed));
      for (const round of [first, second, third]) expect(round).toHaveLength(LOADING.turns);
      expect(first.map((s) => s.theirs.length)).toEqual([1, 1, 1]);
      expect(second.map((s) => s.theirs.length)).toEqual([2, 2, 2]);
      expect(third.map((s) => s.theirs.length)).toEqual([1, 1, 1]);
      expect(first.map((s) => s.crates)).toEqual([1, 1, 1]);
      expect(second.map((s) => s.crates)).toEqual([1, 1, 1]);
      expect(third.map((s) => s.crates)).toEqual([2, 2, 2]);
      // Never the same load twice in a round.
      for (const round of [first, second, third]) expect(new Set(round.map((s) => s.theirs.join())).size).toBe(3);
      expect(third.map((s) => s.theirs[0]).sort()).toEqual([2, 3, 4]);
      for (const s of [...first, ...second, ...third]) {
        expect(s.ours).toEqual([]);
        for (const step of s.theirs) expect(step >= 1 && step <= LOADING.steps).toBe(true);
        expect(ways(s.crates, sum(s.theirs)).length).toBeGreaterThan(0);
      }
    }
  });

  it("stands at the nose as often as at the tail, and the right hold is each of the four about as often", () => {
    let nose = 0;
    const holds = [0, 0, 0, 0];
    const steps = [0, 0, 0, 0];
    for (let seed = 0; seed < 400; seed++) {
      const s = startLevelLoad(1, seed, 0);
      if (s.side === "nose") nose++;
      holds[hold(s, s.theirs[0])]++;
      steps[s.theirs[0] - 1]++;
    }
    expect(nose).toBeGreaterThan(160);
    expect(nose).toBeLessThan(240);
    for (const counts of [holds, steps]) for (const n of counts) expect(Math.abs(n - 100), `${counts}`).toBeLessThan(35);
    // In the second round it is never the nearest: two crates weigh two at the least.
    const second = [0, 0, 0, 0];
    for (let seed = 0; seed < 200; seed++) for (const s of loads(2, seed)) second[sum(s.theirs) - 1]++;
    expect(second[0]).toBe(0);
    for (const n of second.slice(1)) expect(n).toBeGreaterThan(130);
  });

  it("has its holds numbered from the middle out, on either side", () => {
    const s = startLevelLoad(1, 0, 0);
    // From the left as the child sees them: the nose points to the left.
    expect([0, 1, 2, 3].map((i) => holdStep({ side: "nose" }, i))).toEqual([4, 3, 2, 1]);
    expect([0, 1, 2, 3].map((i) => holdStep({ side: "tail" }, i))).toEqual([1, 2, 3, 4]);
    expect(["nose", "tail"]).toContain(s.side);
  });
});

describe("how she tips", () => {
  it("is to the side that weighs more, a crate counting for as many steps as it stands out from the middle", () => {
    const s = startLevelLoad(3, 1, 0);
    const tip = (side: "nose" | "tail", theirs: number[], ours: number[]) => tipOf({ ...s, side, theirs, ours });
    // Down at the tail is more than nothing, and down at the nose less.
    expect(tip("nose", [3], [])).toBe(3);
    expect(tip("tail", [3], [])).toBe(-3);
    expect(tip("nose", [2], [1, 1])).toBe(0);
    expect(tip("tail", [1, 3], [4])).toBe(0);
    expect(tip("nose", [2], [4])).toBe(-2);
    expect(tip("tail", [2], [4])).toBe(2);
  });
});

describe("Level Load", () => {
  it("comes level when the crates are where they belong, three times", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { state, events, took } = play(round, seed, knows);
        expect(state.phase).toBe("done");
        expect(took).toBeLessThan(40);
        expect(of(events, "tips")).toEqual([]);
        const level = of(events, "level");
        expect(level).toHaveLength(3);
        for (const [i, e] of level.entries()) {
          expect(sum(e.ours)).toBe(sum(e.theirs));
          expect(e.left).toBe(2 - i);
        }
        expect(of(events, "ask").map((e) => e.first)).toEqual([true, false, false]);
        expect(of(events, "put")).toHaveLength(round === 3 ? 6 : 3);
        expect(events.slice(-2)).toEqual([{ type: "finish" }, { type: "done", passed: true }]);
      }
    }
  });

  it("tells which end is down and whether the crates belong nearer or further out, and that is true", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4, 5]) {
        const { state, events } = play(round, seed, triesAll(), {
          look: (s, told) => {
            for (const e of told) {
              if (e.type !== "tips") continue;
              const tip = tipOf(s);
              expect(tip).not.toBe(0);
              expect(e.down).toBe(tip > 0 ? "tail" : "nose");
              expect(e.go).toBe(sum(s.ours) > sum(s.theirs) ? "nearer" : "further");
              expect(s.ours).toHaveLength(s.crates);
            }
          },
        });
        expect(state.phase, `${round} ${seed}`).toBe("done");
        expect(of(events, "tips").length).toBeGreaterThan(0);
      }
    }
  });

  it("puts a crate where the child taps, moves the one that is aboard there, and takes one out again", () => {
    // One crate: it goes in, and with none in hand it hops over to the next hold that is tapped.
    let s: LevelLoadState = { ...tickLevelLoad(startLevelLoad(1, 1, 0), 0.05).state, side: "tail", theirs: [3] };
    let step = tapHold(s, 0);
    expect(step.state.ours).toEqual([1]);
    expect(step.events.slice(0, 2)).toEqual([{ type: "put", at: 1, left: 0 }, { type: "tips", down: "nose", go: "further" }]);
    step = tapHold(step.state, 3);
    expect(step.state.ours).toEqual([4]);
    expect(step.events.slice(0, 2)).toEqual([{ type: "move", from: 1, at: 4 }, { type: "tips", down: "tail", go: "nearer" }]);
    // Two of those, and the right one is lit.
    expect(step.events.slice(2)).toEqual([{ type: "glow" }]);
    expect(levelHelp(step.state)).toEqual({ hold: 2, press: "left" });
    step = tapHold(step.state, 2);
    expect(step.state.phase).toBe("rest");
    expect(step.events).toEqual([{ type: "move", from: 4, at: 3 }, { type: "level", theirs: [3], ours: [3], left: 2 }]);

    // Two crates: the first tips her less, the second brings her level; a tap on one that is aboard takes it out.
    s = { ...tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state, side: "nose", theirs: [3] };
    step = tapHold(s, 2);
    expect(step.state.ours).toEqual([2]);
    expect(step.events).toEqual([{ type: "put", at: 2, left: 1 }]);
    step = tapHold(step.state, 2);
    expect(step.state.ours).toEqual([2, 2]);
    expect(step.events).toEqual([{ type: "put", at: 2, left: 0 }, { type: "tips", down: "nose", go: "nearer" }]);
    step = tapHold(tapHold(s, 0).state, 3);
    expect(step.state.ours).toEqual([4, 1]);
    expect(step.events).toEqual([{ type: "put", at: 1, left: 0 }, { type: "tips", down: "nose", go: "nearer" }, { type: "glow" }]);
    step = tapHold(step.state, 0);
    expect(step.state.ours).toEqual([1]);
    expect(step.events).toEqual([{ type: "take", at: 4 }]);
    step = tapHold(step.state, 2);
    expect(step.state.phase).toBe("rest");
    // Both in one hold will do.
    s = { ...tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state, side: "nose", theirs: [2] };
    step = tapHold(tapHold(s, 3).state, 3);
    expect(step.state.ours).toEqual([1, 1]);
    expect(step.state.phase).toBe("rest");
  });

  it("is not done while a crate is left on the ground, even if she is level; then, or if she is down at Milo's end already, a tap on the one aboard takes it out", () => {
    const s: LevelLoadState = { ...tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state, side: "tail", theirs: [3] };
    const level = tapHold(s, 2);
    expect(tipOf(level.state)).toBe(0);
    expect(level.state.phase).toBe("play");
    expect(level.events).toEqual([{ type: "put", at: 3, left: 1 }, { type: "spare", over: false }]);
    const over = tapHold(s, 3);
    expect(over.events).toEqual([{ type: "put", at: 4, left: 1 }, { type: "spare", over: true }]);
    for (const [{ state }, at] of [[level, 2], [over, 3]] as const) {
      const out = tapHold(state, at);
      expect(out.state.ours).toEqual([]);
      expect(out.events).toEqual([{ type: "take", at: at + 1 }]);
      // That did not come out: two of those, and the next step is lit.
      expect(out.state.tries).toBe(1);
      const again = tapHold(out.state, at);
      expect(again.events.slice(2)).toEqual([{ type: "glow" }]);
      // On an empty hold the other one is put in as before.
      expect(tapHold(state, 0).state.ours).toEqual([at + 1, 1]);
    }
  });

  it("lets the one hop over that helps, when two are aboard and an empty hold is tapped", () => {
    const s: LevelLoadState = { ...tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state, side: "tail", theirs: [3] };
    for (const ours of [[1, 4], [4, 1]]) {
      const { state, events } = tapHold({ ...s, ours }, 1);
      expect(state.ours).toEqual([1, 2]);
      expect(events).toEqual([{ type: "move", from: 4, at: 2 }, { type: "level", theirs: [3], ours: [1, 2], left: 2 }]);
    }
    // Where one stands already, the other hops to it if that is just right; otherwise the one that is tapped comes out.
    expect(tapHold({ ...s, theirs: [2], ours: [1, 4] }, 0).events[0]).toEqual({ type: "move", from: 4, at: 1 });
    expect(tapHold({ ...s, theirs: [2], ours: [1, 4] }, 3).events[0]).toEqual({ type: "take", at: 4 });
    // The one further out if she is down at Milo's end, and the one further in if she is not.
    expect(tapHold({ ...s, ours: [3, 4] }, 1).events[0]).toEqual({ type: "move", from: 4, at: 2 });
    expect(tapHold({ ...s, theirs: [4], ours: [2, 1] }, 2).events[0]).toEqual({ type: "move", from: 2, at: 3 });
  });

  it("shows the way from wherever the crates are, with as few moves as can be", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 0; seed < 25; seed++) {
        const start = { ...tickLevelLoad(startLevelLoad(round, seed, 0), 0.05).state, lit: true };
        const total = sum(start.theirs);
        const aboard = start.crates === 1 ? [[], [1], [2], [3], [4]] : [[], [1], [2], [3], [4], [1, 1], [4, 4], [1, 4], [4, 1], [2, 3], [3, 3]];
        for (const ours of aboard) {
          if (ours.length === start.crates && sum(ours) === total) continue;
          for (const pick of [0, 3]) {
            let s: LevelLoadState = { ...start, ours, pick };
            let taps = 0;
            for (let i = 0; s.phase === "play"; i++) {
              expect(i).toBeLessThan(24);
              const help = levelHelp(s)!;
              if (help.press === "go") {
                expect(s.pick).toBe(help.hold);
                taps++;
              }
              const step = pressLevel(s, help.press);
              expect(of(step.events, "tips")).toEqual([]);
              expect(of(step.events, "spare")).toEqual([]);
              s = step.state;
              if (s.phase === "play") s = { ...s, lit: true };
            }
            // Take out and put in again, for each that stands wrong.
            const right = ways(start.crates, total).map((way) => {
              const rest = [...way];
              return ours.filter((step) => (rest.includes(step) ? (rest.splice(rest.indexOf(step), 1), false) : true)).length;
            });
            const wrong = Math.min(...right);
            expect(taps, `${ours} against ${start.theirs}`).toBeLessThanOrEqual(start.crates - ours.length + 2 * wrong);
          }
        }
      }
    }
  });

  it("is told again after every quiet while, and lit after a longer one, for a child who only waits", () => {
    for (const round of [1, 2, 3]) {
      let last = 0;
      let quietest = 0;
      const { state, events, took } = play(round, 5, waits, { look: (s, told) => told.length > 0 && ([quietest, last] = [Math.max(quietest, s.time - last), s.time]) });
      expect(state.phase).toBe("done");
      expect(took).toBeLessThan(110);
      expect(of(events, "glow")).toHaveLength(3);
      expect(of(events, "tips")).toEqual([]);
      expect(quietest).toBeLessThan(FAIR.remindAfter + 0.3);
      expect(of(events, "remind").length).toBeGreaterThanOrEqual(Math.floor(QUAY.litTime / FAIR.remindAfter) * 3);
    }
  });

  it("keeps the light on while there is still something to do for a turn that is lit", () => {
    // Taking a crate out, or putting one of two in, is a step on the way: the next one is lit as well.
    const s: LevelLoadState = { ...tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state, side: "tail", theirs: [4], ours: [4], lit: true, tries: 2 };
    const out = tapHold(s, levelHelp(s)!.hold);
    expect(out.state.ours).toEqual([]);
    expect(out.state.lit).toBe(true);
    const half = tapHold(out.state, levelHelp(out.state)!.hold);
    expect(half.state.ours).toHaveLength(1);
    expect(half.state.lit).toBe(true);
    expect(tapHold(half.state, levelHelp(half.state)!.hold).state.phase).toBe("rest");
  });

  it("does nothing between two loads, nor for a hold there is none of, and stops at the ends of the row", () => {
    let s = tickLevelLoad(startLevelLoad(1, 3, 0), 0.05).state;
    for (const nothing of [-1, 4, 1.5, NaN]) expect(tapHold(s, nothing)).toEqual({ state: s, events: [] });
    s = pressLevel(pressLevel(s, "left").state, "right").state;
    for (const nothing of ["up", "down"] as const) expect(pressLevel(s, nothing)).toEqual({ state: s, events: [] });
    for (let i = 0; i < 6; i++) s = pressLevel(s, "right").state;
    expect(s.pick).toBe(3);
    for (let i = 0; i < 6; i++) s = pressLevel(s, "left").state;
    expect(s.pick).toBe(0);
    s = tapHold(s, hold(s, s.theirs[0])).state;
    expect(s.phase).toBe("rest");
    for (const press of ["left", "right", "go"] as const) expect(pressLevel(s, press)).toEqual({ state: s, events: [] });
    expect(tapHold(s, 0)).toEqual({ state: s, events: [] });
    expect(levelHelp({ ...s, lit: true })).toBeNull();
  });

  it("begins a new quiet while with every tap, also one that only puts the first of two in, and shows nothing before it is lit", () => {
    const start = tickLevelLoad(startLevelLoad(3, 1, 0), 0.05).state;
    const s: LevelLoadState = { ...start, side: "tail", theirs: [4] };
    const told = (from: LevelLoadState, first: number) => {
      let [state, now] = [from, from.time];
      while (now < 60) {
        const step = tickLevelLoad(state, (now += 0.05));
        state = step.state;
        if (Math.abs(now - first) < 0.03) state = tapHold(state, 0).state;
        else if (step.events.some((e) => e.type === "remind")) return now;
        expect(levelHelp(state)).toBeNull();
      }
      return Infinity;
    };
    expect(told(s, Infinity)).toBeCloseTo(FAIR.remindAfter, 0);
    expect(told(s, 8)).toBeCloseTo(8 + FAIR.remindAfter, 0);
  });

  it("is the same from the same seed and at any number of pictures a second, and stands still while the game is paused", () => {
    for (const round of [1, 2, 3]) {
      expect(play(round, 5, triesAll())).toEqual(play(round, 5, triesAll()));
      const runs = [30, 45, 60, 90, 144].map((fps) => play(round, 9, triesAll(), { fps }));
      for (const r of runs) {
        expect(r.events).toEqual(runs[0].events);
        expect(Math.abs(r.took - runs[0].took)).toBeLessThan(1);
      }
    }
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(loads(2, seed).map((s) => [s.theirs, s.side])))).size).toBeGreaterThan(4);
    const s = tickLevelLoad(startLevelLoad(1, 5, 0), 0.05).state;
    expect(tickLevelLoad(s, 100).state.played - s.played).toBeLessThan(0.11);
    expect(startLevelLoad(0, 1, 0).theirs).toEqual(startLevelLoad(1, 1, 0).theirs);
    expect(startLevelLoad(8, 1, 0).theirs).toEqual(startLevelLoad(3, 1, 0).theirs);
  });
});
