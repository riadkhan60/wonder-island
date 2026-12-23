import { describe, expect, it } from "vitest";
import { PLANTING, choosePlanting, plantGlow, plantToward, pressPlanting, seededRows, startPlanting, tickPlanting, type PlantEvent, type PlantPress, type PlantState } from "./seedRows";

const FRAME = 1 / 30;

function run(state: PlantState, seconds: number) {
  const events: PlantEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = tickPlanting(s, s.time + FRAME);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const press = (s: PlantState, ...presses: PlantPress[]) => presses.reduce((at, p) => pressPlanting(at, p).state, s);
const begin = (round: number, seed = 5) => run(startPlanting(round, seed, 0), 0.1).s;
/** Sets the rows to what was asked for, whatever they are, and plants them. */
function plantIt(state: PlantState): PlantState {
  let s = state;
  while (plantToward(s) !== "go") s = press(s, plantToward(s));
  return press(s, "go");
}
const COUNTED = (PLANTING.mostRows + 2) * PLANTING.row;

describe("Seed Rows", () => {
  it("asks for rows that can be counted in steps, three to a round and all different", () => {
    for (let seed = 0; seed < 40; seed++) {
      for (const round of [1, 2, 3]) {
        let s = startPlanting(round, seed, 0);
        const asks: PlantEvent[] = [];
        for (let i = 0; i < 3; i++) {
          const step = run(s, 0.1);
          asks.push(...step.events.filter((e) => e.type === "ask"));
          s = round === 2 ? choosePlanting(step.s, step.s.ask.rows * step.s.ask.each).state : plantIt(step.s);
          const after = run(s, COUNTED + PLANTING.rest);
          asks.push(...after.events.filter((e) => e.type === "ask"));
          s = after.s;
        }
        expect(asks).toHaveLength(3);
        expect(new Set(asks.map((a) => JSON.stringify([a.type === "ask" && a.rows, a.type === "ask" && a.each]))).size).toBe(3);
        for (const a of asks) {
          if (a.type !== "ask") continue;
          expect(a.total).toBe(a.rows * a.each);
          expect(a.rows).toBeGreaterThanOrEqual(2);
          expect(a.rows).toBeLessThanOrEqual(PLANTING.mostRows);
          expect(round === 3 ? [2, 3, 4, 5] : [2, 5, 10]).toContain(a.each);
        }
        expect(["finish", "done"]).toContain(s.phase);
      }
    }
  });

  it("counts what was planted a row at a time, in steps, and then says it is right", () => {
    const s = begin(1);
    const planted = plantIt(s);
    const { events } = run(planted, COUNTED);
    const rows = events.filter((e) => e.type === "row");
    expect(rows).toEqual(Array.from({ length: s.ask.rows }, (_, i) => ({ type: "row", row: i + 1, total: (i + 1) * s.ask.each })));
    expect(events.find((e) => e.type === "right")).toEqual({ type: "right", ...s.ask, total: s.ask.rows * s.ask.each, right: 1, need: 3 });
  });

  it("counts other rows just the same, says what they are, and lets the child go on from there", () => {
    const s = begin(1);
    const { s: after, events } = run(press(s, "go"), COUNTED + PLANTING.rest);
    expect(events.filter((e) => e.type === "row")).toHaveLength(1);
    expect(events.find((e) => e.type === "other")).toMatchObject({ rows: 1, each: s.each, total: s.each, ask: s.ask });
    expect(events.some((e) => e.type === "right" || e.type === "ask")).toBe(false);
    expect(after).toMatchObject({ phase: "set", rows: 1, each: s.each, ask: s.ask, right: 0 });
    // As many rows as he asked for, but too few seeds in each, are not what he asked for either.
    let rowsOnly = s;
    while (rowsOnly.rows < s.ask.rows) rowsOnly = press(rowsOnly, "up");
    expect(run(press(rowsOnly, "go"), COUNTED).events.some((e) => e.type === "other")).toBe(true);
  });

  it("nudges at the ends of the patch and goes no further", () => {
    const s = begin(1);
    expect(pressPlanting(s, "down").events).toEqual([{ type: "nudge", why: "rows-least" }]);
    const full = press(s, ...Array<PlantPress>(9).fill("up"), ...Array<PlantPress>(12).fill("right"));
    expect(full).toMatchObject({ rows: PLANTING.mostRows, each: PLANTING.mostEach });
    expect(pressPlanting(full, "up").events).toEqual([{ type: "nudge", why: "rows-most" }]);
    expect(pressPlanting(full, "right").events).toEqual([{ type: "nudge", why: "each-most" }]);
    const one = press(s, ...Array<PlantPress>(12).fill("left"));
    expect(one.each).toBe(1);
    expect(pressPlanting(one, "left").events).toEqual([{ type: "nudge", why: "each-least" }]);
  });

  it("takes no press while the rows are being counted", () => {
    const planting = press(begin(1), "go");
    for (const p of ["left", "right", "up", "down", "go"] as const) expect(pressPlanting(planting, p)).toEqual({ state: planting, events: [] });
  });

  it("shows a planted patch in the second round, with three numbers, one of them how many there are", () => {
    for (let seed = 0; seed < 40; seed++) {
      const s = begin(2, seed);
      const total = s.ask.rows * s.ask.each;
      expect([s.rows, s.each]).toEqual([s.ask.rows, s.ask.each]);
      expect(new Set(s.choices).size).toBe(3);
      expect(s.choices).toContain(total);
      for (const n of s.choices) expect(n).toBeGreaterThan(0);
      // The arrows change nothing here.
      expect(pressPlanting(s, "up")).toEqual({ state: s, events: [] });
    }
  });

  it("has the right number as often the smallest or the biggest as the one between, so that its size gives nothing away", () => {
    const places = new Map<number, number[]>();
    for (let seed = 0; seed < 900; seed++) {
      const { ask, choices } = begin(2, seed * 7919);
      const at = [...choices].sort((a, b) => a - b).indexOf(ask.rows * ask.each);
      const row = places.get(ask.rows) ?? [0, 0, 0];
      row[at]++;
      places.set(ask.rows, row);
    }
    for (const [rows, times] of places) {
      const all = times[0] + times[1] + times[2];
      // Of two rows there is only one row less to offer, so it cannot be the biggest of the three.
      const can = rows > 2 ? [0, 1, 2] : [0, 1];
      for (const place of can) expect(times[place] / all, `${rows} rows, place ${place}`).toBeGreaterThan(0.75 / can.length);
    }
    expect([...places.keys()].sort()).toEqual([2, 3, 4, 5].filter((rows) => rows >= PLANTING.askRows[0] && rows <= PLANTING.askRows[1]));
  });

  it("counts the rows together after another number, and does not ask that number again", () => {
    const s = begin(2);
    const total = s.ask.rows * s.ask.each;
    const other = s.choices.find((n) => n !== total)!;
    const chosen = choosePlanting(s, other);
    expect(chosen.events).toEqual([{ type: "slip", chosen: other, total }]);
    const { s: after, events } = run(chosen.state, COUNTED + PLANTING.rest);
    expect(events.filter((e) => e.type === "row")).toHaveLength(s.ask.rows);
    expect(events.some((e) => e.type === "other")).toBe(false);
    expect(after).toMatchObject({ phase: "set", ask: s.ask, tried: [other], right: 0 });
    expect(choosePlanting(after, other)).toEqual({ state: after, events: [] });
    expect(choosePlanting(after, 999)).toEqual({ state: after, events: [] });
    expect(run(choosePlanting(after, total).state, COUNTED).events.some((e) => e.type === "right")).toBe(true);
  });

  it("shares seeds out in the third round: how many are left over, and how many are missing", () => {
    const s = begin(3);
    expect(s.each).toBe(s.ask.each);
    expect(pressPlanting(s, "right")).toEqual({ state: s, events: [] });
    const few = run(press(s, "go"), COUNTED).events.find((e) => e.type === "other");
    expect(few).toMatchObject({ left: (s.ask.rows - 1) * s.ask.each });
    let many = s;
    while (many.rows <= s.ask.rows && many.rows < PLANTING.mostRows) many = press(many, "up");
    if (many.rows > s.ask.rows) expect(run(press(many, "go"), COUNTED).events.find((e) => e.type === "other")).toMatchObject({ left: -s.ask.each });
  });

  it("plants no more seeds in the third round than Anton has: the rows they do not reach stay empty, and are not counted", () => {
    for (let seed = 0; seed < 20; seed++) {
      const s = begin(3, seed);
      const all = s.ask.rows * s.ask.each;
      for (let rows = 1; rows <= PLANTING.mostRows; rows++) {
        const laid = { ...s, rows };
        // Until Plant is pressed they are all in his hand.
        expect(seededRows(laid)).toBe(0);
        const planted = press(laid, "go");
        expect(seededRows(planted)).toBe(Math.min(rows, s.ask.rows));
        const { events } = run(planted, COUNTED);
        const totals = events.flatMap((e) => (e.type === "row" ? [e.total] : []));
        expect(totals, `${rows} rows for ${all} seeds`).toEqual(Array.from({ length: Math.min(rows, s.ask.rows) }, (_, i) => (i + 1) * s.ask.each));
        expect(Math.max(...totals)).toBeLessThanOrEqual(all);
        const other = events.find((e) => e.type === "other");
        if (rows === s.ask.rows) expect(other).toBeUndefined();
        // What is told of the rest is still how many are over, or missing.
        else expect(other).toMatchObject({ rows, total: Math.min(rows * s.ask.each, all), left: all - rows * s.ask.each });
      }
    }
  });

  it("has seeds in every row laid out in the other rounds, before they are planted and after", () => {
    for (const round of [1, 2]) {
      const s = begin(round);
      expect(seededRows({ ...s, rows: 5 })).toBe(5);
      expect(seededRows({ ...s, rows: 5, phase: "count" })).toBe(5);
    }
  });

  it("lights the way after two tries, or after a long quiet while", () => {
    const s = begin(1);
    const once = run(press(s, "go"), COUNTED + PLANTING.rest).s;
    expect(plantGlow(once)).toBeNull();
    const twice = run(press(once, "go"), COUNTED + PLANTING.rest);
    expect(twice.events.filter((e) => e.type === "glow")).toEqual([{ type: "glow", press: "up", answer: null }]);
    expect(plantGlow(twice.s)).toBe("up");
    // Followed, the light always leads there.
    expect(run(plantIt(twice.s), COUNTED).events.some((e) => e.type === "right")).toBe(true);
    const quiet = run(begin(2), PLANTING.glowTime + 0.5);
    expect(quiet.events).toEqual([{ type: "glow", press: null, answer: quiet.s.ask.rows * quiet.s.ask.each }]);
    expect(plantGlow(quiet.s)).toBe(quiet.s.ask.rows * quiet.s.ask.each);
  });

  it("finishes once, after its cheer, and then stands still", () => {
    let s = begin(3);
    const all: PlantEvent[] = [];
    for (let i = 0; i < 3; i++) {
      const step = run(plantIt(s), COUNTED + PLANTING.rest + PLANTING.cheer);
      s = step.s;
      all.push(...step.events);
    }
    expect(all.filter((e) => e.type === "finish")).toHaveLength(1);
    expect(all[all.length - 1]).toEqual({ type: "done", passed: true });
    expect(run(s, 3)).toMatchObject({ events: [], s: { phase: "done" } });
  });

  it("does not play a long pause through, and plays a round there is none of as the nearest", () => {
    const s = press(begin(1), "go");
    expect(tickPlanting(s, s.time + 500).events).toEqual([]);
    expect(startPlanting(9, 1, 0).round).toBe(3);
    expect(startPlanting(0, 1, 0).round).toBe(1);
  });
});
