import { describe, expect, it } from "vitest";
import { CALLS, isQuiet, loudness, moveCalls, newCalls, noteSize } from "./softCalls";

const ones = [{ x: 0, z: 0 }, { x: 10, z: 0 }];
const all = () => true;

function play(milo: { x: number; z: number }, seconds: number, hidden = all, free = true, calls = newCalls(), from = 0) {
  const heard: { who: number; at: number }[] = [];
  for (let t = from; t < from + seconds; t += 0.05) if (moveCalls(calls, t, milo, ones, hidden, free)) heard.push({ who: calls.who, at: t });
  return heard;
}

describe("the soft calls of those who hide", () => {
  it("come from the nearest one alone, about every six seconds", () => {
    const heard = play({ x: 8, z: 3 }, 30);
    expect(heard.map(({ who }) => who)).toEqual([1, 1, 1, 1, 1]);
    expect(play({ x: 2, z: 3 }, 30).map(({ who }) => who)).toEqual([0, 0, 0, 0, 0]);
    for (let i = 1; i < heard.length; i++) expect(heard[i].at - heard[i - 1].at).toBeCloseTo(CALLS.every, 0);
  });

  it("are not heard from further off, nor of one who is found, nor while Milo is busy", () => {
    expect(play({ x: -CALLS.within - 1, z: 0 }, 20)).toEqual([]);
    // Twenty meters off is another part of the island.
    expect(play({ x: -20, z: 0 }, 20)).toEqual([]);
    expect(play({ x: -8, z: 0 }, 20, () => false)).toEqual([]);
    expect(play({ x: 9, z: 0 }, 8, ((i: number) => i === 0) as never).map(({ who }) => who)).toEqual([0, 0]);
    expect(play({ x: 0, z: 1 }, 20, all, false)).toEqual([]);
  });

  it("wait while there is something else to look at or to hear: a talk, a game, a tune, a page, a flight or a reward card", () => {
    const outside = { phase: "playing", dialog: null, minigame: null, activity: null, tune: null, panel: null, flight: null, celebrations: [] } satisfies Parameters<typeof isQuiet>[0];
    expect(isQuiet(outside)).toBe(true);
    for (const what of ["dialog", "minigame", "activity", "tune", "panel", "flight"] as const) expect(isQuiet({ ...outside, [what]: {} }), what).toBe(false);
    expect(isQuiet({ ...outside, phase: "paused" })).toBe(false);
    expect(isQuiet({ ...outside, celebrations: [{} as never] })).toBe(false);
  });

  it("never come thick and fast, however often Milo comes and goes", () => {
    const calls = newCalls();
    const heard = [];
    // Two seconds beside one of them, two seconds away, and back again.
    for (let t = 0; t < 40; t += 2) heard.push(...play(t % 4 < 2 ? { x: 0, z: 2 } : { x: 90, z: 0 }, 2, all, true, calls, t));
    expect(heard.length).toBeGreaterThan(2);
    for (let i = 1; i < heard.length; i++) expect(heard[i].at - heard[i - 1].at).toBeGreaterThan(CALLS.every - 0.1);
  });

  it("are softer from further off, and never loud", () => {
    expect(loudness(CALLS.within)).toBeCloseTo(CALLS.far);
    expect(loudness(0)).toBeCloseTo(CALLS.near);
    expect(loudness(4)).toBeGreaterThan(loudness(9));
  });

  it("show a note that comes and goes gently", () => {
    expect(noteSize(-1)).toBe(0);
    expect(noteSize(Infinity)).toBe(0);
    expect(noteSize(CALLS.note / 2)).toBe(1);
    expect(noteSize(CALLS.note)).toBe(0);
    expect(noteSize(CALLS.note + 0.5)).toBe(0);
    expect(noteSize(0)).toBe(0);
    for (let t = 0; t < CALLS.note; t += 0.016) expect(Math.abs(noteSize(t + 0.016) - noteSize(t))).toBeLessThan(0.06);
  });
});
