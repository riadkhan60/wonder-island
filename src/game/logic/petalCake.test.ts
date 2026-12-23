import { describe, expect, it } from "vitest";
import { SLICING, pressSlicing, sliceGlow, sliceToward, startSlicing, tickSlicing, type SliceEvent, type SlicePress, type SliceState } from "./petalCake";

const FRAME = 1 / 30;

function run(state: SliceState, seconds: number) {
  const events: SliceEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = tickSlicing(s, s.time + FRAME);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const press = (s: SliceState, ...presses: SlicePress[]) => presses.reduce((at, p) => pressSlicing(at, p).state, s);
const begin = (round: number, seed = 2) => run(startSlicing(round, seed, 0), 0.1).s;
function fair(state: SliceState): SliceState {
  let s = state;
  // It is never further round than there are ways to cut.
  for (let turn = 0; sliceToward(s) !== "go"; turn++) {
    expect(turn).toBeLessThan(20);
    s = press(s, sliceToward(s));
  }
  return s;
}
/** Plays a whole round, and tells of the asks and everything else that happened. */
function whole(round: number, seed: number) {
  let s = startSlicing(round, seed, 0);
  const events: SliceEvent[] = [];
  for (let i = 0; i < 3; i++) {
    const before = run(s, 0.1);
    const cut = pressSlicing(fair(before.s), "go");
    const after = run(cut.state, SLICING.show + (i === 2 ? SLICING.cheer : 0.1));
    events.push(...before.events, ...cut.events, ...after.events);
    s = after.s;
  }
  return { s, events, asks: events.filter((e): e is Extract<SliceEvent, { type: "ask" }> => e.type === "ask") };
}

describe("Petal Cake", () => {
  it("cuts a round, a square and a leaf-shaped cake into halves, each once, never with the cutter there already", () => {
    for (let seed = 0; seed < 40; seed++) {
      const { asks, events } = whole(1, seed);
      expect(asks.map((a) => a.shape).sort()).toEqual(["leaf", "round", "square"]);
      expect(events.filter((e) => e.type === "right")).toHaveLength(3);
      for (const a of asks) {
        expect(a.want).toBeGreaterThan(0);
        expect(a.want).toBeLessThan(SLICING.stops - 1);
      }
      expect(startSlicing(1, seed, 0).at).not.toBe(startSlicing(1, seed, 0).want);
      expect(startSlicing(2, seed, 0).at).not.toBe(startSlicing(2, seed, 0).want);
    }
  });

  it("shows which part is the bigger when the cut is not in the middle, and then brings the cake back whole", () => {
    const s = { ...begin(1), want: 2, at: 4 };
    const cut = pressSlicing(s, "go");
    expect(cut.events).toEqual([{ type: "cut" }, { type: "other", round: 1, bigger: "left", at: 4, want: 2 }]);
    expect(pressSlicing({ ...s, at: 0 }, "go").events[1]).toMatchObject({ bigger: "right" });
    const back = run(cut.state, SLICING.show + 0.1).s;
    expect(back).toMatchObject({ phase: "set", at: 4, want: 2, shape: s.shape, right: 0 });
  });

  it("makes quarters with a quarter turn of the cutter, and with nothing else", () => {
    const s = begin(2);
    for (const [at, degrees] of SLICING.angles.entries()) {
      const { events } = pressSlicing({ ...s, at }, "go");
      expect(events[1].type, `${degrees}`).toBe(degrees === 90 ? "right" : "other");
    }
  });

  it("serves one, two and three quarters, each once", () => {
    for (let seed = 0; seed < 20; seed++) expect(whole(3, seed).asks.map((a) => a.want).sort()).toEqual([1, 2, 3]);
    const s = { ...begin(3), want: 2 };
    expect(pressSlicing(s, "down").events).toEqual([{ type: "nudge" }]);
    expect(pressSlicing(press(s, "up"), "go").events).toEqual([{ type: "other", round: 3, bigger: null, at: 1, want: 2 }]);
    expect(pressSlicing(press(s, "up", "up"), "go").events[0]).toMatchObject({ type: "right", want: 2 });
    // The whole cake fits on the plate, and no more.
    const all = press(s, "up", "up", "up", "up");
    expect(all.at).toBe(4);
    expect(pressSlicing(all, "up").events).toEqual([{ type: "nudge" }]);
  });

  it("keeps the cutter on the table", () => {
    const s = begin(1);
    const right = press(s, ...Array<SlicePress>(9).fill("right"));
    expect(right.at).toBe(SLICING.stops - 1);
    expect(pressSlicing(right, "right").events).toEqual([{ type: "nudge" }]);
    expect(press(s, ...Array<SlicePress>(9).fill("left")).at).toBe(0);
    // The arrows for the other rounds do nothing here.
    expect(pressSlicing(s, "up")).toEqual({ state: s, events: [] });
  });

  it("takes no press while the parts lie side by side", () => {
    const lying = pressSlicing(begin(1), "go").state;
    for (const p of ["left", "right", "up", "down", "go"] as const) expect(pressSlicing(lying, p)).toEqual({ state: lying, events: [] });
  });

  it("lights the way after two tries, or after a long quiet while", () => {
    let s = begin(1);
    s = run(press(s, "go"), SLICING.show + 0.1).s;
    expect(sliceGlow(s)).toBeNull();
    const twice = run(press(s, "go"), SLICING.show + 0.1);
    expect(twice.events.filter((e) => e.type === "glow")).toHaveLength(1);
    expect(sliceGlow(twice.s)).toBe(sliceToward(twice.s));
    expect(run(begin(3), SLICING.glowTime + 0.5).events).toEqual([{ type: "glow", press: "up" }]);
  });

  it("finishes every round once, after its cheer, and does not play a pause through", () => {
    for (const round of [1, 2, 3]) {
      const { s, events } = whole(round, 4);
      expect(events.filter((e) => e.type === "done")).toEqual([{ type: "done", passed: true }]);
      expect(run(s, 1).events).toEqual([]);
    }
    const s = pressSlicing(begin(1), "go").state;
    expect(tickSlicing(s, s.time + 600).state.phase).toBe("show");
  });
});
