import { describe, expect, it } from "vitest";
import { DOUBLING, chooseDoubling, dewGlow, dewToward, pressDoubling, startDoubling, tickDoubling, type DewEvent, type DewPress, type DewState } from "./doubleDew";

const FRAME = 1 / 30;

function run(state: DewState, seconds: number) {
  const events: DewEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = tickDoubling(s, s.time + FRAME);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const press = (s: DewState, ...presses: DewPress[]) => presses.reduce((at, p) => pressDoubling(at, p).state, s);
const begin = (round: number, seed = 3) => run(startDoubling(round, seed, 0), 0.1).s;
function level(state: DewState): DewState {
  let s = state;
  while (dewToward(s) !== "go") s = press(s, dewToward(s));
  return s;
}

describe("Double Dew", () => {
  it("has the child make the second leaf the same as the first, and says the double", () => {
    const s = begin(1);
    expect(s.right).toBe(0);
    expect(s.left).toBeGreaterThanOrEqual(1);
    expect(s.left).toBeLessThanOrEqual(5);
    const up = pressDoubling(s, "up");
    expect(up.events).toEqual([{ type: "drop", way: "on", left: s.left, right: 1 }]);
    const right = pressDoubling(level(s), "go");
    expect(right.events).toEqual([{ type: "right", one: s.left, both: 2 * s.left, done: 1, need: 3 }]);
  });

  it("says what the leaves are when they are not the same, and takes nothing away", () => {
    const s = { ...begin(1), left: 4, one: 4 };
    const three = press(s, "up", "up", "up");
    const other = pressDoubling(three, "go");
    expect(other.events).toEqual([{ type: "other", left: 4, right: 3 }]);
    expect(run(other.state, DOUBLING.shine + 0.1).s).toMatchObject({ phase: "set", left: 4, right: 3, done: 0 });
  });

  it("asks for three different doubles, and never offers the same number twice", () => {
    for (let seed = 0; seed < 60; seed++) {
      let s = begin(2, seed);
      const ones: number[] = [];
      for (let i = 0; i < 3; i++) {
        ones.push(s.one);
        expect(s.left).toBe(s.one);
        expect(s.right).toBe(s.one);
        expect(new Set(s.choices).size).toBe(3);
        expect(s.choices).toContain(2 * s.one);
        for (const n of s.choices) expect(n).toBeGreaterThan(0);
        s = run(chooseDoubling(s, 2 * s.one).state, DOUBLING.shine + 0.1).s;
      }
      expect(new Set(ones).size).toBe(3);
      expect(s.phase).toBe("finish");
    }
  });

  it("goes over one leaf's drops after another number, and leaves that number out", () => {
    const s = begin(2);
    const other = s.choices.find((n) => n !== 2 * s.one)!;
    const slip = chooseDoubling(s, other);
    expect(slip.events).toEqual([{ type: "slip", chosen: other, one: s.one }]);
    const again = run(slip.state, DOUBLING.shine + 0.1).s;
    expect(again).toMatchObject({ phase: "set", tried: [other], one: s.one });
    expect(chooseDoubling(again, other)).toEqual({ state: again, events: [] });
    expect(pressDoubling(again, "go")).toEqual({ state: again, events: [] });
  });

  it("rolls drops across to share them in half, and back, and never loses one", () => {
    const s = begin(3);
    const all = s.left;
    expect(all).toBe(2 * s.one);
    expect(all).toBeLessThanOrEqual(DOUBLING.most);
    expect(pressDoubling(s, "left").events).toEqual([{ type: "nudge", why: "empty" }]);
    const over = press(s, "right", "right", "left");
    expect(over.left + over.right).toBe(all);
    expect(over.right).toBe(1);
    expect(pressDoubling(level(s), "go").events[0]).toMatchObject({ type: "right", one: s.one, both: all });
    // Rolled too far, the way back is to the left.
    expect(dewToward(press(s, ...Array<DewPress>(all).fill("right")))).toBe("left");
  });

  it("nudges at an empty leaf and at a full one", () => {
    const s = begin(1);
    expect(pressDoubling(s, "down").events).toEqual([{ type: "nudge", why: "empty" }]);
    const full = press(s, ...Array<DewPress>(30).fill("up"));
    expect(full.right).toBe(DOUBLING.most);
    expect(pressDoubling(full, "up").events).toEqual([{ type: "nudge", why: "full" }]);
  });

  it("takes no press while the leaves shine", () => {
    const shining = pressDoubling(level(begin(1)), "go").state;
    for (const p of ["left", "right", "up", "down", "go"] as const) expect(pressDoubling(shining, p)).toEqual({ state: shining, events: [] });
  });

  it("lights the way after two tries, or a long quiet while, and the light leads there", () => {
    const s = { ...begin(1), left: 3, one: 3 };
    const once = run(press(s, "go"), DOUBLING.shine + 0.1).s;
    expect(dewGlow(once)).toBeNull();
    const twice = run(press(once, "go"), DOUBLING.shine + 0.1);
    expect(twice.events.filter((e) => e.type === "glow")).toEqual([{ type: "glow", press: "up", answer: null }]);
    expect(dewGlow(twice.s)).toBe("up");
    expect(dewGlow(level(twice.s))).toBe("go");
    const quiet = run(begin(2), DOUBLING.glowTime + 0.5);
    expect(quiet.events).toEqual([{ type: "glow", press: null, answer: 2 * quiet.s.one }]);
  });

  it("finishes every round once, after its cheer", () => {
    for (const round of [1, 2, 3]) {
      let s = begin(round);
      const all: DewEvent[] = [];
      for (let i = 0; i < 3; i++) {
        s = round === 2 ? chooseDoubling(s, 2 * s.one).state : press(level(s), "go");
        const step = run(s, DOUBLING.shine + DOUBLING.cheer);
        s = step.s;
        all.push(...step.events);
      }
      expect(all.filter((e) => e.type === "done")).toEqual([{ type: "done", passed: true }]);
      expect(run(s, 2).events).toEqual([]);
    }
  });

  it("does not play a long pause through", () => {
    const s = begin(1);
    expect(tickDoubling(s, s.time + 900).events).toEqual([]);
  });
});
