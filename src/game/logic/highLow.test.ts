import { describe, expect, it } from "vitest";
import { FAIR } from "./fairGame";
import { AIRFIELD_FRIENDS } from "../world/airfield/layout";
import { SKY_HIGH, callPlane, crewOf, highLowHelp, planeUp, pressHighLow, rightPlane, startHighLow, tickHighLow, turnOf, type HighLowEvent, type HighLowState } from "./highLow";
import { QUAY } from "./quayGame";

type Child = (s: HighLowState, i: number) => number | null;

/** Calls the right one, a moment after each question. */
const reads: Child = (s) => (s.played - s.since > 0.8 ? rightPlane(s) : null);
/** Calls all the others first. */
const guesses: Child = (s) => {
  if (s.played - s.since < 0.6) return null;
  const wrong = s.planes.findIndex((p, i) => !p.landed && i !== rightPlane(s) && !p.shown);
  return s.lit || wrong < 0 ? rightPlane(s) : wrong;
};
/** Does nothing till a plane is lit. */
const waits: Child = (s) => (s.lit ? rightPlane(s) : null);

function play(round: number, seed: number, child: Child, { fps = 30, most = 400, look }: { fps?: number; most?: number; look?: (s: HighLowState, events: readonly HighLowEvent[]) => void } = {}): { state: HighLowState; events: HighLowEvent[]; took: number } {
  let state = startHighLow(round, seed, 0);
  const events: HighLowEvent[] = [];
  let i = 0;
  while (state.phase !== "done" && i < most * fps) {
    const step = tickHighLow(state, ++i / fps);
    state = step.state;
    const told = [...step.events];
    const call = state.phase === "play" ? child(state, i) : null;
    if (call !== null) {
      const now = callPlane(state, call);
      state = now.state;
      told.push(...now.events);
    }
    events.push(...told);
    look?.(state, told);
  }
  return { state, events, took: i / fps };
}
const of = <T extends HighLowEvent["type"]>(events: readonly HighLowEvent[], type: T) => events.filter((e): e is Extract<HighLowEvent, { type: T }> => e.type === type);
const numbers = (s: HighLowState) => s.planes.map((p) => p.n);
/** The numbers of each question of a round, with its rule. */
function questions(round: number, seed: number): HighLowState[] {
  const all: HighLowState[] = [];
  play(round, seed, reads, { look: (s, events) => events.some((e) => e.type === "ask") && all.push(s) });
  return all;
}
const digits = (n: number) => [...String(n)].sort().join("");

describe("the planes that wait to land", () => {
  it("are five with whole hundreds, as high as their numbers: down they come, the lowest first", () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 60; seed++) {
      const s = startHighLow(1, seed, 0);
      expect(s.rule).toEqual({ kind: "lowest" });
      expect(s.planes).toHaveLength(5);
      expect(new Set(numbers(s)).size).toBe(5);
      for (const p of s.planes) {
        expect(p.n % 100).toBe(0);
        expect(p.n).toBeGreaterThanOrEqual(100);
        expect(p.n).toBeLessThanOrEqual(1000);
        expect(p.shown).toBe(true);
        seen.add(p.n);
      }
    }
    expect(seen.size).toBe(10);
    const { events } = play(1, 4, reads);
    const landed = of(events, "land").map((e) => e.n);
    expect(landed).toEqual([...landed].sort((a, b) => a - b));
    expect(landed).toHaveLength(5);
  });

  it("then five with hundreds and tens, out of the clouds, the highest first: some with the same hundreds, and some with more tens and fewer hundreds", () => {
    for (let seed = 0; seed < 60; seed++) {
      const s = startHighLow(2, seed, 0);
      expect(s.rule).toEqual({ kind: "highest" });
      expect(s.planes).toHaveLength(5);
      const all = numbers(s);
      expect(new Set(all).size).toBe(5);
      for (const p of s.planes) {
        expect(p.n % 10).toBe(0);
        expect(p.n % 100).not.toBe(0);
        expect(p.n).toBeLessThan(1000);
        expect(p.shown).toBe(false);
      }
      const pairs = all.flatMap((a) => all.filter((b) => b > a).map((b) => [a, b]));
      expect(pairs.some(([a, b]) => Math.floor(a / 100) === Math.floor(b / 100))).toBe(true);
      expect(pairs.some(([a, b]) => a % 100 > b % 100)).toBe(true);
    }
    const landed = of(play(2, 4, reads).events, "land").map((e) => e.n);
    expect(landed).toEqual([...landed].sort((a, b) => b - a));
  });

  it("and then four at a time, all with the same digits in other places: the lowest, the highest, and twice one that belongs between two others", () => {
    for (let seed = 0; seed < 40; seed++) {
      const all = questions(3, seed);
      expect(all.map((s) => s.rule.kind).slice(0, 2).sort()).toEqual(["highest", "lowest"]);
      expect(all.map((s) => s.rule.kind).slice(2)).toEqual(["between", "between"]);
      expect(new Set(all.map((s) => digits(s.planes[0].n))).size).toBe(4);
      for (const { planes, rule } of all) {
        expect(planes).toHaveLength(4);
        expect(new Set(planes.map((p) => p.n)).size).toBe(4);
        expect(new Set(planes.map((p) => digits(p.n))).size).toBe(1);
        for (const p of planes) {
          expect(p.n).toBeGreaterThan(100);
          expect(p.n).toBeLessThan(1000);
          expect(p.shown).toBe(false);
          expect(p.landed).toBe(false);
        }
        if (rule.kind !== "between") continue;
        const { low, high } = rule;
        // Exactly one flies between those two, and there is room for it to be seen there.
        const between = planes.filter((p) => p.n > low && p.n < high);
        expect(between).toHaveLength(1);
        expect(between[0].n - low).toBeGreaterThanOrEqual(10);
        expect(high - between[0].n).toBeGreaterThanOrEqual(10);
        expect(high - low).toBeGreaterThanOrEqual(60);
        expect(low).toBeGreaterThanOrEqual(100);
        expect(high).toBeLessThanOrEqual(1000);
        expect(low % 10 === 0 && high % 10 === 0).toBe(true);
        for (const p of planes) expect(p.n).not.toBe(low);
      }
    }
  });

  it("have the right one in every place, and between two others of every rank, about as often", () => {
    const many = 400;
    const spread = (counts: number[], of: number) => counts.forEach((n) => expect(Math.abs(n - of / counts.length), `${counts}`).toBeLessThan((of / counts.length) * 0.3));
    for (const round of [1, 2]) {
      const places = [0, 0, 0, 0, 0];
      for (let seed = 0; seed < many; seed++) places[rightPlane(startHighLow(round, seed, 0))]++;
      spread(places, many);
    }
    const places = [0, 0, 0, 0];
    const ranks = [0, 0, 0, 0];
    let lowestFirst = 0;
    for (let seed = 0; seed < 200; seed++) {
      questions(3, seed).forEach((s, i) => {
        const right = rightPlane(s);
        places[right]++;
        if (i === 0 && s.rule.kind === "lowest") lowestFirst++;
        if (s.rule.kind === "between") ranks[s.planes.filter((p) => p.n < s.planes[right].n).length]++;
      });
    }
    spread(places, 800);
    spread(ranks, 400);
    expect(lowestFirst).toBeGreaterThan(70);
    expect(lowestFirst).toBeLessThan(130);
  });

  it("never stand in a row from the lowest to the highest, or back, or their places would tell what their numbers should", () => {
    const inOrder: string[] = [];
    for (const round of [1, 2, 3]) {
      for (let seed = 0; seed < 300; seed++) {
        const start = startHighLow(round, seed, 0);
        for (const { planes } of round === 3 ? start.questions : [start]) {
          const row = planes.map((p) => p.n);
          const rises = row.filter((n, i) => i > 0 && n > row[i - 1]).length;
          if (rises === 0 || rises === row.length - 1) inOrder.push(`round ${round}: ${row}`);
        }
      }
    }
    expect(inOrder).toEqual([]);
  });

  it("fly as high as their numbers say, two metres to the hundred", () => {
    expect(planeUp(500) - planeUp(400)).toBeCloseTo(2, 6);
    expect(planeUp(1000) - planeUp(0)).toBeCloseTo(20, 6);
    expect(planeUp(100)).toBeGreaterThan(SKY_HIGH.least);
    for (const [a, b] of [[307, 370], [290, 410], [999, 1000]]) expect(planeUp(a)).toBeLessThan(planeUp(b));
  });
});

describe("who flies the planes", () => {
  it("are friends of the airfield, each once at a time, and never Yasmin, who calls from the tower", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      for (const round of [1, 2, 3]) {
        const crew = crewOf(startHighLow(round, seed, 0));
        expect(crew).toHaveLength(round === 3 ? 4 : 5);
        expect(new Set(crew).size).toBe(crew.length);
        for (const id of crew) {
          expect(AIRFIELD_FRIENDS).toContain(id);
          seen.add(id);
        }
      }
    }
    expect([...seen].sort()).toEqual(AIRFIELD_FRIENDS.filter((id) => id !== "yasmin").sort());
  });

  it("stay the same all through the first two rounds, and with every four new planes of the last another friend comes in every place", () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const round of [1, 2, 3]) {
        let state = startHighLow(round, seed, 0);
        const first = crewOf(state);
        const crews = [first];
        for (let now = 0; state.phase !== "done" && now < 60; ) {
          state = tickHighLow(state, (now += 1 / 20)).state;
          const before = crewOf(state);
          if (state.phase === "play") state = callPlane(state, rightPlane(state)).state;
          // Whoever is called is still the same while the plane comes down.
          expect(crewOf(state)).toEqual(before);
          if (crewOf(state).join() !== crews[crews.length - 1].join()) crews.push(crewOf(state));
        }
        expect(crews).toHaveLength(round === 3 ? 4 : 1);
        for (let i = 1; i < crews.length; i++) crews[i].forEach((id, column) => expect(id).not.toBe(crews[i - 1][column]));
      }
    }
  });

  it("knows which question of the last round the planes belong to, also while the one that was called comes down", () => {
    const start = startHighLow(3, 2, 0);
    expect(turnOf(start)).toBe(0);
    expect(turnOf(callPlane(start, rightPlane(start)).state)).toBe(0);
    expect(turnOf({ ...start, phase: "play", right: 2 })).toBe(2);
    expect(turnOf({ ...start, phase: "done", right: 4 })).toBe(3);
    expect(turnOf(startHighLow(1, 2, 0))).toBe(0);
  });
});

describe("High and Low", () => {
  it("brings them all down, one after another, for a child who reads the numbers", () => {
    for (const round of [1, 2, 3]) {
      const { state, events, took } = play(round, 7, reads);
      expect(state.phase).toBe("done");
      expect(state.need).toBe(round === 3 ? 4 : 5);
      expect(took).toBeLessThan(60);
      expect(of(events, "other")).toEqual([]);
      expect(of(events, "ask")).toHaveLength(state.need);
      expect(of(events, "ask").map((e) => e.first)).toEqual(Array.from({ length: state.need }, (_, i) => i === 0));
      const landed = of(events, "land");
      expect(landed).toHaveLength(state.need);
      expect(landed.map((e) => e.left)).toEqual(Array.from({ length: state.need }, (_, i) => state.need - 1 - i));
      expect(events.slice(-2)).toEqual([{ type: "finish" }, { type: "done", passed: true }]);
    }
  });

  it("sends a plane that is called too soon as high as it flies, says which way to look, and brings nothing down", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3]) {
        const { state, events } = play(round, seed, guesses, {
          look: (s, told) => {
            for (const e of told) {
              if (e.type !== "other") continue;
              const right = s.planes[rightPlane(s)].n;
              expect(e.n).not.toBe(right);
              expect(e.look).toBe(right < e.n ? "lower" : "higher");
              expect(e.rule).toEqual(s.rule);
              expect(s.planes.find((p) => p.n === e.n)).toEqual({ n: e.n, shown: true, landed: false });
            }
          },
        });
        expect(state.phase).toBe("done");
        // Two each time the planes are in the clouds, and then the right one is lit.
        expect(of(events, "other").length).toBe([0, 2, 8][round - 1]);
      }
    }
    // Every call is heard, the right ones too.
    const { events } = play(2, 1, guesses);
    expect(of(events, "call").length).toBe(of(events, "other").length + of(events, "land").length);
  });

  it("lights the right one after two of those, and then all fly as high as their numbers", () => {
    let s = startHighLow(2, 9, 0);
    s = tickHighLow(s, 0.05).state;
    const wrong = s.planes.map((_, i) => i).filter((i) => i !== rightPlane(s));
    expect(highLowHelp(s)).toBeNull();
    const once = callPlane(s, wrong[0]);
    expect(of(once.events, "glow")).toEqual([]);
    expect(once.state.planes.filter((p) => p.shown)).toHaveLength(1);
    const twice = callPlane(once.state, wrong[1]);
    expect(of(twice.events, "glow")).toHaveLength(1);
    expect(twice.state.planes.every((p) => p.shown)).toBe(true);
    expect(highLowHelp(twice.state)!.plane).toBe(rightPlane(s));
  });

  it("is told again after every quiet while, and lit after a longer one, for a child who only waits", () => {
    for (const round of [1, 2, 3]) {
      let last = 0;
      let quietest = 0;
      const { state, events, took } = play(round, 5, waits, {
        look: (s, told) => {
          if (told.length > 0) [quietest, last] = [Math.max(quietest, s.time - last), s.time];
          if (told.some((e) => e.type === "glow")) {
            expect(s.played - s.since === 0 || s.played - s.since >= QUAY.litTime - 0.1).toBe(true);
            expect(s.planes.every((p) => p.landed || p.shown)).toBe(true);
          }
        },
      });
      expect(state.phase).toBe("done");
      expect(took).toBeLessThan(170);
      expect(of(events, "glow")).toHaveLength(state.need);
      expect(of(events, "remind").length).toBeGreaterThanOrEqual(2 * state.need);
      expect(quietest).toBeLessThan(FAIR.remindAfter + 0.3);
    }
  });

  it("is played with the arrows and the big button as well, past the places that are empty by now; the help leads there from everywhere", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [3, 4]) {
        let state = startHighLow(round, seed, 0);
        const landed: number[] = [];
        for (let i = 1; i < 30 * 300 && state.phase !== "done"; i++) {
          state = tickHighLow(state, i / 30).state;
          if (state.phase !== "play") continue;
          expect(state.planes[state.pick].landed).toBe(false);
          // From wherever the child has wandered to.
          if (!state.lit) {
            state = pressHighLow(state, i % 7 < 4 ? "right" : "left").state;
            if (i % 20 === 0) state = { ...state, lit: true };
            continue;
          }
          const help = highLowHelp(state)!;
          expect(help.plane).toBe(rightPlane(state));
          const step = pressHighLow(state, help.press);
          expect(of(step.events, "other")).toEqual([]);
          if (help.press === "go") expect(of(step.events, "land")).toHaveLength(1);
          else expect(Math.abs(step.state.pick - help.plane)).toBeLessThan(Math.abs(state.pick - help.plane));
          landed.push(...of(step.events, "land").map((e) => e.n));
          state = step.state;
        }
        expect(state.phase).toBe("done");
        expect(landed).toHaveLength(state.need);
      }
    }
  });

  it("does nothing at all between two questions, or for a place that is empty or is none", () => {
    let s = tickHighLow(startHighLow(1, 3, 0), 0.05).state;
    for (const nothing of [-1, 5, 2.5, NaN]) expect(callPlane(s, nothing)).toEqual({ state: s, events: [] });
    expect(pressHighLow(s, "up")).toEqual({ state: s, events: [] });
    const right = rightPlane(s);
    s = callPlane(s, right).state;
    expect(s.phase).toBe("rest");
    expect(callPlane(s, (right + 1) % 5)).toEqual({ state: s, events: [] });
    expect(pressHighLow(s, "go")).toEqual({ state: s, events: [] });
    expect(highLowHelp({ ...s, lit: true })).toBeNull();
    for (let i = 1; s.phase !== "play"; i++) s = tickHighLow(s, 0.05 + i / 30).state;
    expect(callPlane(s, right)).toEqual({ state: s, events: [] });
  });

  it("keeps in the next question what has been shown, and puts the first plane that waits in front of the child", () => {
    const { state } = play(2, 6, guesses, { most: 6 });
    expect(state.planes.some((p) => p.shown && !p.landed)).toBe(true);
    let s = startHighLow(1, 2, 0);
    for (let i = 1; i < 2000 && s.phase !== "done"; i++) {
      const before = s.phase;
      s = tickHighLow(s, i / 30).state;
      if (before === "rest" && s.phase === "play") expect(s.pick).toBe(s.planes.findIndex((p) => !p.landed));
      if (s.phase === "play") s = callPlane(s, rightPlane(s)).state;
    }
    expect(s.phase).toBe("done");
  });

  it("lets the plane that was called land before four new ones come, and keeps nobody waiting while the same planes go on", () => {
    for (const round of [1, 2, 3]) {
      let state = startHighLow(round, 4, 0);
      let now = 0;
      const go = (seconds: number) => {
        for (const end = now + seconds; now < end; ) state = tickHighLow(state, (now += 1 / 30)).state;
      };
      go(1);
      state = callPlane(state, rightPlane(state)).state;
      const before = state.planes.map((p) => p.n);
      go(2.3);
      if (round < 3) {
        expect(state.phase, `round ${round}`).toBe("play");
        continue;
      }
      expect(state.phase).toBe("rest");
      go(0.8);
      expect(state.planes.map((p) => p.n)).toEqual(before);
      go(0.7);
      expect(state.phase).toBe("play");
      expect(state.planes.map((p) => p.n)).not.toEqual(before);
    }
  });

  it("is the same from the same seed and at any number of pictures a second, and stands still while the game is paused", () => {
    for (const round of [1, 2, 3]) {
      expect(play(round, 5, guesses)).toEqual(play(round, 5, guesses));
      expect(numbers(startHighLow(round, 6, 0))).not.toEqual(numbers(startHighLow(round, 5, 0)));
      const runs = [30, 45, 60, 90, 144].map((fps) => play(round, 9, guesses, { fps }));
      for (const r of runs) {
        expect(r.events).toEqual(runs[0].events);
        expect(Math.abs(r.took - runs[0].took)).toBeLessThan(1);
      }
    }
    const s = tickHighLow(startHighLow(1, 5, 0), 0.05).state;
    expect(tickHighLow(s, 100).state.played - s.played).toBeLessThan(0.11);
  });

  it("plays a round there is none of as the nearest there is", () => {
    expect(startHighLow(0, 1, 0).planes).toEqual(startHighLow(1, 1, 0).planes);
    expect(startHighLow(8, 1, 0).planes).toEqual(startHighLow(3, 1, 0).planes);
  });
});
