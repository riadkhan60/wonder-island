import { describe, expect, it } from "vitest";
import { BENCH, askedAgain, newBench, stirred, tickBench, tried, wellDone, type Bench, type BenchEvent, type BenchState } from "./workbench";

/** A little game to try the bench with: a turn is done when `say` is "yes", and a machine runs for a second first. */
interface Toy extends BenchState {
  say: "" | "yes" | "no";
  turn: number;
}
type ToyEvent = { type: "ask"; turn: number; first: boolean } | { type: "remind"; plain: boolean } | { type: "ran"; good: boolean };

const TOY: Bench<Toy, ToyEvent> = {
  ask: (s, first) => ({ type: "ask", turn: s.turn, first }),
  remind: (s) => ({ type: "remind", plain: !s.lit }),
  next: (s) => ({ ...s, turn: s.turn + 1, say: "" }),
  again: (s) => ({ ...s, say: "" }),
  run: (s) => {
    if (s.played - s.since < 1) return { state: s, events: [] };
    const good = s.say === "yes";
    return { state: good ? wellDone(s) : tried(s), events: [{ type: "ran", good }] };
  },
};

const start = (need = 2): Toy => ({ ...newBench(2, 7, 100, need), say: "", turn: 1 });
const set = (s: Toy, say: "yes" | "no"): Toy => ({ ...stirred(s), say, phase: "run" });

interface Heard {
  t: number;
  event: ToyEvent | BenchEvent;
}
function play(s: Toy, seconds: number, talking: (t: number) => boolean = () => false, dt = 1 / 60): { state: Toy; heard: Heard[] } {
  const heard: Heard[] = [];
  let now = s;
  const steps = Math.round(seconds / dt);
  for (let i = 1; i <= steps; i++) {
    const step = tickBench(now, s.time + i * dt, TOY, talking(i * dt));
    now = step.state;
    heard.push(...step.events.map((event) => ({ t: i * dt, event })));
  }
  return { state: now, heard };
}
const types = (heard: readonly Heard[]) => heard.map((h) => h.event.type);

describe("a game at one of the inventors' benches", () => {
  it("asks for its first turn at once, and for each next one after a rest", () => {
    const first = play(start(), 0.1);
    expect(first.heard.map((h) => h.event)).toEqual([{ type: "ask", turn: 1, first: true }]);
    const ran = play(set(first.state, "yes"), 6);
    expect(ran.heard.map((h) => h.event)).toEqual([
      { type: "ran", good: true },
      { type: "ask", turn: 2, first: false },
    ]);
    expect(ran.heard[1].t - ran.heard[0].t).toBeCloseTo(BENCH.rest, 1);
    expect(ran.state).toMatchObject({ phase: "play", right: 1, need: 2, tries: 0, lit: false, turn: 2 });
  });

  it("keeps the round the moment its last turn is done, before the cheer, and then is done", () => {
    const { state, heard } = play(set(play(start(1), 0.1).state, "yes"), 1.05);
    expect(types(heard)).toEqual(["ran", "finish"]);
    expect(state).toMatchObject({ right: 1, need: 1, phase: "finish" });
    const end = play(state, 5);
    expect(end.heard.map((h) => h.event)).toEqual([{ type: "done", passed: true }]);
    expect(end.heard[0].t).toBeCloseTo(BENCH.cheer, 1);
    expect(end.state.phase).toBe("done");
    // Nothing more happens after that.
    expect(play(end.state, 30).heard).toEqual([]);
  });

  it("takes a try that did not come out as just that: the same turn again after a rest, with the help lit after two", () => {
    const one = play(set(play(start(), 0.1).state, "no"), 6);
    expect(types(one.heard)).toEqual(["ran"]);
    expect(one.state).toMatchObject({ phase: "play", turn: 1, right: 0, tries: 1, lit: false });
    // It is theirs again sooner than a new turn is.
    expect(BENCH.again).toBeLessThan(BENCH.rest);
    const ran = one.heard[0].t;
    expect(play(set(play(start(), 0.1).state, "no"), ran + BENCH.again - 0.05).state.phase).toBe("rest");
    expect(play(set(play(start(), 0.1).state, "no"), ran + BENCH.again + 0.05).state.phase).toBe("play");
    const two = play(set(one.state, "no"), 6);
    expect(two.state).toMatchObject({ phase: "play", turn: 1, tries: 2, lit: true });
    // Once the turn is done, the next one starts afresh.
    expect(play(set(two.state, "yes"), 6).state).toMatchObject({ turn: 2, tries: 0, lit: false, right: 1 });
  });

  it("tells a child who does nothing what to do after a quiet spell, lights the help, and tells them again after each next one", () => {
    const { heard, state } = play(start(), 62);
    const told = heard.filter((h) => h.event.type === "remind");
    expect(told.length).toBeGreaterThanOrEqual(5);
    let last = 0;
    for (const h of told) {
      expect(h.t - last).toBeGreaterThan(7.9);
      expect(h.t - last).toBeLessThan(14);
      last = h.t;
    }
    // First what the game is about, and after that the very next step.
    expect(told.map((h) => (h.event as { plain: boolean }).plain)).toEqual([true, ...told.slice(1).map(() => false)]);
    expect(state.lit).toBe(true);
  });

  it("does not remind a child who is at it", () => {
    let s = play(start(), 0.1).state;
    for (let i = 0; i < 8; i++) {
      const on = play(s, 7);
      expect(types(on.heard)).toEqual([]);
      s = stirred(on.state);
    }
  });

  it("never reminds while somebody is talking, nor right after; but not even the longest talker keeps a child waiting for ever", () => {
    const busy = play(start(), 30, (t) => t > 6 && t < 13);
    const [first, second] = busy.heard.filter((h) => h.event.type === "remind");
    expect(first.t).toBeGreaterThan(13 + BENCH.hush - 0.05);
    expect(first.t).toBeLessThan(13 + BENCH.hush + 0.2);
    expect(second.t - first.t).toBeCloseTo(BENCH.quiet, 0);
    const chatter = play(start(), 60, () => true).heard.filter((h) => h.event.type === "remind");
    expect(chatter.length).toBeGreaterThanOrEqual(2);
    expect(chatter[0].t).toBeLessThan(BENCH.quiet + BENCH.longestHush + 0.5);
  });

  it("goes by the same clock at 30, 60, 90, 120 and 144 frames a second, and lets a long pause go by", () => {
    for (const rate of [30, 60, 90, 120, 144]) {
      const { heard } = play(set(play(start(1), 0.1).state, "yes"), 8, undefined, 1 / rate);
      expect(types(heard), `${rate}`).toEqual(["ran", "finish", "done"]);
      expect(Math.abs(heard[2].t - 1 - BENCH.cheer), `${rate}`).toBeLessThan(0.08);
    }
    const s = play(start(), 0.1).state;
    const later = tickBench(s, s.time + 3600, TOY, false);
    expect(later.events).toEqual([]);
    expect(later.state.played - s.played).toBeLessThan(0.2);
  });

  it("asks once more when it is asked to", () => {
    const s = play(start(), 20).state;
    const { state, heard } = play(askedAgain(s), 0.1);
    expect(heard.map((h) => h.event)).toEqual([{ type: "ask", turn: 1, first: false }]);
    expect(state.lit).toBe(s.lit);
  });

  it("plays a round there is none of as the nearest there is", () => {
    expect([-3, 0, 1, 2, 3, 4, 99].map((round) => newBench(round, 1, 0, 1).round)).toEqual([1, 1, 1, 2, 3, 3, 3]);
  });
});
