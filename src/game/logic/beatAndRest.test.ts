import { describe, expect, it } from "vitest";
import { DRUMMING, drumLit, drumWaits, drumWants, pressDrumming, startDrumming, tapDrumming, tickDrumming, type DrumEvent, type DrumState } from "./beatAndRest";

const FRAME = 1 / 60;

/** Runs the game on by itself; `talking` is whether somebody is heard to talk at a moment, so many seconds in. */
function run(state: DrumState, seconds: number, until?: (s: DrumState) => boolean, talking?: (t: number) => boolean) {
  const events: DrumEvent[] = [];
  let s = state;
  for (let t = 0; t < seconds && !until?.(s); t += FRAME) {
    const step = tickDrumming(s, s.time + FRAME, talking?.(t));
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const isTurn = (s: DrumState) => s.phase === "turn";
const toTurn = (s: DrumState) => run(s, 60, isTurn).s;
const begin = (round: number, seed = 7) => run(startDrumming(round, seed, 0), 0.05).s;

/** Plays the child's turn, tapping at each of the given places (which may be between two), and runs on to the end of it. */
function drum(state: DrumState, places: readonly number[]) {
  const events: DrumEvent[] = [];
  let s = state;
  const first = s.time;
  const left = [...places];
  for (let t = 0; t < 20 && s.phase === "turn"; t += FRAME) {
    while (left.length > 0 && s.time - first >= left[0] * s.step - 1e-9) {
      const hit = pressDrumming(s, "go");
      s = hit.state;
      events.push(...hit.events);
      left.shift();
    }
    const step = tickDrumming(s, s.time + FRAME);
    s = step.state;
    events.push(...step.events);
  }
  return { s, events };
}
const beatsOf = (s: DrumState) => s.row.map((beat, i) => (beat ? i : -1)).filter((i) => i >= 0);

describe("Beat and Rest", () => {
  it("taps rows that start with a beat and have a rest, four places long and then eight", () => {
    for (const [i, rows] of DRUMMING.rows.entries()) {
      for (const row of rows) {
        expect(row).toMatch(/^x[x.]*$/);
        expect(row).toContain(".");
        expect(row).toHaveLength(i === 0 ? 4 : 8);
      }
      expect(new Set(rows).size).toBe(rows.length);
    }
  });

  it("lets the child hear the whole row, a place at a time, before their turn", () => {
    const { s, events } = run(startDrumming(1, 7, 0), 30, isTurn);
    expect(events[0]).toEqual({ type: "ask", round: 1, first: true, again: false });
    expect(events.filter((e) => e.type === "hear")).toEqual(s.row.map((beat, place) => ({ type: "hear", place, beat, band: false })));
    expect(events[events.length - 1]).toEqual({ type: "turn", waits: false });
  });

  it("waits for quiet before Griff taps, and for a breath after it, but never so long that nothing happens", () => {
    /** When the first beat is heard, if somebody talks for so long from the start. */
    const heard = (talk: number, from = startDrumming(1, 7, 0)) => {
      const { s } = run(from, 60, (x) => x.at === 0, (t) => t < talk);
      return s.time - from.time;
    };
    expect(heard(0)).toBeCloseTo(DRUMMING.breath, 1);
    // A word that is over by then puts nothing off.
    expect(heard(DRUMMING.breath - DRUMMING.hush - 0.1)).toBeCloseTo(DRUMMING.breath, 1);
    for (const talk of [1, 3, 4.8, 7]) expect(heard(talk), `${talk}`).toBeCloseTo(talk + DRUMMING.hush, 1);
    expect(heard(1000)).toBeCloseTo(DRUMMING.longestHush + DRUMMING.hush, 1);
    // The same for every row, a new one and one to be heard again, however long the one before it had to wait.
    const row = run(startDrumming(1, 7, 0), 60, isTurn, (t) => t < 7).s;
    for (const places of [beatsOf(row), [0]]) {
      const after = run(drum(row, places).s, 10, (s) => s.phase === "listen").s;
      for (const talk of [1, 4]) expect(heard(talk, after)).toBeCloseTo(talk + DRUMMING.hush, 1);
      expect(heard(1000, after)).toBeCloseTo(DRUMMING.longestHush + DRUMMING.hush, 1);
    }
  });

  it("waits for quiet before the band plays too, and plays a row that has begun through to its end", () => {
    let s = tapDrumming(begin(3), 2).state;
    s = pressDrumming(s, "up").state;
    const from = s.time;
    const { s: going } = run(s, 60, (x) => x.at === 0, (t) => t < 3);
    expect(going.time - from).toBeCloseTo(3 + DRUMMING.hush, 1);
    // Words that come while it plays do not hold it up.
    const { s: over } = run(going, 60, (x) => x.phase !== "band", () => true);
    expect(over.time - going.time).toBeCloseTo(DRUMMING.places * DRUMMING.bandTimes * s.step, 1);
    // The next row they make is waited for as long, whatever the first one waited.
    let next = run(over, 20, (x) => x.phase === "make").s;
    next = pressDrumming(tapDrumming(next, 1).state, "up").state;
    expect(next.phase).toBe("band");
    const { s: again } = run(next, 60, (x) => x.at === 0, () => true);
    expect(again.time - next.time).toBeCloseTo(DRUMMING.longestHush + DRUMMING.hush, 1);
  });

  it("does nothing for a tap while Griff is tapping", () => {
    const s = begin(1);
    expect(pressDrumming(s, "go")).toEqual({ state: s, events: [] });
  });

  it("waits for the first tap, and keeps a row tapped in time", () => {
    for (const round of [1, 2]) {
      for (let seed = 0; seed < 12; seed++) {
        const waited = run(toTurn(begin(round, seed)), 5).s;
        expect(waited.phase).toBe("turn");
        const { events } = drum(waited, beatsOf(waited));
        expect(events.filter((e) => e.type === "tap").every((e) => e.type === "tap" && e.good)).toBe(true);
        expect(events.some((e) => e.type === "right")).toBe(true);
      }
    }
  });

  it("forgives a tap that is a little early or a little late", () => {
    const s = toTurn(begin(1));
    for (const off of [-0.35, 0.35]) {
      const { events } = drum(s, beatsOf(s).map((place, i) => (i === 0 ? place : place + off)));
      expect(events.some((e) => e.type === "right"), `${off}`).toBe(true);
    }
  });

  it("says which it was, a beat or a rest, and plays the row once more, a little slower and lit", () => {
    const s = toTurn(begin(1));
    const missed = drum(s, beatsOf(s).slice(0, -1));
    expect(missed.events.find((e) => e.type === "other")).toEqual({ type: "other", why: "beat" });
    const rest = s.row.indexOf(false);
    const extra = drum(s, [...beatsOf(s), rest].sort((a, b) => a - b));
    expect(extra.events.find((e) => e.type === "other")).toEqual({ type: "other", why: "rest" });
    expect(extra.events.find((e) => e.type === "tap" && !e.good)).toEqual({ type: "tap", place: rest, good: false });
    // He has said that it is to be heard again, so nothing more is said before it is.
    const again = run(extra.s, 30, isTurn);
    expect(again.events.map((e) => e.type)).toEqual([...s.row.map(() => "hear"), "turn"]);
    expect(again.s.row).toEqual(s.row);
    expect(again.s.step).toBeGreaterThan(s.step);
    expect(drumLit(s)).toBe(false);
    expect(drumLit(again.s)).toBe(true);
  });

  it("lets one beat go by in the longer rows", () => {
    const s = toTurn(begin(2));
    expect(drum(s, beatsOf(s).slice(0, -1)).events.some((e) => e.type === "right")).toBe(true);
    expect(drum(s, beatsOf(s).slice(0, -2)).events.some((e) => e.type === "other")).toBe(true);
  });

  it("waits at every beat after three tries, for as long as the child likes, so the row always comes out", () => {
    let s = toTurn(begin(2));
    for (let i = 0; i < DRUMMING.waitAfter; i++) s = toTurn(drum(s, [0]).s);
    expect(drumWaits(s)).toBe(true);
    expect(s.step).toBeLessThanOrEqual(DRUMMING.steps[1] * DRUMMING.slowest + 1e-9);
    const events: DrumEvent[] = [];
    // Slowly, and with a tap in every rest too.
    for (let i = 0; i < 40 && s.phase === "turn"; i++) {
      const hit = pressDrumming(s, "go");
      // Straight after a beat, a second tap is let go by.
      expect(pressDrumming(hit.state, "go").events).toEqual([]);
      const on = run(hit.state, 1.3, (x) => x.phase !== "turn");
      s = on.s;
      events.push(...hit.events, ...on.events);
    }
    expect(events.some((e) => e.type === "right")).toBe(true);
    expect(events.some((e) => e.type === "other")).toBe(false);
    // Only the beats sound as taps: what is tapped in a rest is let go by.
    const beats = events.filter((e) => e.type === "tap").map((e) => e.type === "tap" && e.place);
    expect(beats).toEqual(beatsOf(s));
  });

  it("taps the row again for a child who does nothing at all, and never moves on without them", () => {
    const { s, events } = run(toTurn(begin(1)), 60);
    expect(events.filter((e) => e.type === "ask" && e.again).length).toBeGreaterThan(1);
    expect(events.some((e) => e.type === "right" || e.type === "other")).toBe(false);
    expect(s.right).toBe(0);
    expect(s.tries).toBe(0);
  });

  it("plays three different rows in a round and finishes once", () => {
    for (const round of [1, 2]) {
      let s = begin(round);
      const rows: string[] = [];
      const events: DrumEvent[] = [];
      for (let i = 0; i < 3; i++) {
        s = toTurn(s);
        rows.push(s.row.join());
        const kept = drum(s, beatsOf(s));
        const after = run(kept.s, DRUMMING.rest + DRUMMING.cheer);
        s = after.s;
        events.push(...kept.events, ...after.events);
        if (i < 2) s = { ...s };
      }
      expect(new Set(rows).size).toBe(3);
      expect(events.filter((e) => e.type === "done")).toEqual([{ type: "done", passed: true }]);
      expect(run(s, 1).events).toEqual([]);
    }
  });

  it("lets the child make up a row, with the arrows or a finger, and has the band play it", () => {
    let s = begin(3);
    expect(s).toMatchObject({ phase: "make", at: 0 });
    expect(pressDrumming(s, "up").events).toEqual([{ type: "nudge", why: "no-beat" }]);
    expect(pressDrumming(s, "left")).toEqual({ state: s, events: [] });
    s = pressDrumming(s, "go").state;
    s = pressDrumming(pressDrumming(s, "right").state, "right").state;
    expect(s.at).toBe(2);
    s = pressDrumming(s, "go").state;
    s = tapDrumming(s, 5).state;
    s = tapDrumming(s, 6).state;
    s = tapDrumming(s, 6).state;
    expect(beatsOf(s)).toEqual([0, 2, 5]);
    expect(tapDrumming(s, 8)).toEqual({ state: s, events: [] });
    const band = pressDrumming(s, "up");
    expect(band.events).toEqual([{ type: "band" }]);
    expect(pressDrumming(band.state, "go")).toEqual({ state: band.state, events: [] });
    const { s: after, events } = run(band.state, 20, (x) => x.phase === "make");
    expect(events.filter((e) => e.type === "hear" && e.beat).map((e) => e.type === "hear" && e.place)).toEqual([0, 2, 5, 0, 2, 5]);
    expect(events.find((e) => e.type === "right")).toEqual({ type: "right", right: 1, need: 2 });
    expect(after.row.some(Boolean)).toBe(false);
    // A row that is all beats has no rest to hear.
    let full = after;
    for (let i = 0; i < 8; i++) full = tapDrumming(full, i).state;
    expect(pressDrumming(full, "up").events).toEqual([{ type: "nudge", why: "no-rest" }]);
    full = tapDrumming(full, 3).state;
    const end = run(pressDrumming(full, "up").state, 20);
    expect(end.events[end.events.length - 1]).toEqual({ type: "done", passed: true });
  });

  it("says what comes next to a child who has long been quiet over their own row, and lights it, for as long as they are", () => {
    const quiet = (s: DrumState, seconds: number) => run(s, seconds).events.flatMap((e) => (e.type === "remind" ? [e.wants] : []));
    const reminded = (s: DrumState) => run(s, DRUMMING.remind + 0.1).s;
    let s = begin(3);
    expect(quiet(s, DRUMMING.remind - 0.5)).toEqual([]);
    expect(quiet(s, DRUMMING.remind * 3 + 1)).toEqual(["beat", "beat", "beat"]);
    expect([s.lit, reminded(s).lit]).toEqual([false, true]);
    // A row with a beat and a rest is ready to be played.
    s = tapDrumming(reminded(s), 2).state;
    expect(s.lit).toBe(false);
    expect(drumWants(s)).toBe("play");
    expect(quiet(s, DRUMMING.remind + 1)).toEqual(["play"]);
    // Anything they do begins the quiet again, a button that can do nothing yet as well.
    for (const does of [(x: DrumState) => tapDrumming(x, 4), (x: DrumState) => pressDrumming(x, "right"), (x: DrumState) => pressDrumming(x, "go")]) {
      const after = does(run(s, DRUMMING.remind - 1).s).state;
      expect(quiet(after, DRUMMING.remind - 0.5)).toEqual([]);
      expect(quiet(after, DRUMMING.remind + 0.5)).toHaveLength(1);
      expect(does(reminded(s)).state.lit).toBe(false);
    }
    const nudged = pressDrumming(run(begin(3), DRUMMING.remind - 1).s, "up").state;
    expect(quiet(nudged, DRUMMING.remind - 0.5)).toEqual([]);
    // A row of nothing but beats wants a rest.
    for (let i = 0; i < DRUMMING.places; i++) if (!s.row[i]) s = tapDrumming(s, i).state;
    expect(drumWants(s)).toBe("rest");
    expect(quiet(s, DRUMMING.remind + 1)).toEqual(["rest"]);
    // Neither while the band plays nor over the next row to make is anything still lit.
    const lit = reminded(tapDrumming(begin(3), 2).state);
    const band = pressDrumming(lit, "up").state;
    expect(band.lit).toBe(false);
    expect(run(band, 30, (x) => x.phase === "make").s.lit).toBe(false);
  });

  it("does not play a long pause through", () => {
    const s = drum(toTurn(begin(1)), []).s;
    const going = pressDrumming({ ...toTurn(begin(1)) }, "go").state;
    expect(tickDrumming(going, going.time + 300).state.phase).toBe("turn");
    expect(s.phase).not.toBe("finish");
  });
});
