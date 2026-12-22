import { describe, expect, it } from "vitest";
import { MIRRORING, pressWings, startWings, tapWings, tickWings, wingGlow, wingPattern, type WingEvent, type WingState } from "./matchingWings";

const FRAME = 1 / 30;

function run(state: WingState, seconds: number) {
  const events: WingEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = tickWings(s, s.time + FRAME);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const begin = (round: number, seed = 1) => run(startWings(round, seed, 0), 0.1).s;
/** Paints every square until the wings match. */
function match(state: WingState) {
  const events: WingEvent[] = [];
  let s = state;
  for (let cell = 0; cell < s.pattern.length; cell++) {
    while (s.phase === "paint" && s.wing[cell] !== s.pattern[cell]) {
      const step = tapWings(s, cell);
      s = step.state;
      events.push(...step.events);
    }
  }
  return { s, events };
}

describe("Matching Wings", () => {
  it("paints wings that use every colour, leave some squares plain, and never match by being turned about", () => {
    for (const [i, plan] of MIRRORING.rounds.entries()) {
      for (let seed = 0; seed < 50; seed++) {
        for (let n = 0; n < plan.wings; n++) {
          const wing = wingPattern(i + 1, seed, n);
          expect(wing).toHaveLength(plan.rows * plan.cols);
          for (let color = 0; color <= plan.colors; color++) expect(wing).toContain(color);
          const at = (row: number, col: number) => wing[row * plan.cols + col];
          const cells = wing.map((_, k) => [Math.floor(k / plan.cols), k % plan.cols]);
          expect(cells.some(([r, c]) => at(r, c) !== at(r, plan.cols - 1 - c))).toBe(true);
          expect(cells.some(([r, c]) => at(r, c) !== at(plan.rows - 1 - r, c))).toBe(true);
        }
      }
    }
  });

  it("moves the brush with the arrows, out from the body to the right, and stays at the edges", () => {
    const s = begin(3);
    expect(s.at).toBe(0);
    expect(pressWings(s, "left")).toEqual({ state: s, events: [] });
    expect(pressWings(s, "up")).toEqual({ state: s, events: [] });
    expect(pressWings(s, "right").state.at).toBe(1);
    expect(pressWings(s, "down").state.at).toBe(3);
    let corner = s;
    for (let i = 0; i < 9; i++) corner = pressWings(pressWings(corner, "right").state, "down").state;
    expect(corner.at).toBe(11);
  });

  it("goes round the colours under the brush and back to plain, or under a finger", () => {
    const s = begin(3);
    const colors: number[] = [];
    let on = s;
    for (let i = 0; i < 4; i++) {
      const step = pressWings(on, "go");
      on = step.state;
      const paint = step.events[0];
      if (paint.type === "paint") {
        colors.push(paint.color);
        expect(paint.same).toBe(paint.color === s.pattern[0]);
      }
    }
    expect(colors).toEqual([1, 2, 3, 0]);
    const tapped = tapWings(s, 7).state;
    expect(tapped.wing[7]).toBe(1);
    expect(tapped.at).toBe(7);
    for (const nowhere of [-1, 12, 1.5]) expect(tapWings(s, nowhere)).toEqual({ state: s, events: [] });
  });

  it("lets the butterfly go as soon as its wings match, and brings the next with a plain wing", () => {
    const { s, events } = match(begin(1));
    expect(events[events.length - 1]).toEqual({ type: "match", flown: 1, need: 3 });
    expect(s.phase).toBe("flap");
    expect(tapWings(s, 0)).toEqual({ state: s, events: [] });
    expect(pressWings(s, "go")).toEqual({ state: s, events: [] });
    const next = run(s, MIRRORING.flap + 0.1);
    expect(next.events).toEqual([{ type: "ask", colors: 1, first: false }]);
    expect(next.s.wing.every((c) => c === 0)).toBe(true);
    expect(next.s.pattern).not.toEqual(s.pattern);
  });

  it("lights a square that does not match after a good many strokes or a long quiet while, and moves the light on", () => {
    const s = begin(2);
    const quiet = run(s, MIRRORING.glowTime + 0.5);
    const first = s.pattern.findIndex((c) => c !== 0);
    expect(quiet.events).toEqual([{ type: "glow", cell: first }]);
    let on = quiet.s;
    while (on.wing[first] !== on.pattern[first]) on = tapWings(on, first).state;
    expect(wingGlow(on)).toBeGreaterThan(first);
    // A child who only ever paints one square round and round gets the light too.
    let busy = s;
    const events: WingEvent[] = [];
    for (let i = 0; i < 40; i++) {
      const step = pressWings(busy, "go");
      busy = step.state;
      events.push(...step.events);
    }
    expect(events.filter((e) => e.type === "glow")).toHaveLength(1);
  });

  it("finishes each round after its butterflies, once", () => {
    for (const [i, plan] of MIRRORING.rounds.entries()) {
      let s = begin(i + 1, 9);
      const all: WingEvent[] = [];
      for (let n = 0; n < plan.wings; n++) {
        const done = match(s);
        const step = run(done.s, MIRRORING.flap + MIRRORING.cheer);
        s = step.s;
        all.push(...done.events, ...step.events);
      }
      expect(all.filter((e) => e.type === "match")).toHaveLength(plan.wings);
      expect(all.filter((e) => e.type === "done")).toEqual([{ type: "done", passed: true }]);
      expect(run(s, 1).events).toEqual([]);
    }
  });
});
