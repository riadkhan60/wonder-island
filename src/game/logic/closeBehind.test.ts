import { describe, expect, it } from "vitest";
import { CLOSE, closePace, closest, wantBehind } from "./closeBehind";

/** Two rounds of coming up and dropping back, a tenth of a second at a time. */
const CLOCK = Array.from({ length: CLOSE.every * 20 }, (_, i) => i / 10);

describe("who keeps close behind the child in front", () => {
  it("is the quickest of those behind, wherever in the list; nobody who is level or in front, and nobody if all of them are", () => {
    expect(closest(100, [80, 95, 60])).toBe(1);
    expect(closest(100, [120, 40, 99, 130])).toBe(2);
    expect(closest(100, [100, 101])).toBe(-1);
    expect(closest(100, [])).toBe(-1);
  });
});

describe("how far behind it would like to be", () => {
  it("comes up nearly beside the child now and then, and drops back again, a little at a time", () => {
    const wants = CLOCK.map((t) => wantBehind(t, 500));
    expect(Math.min(...wants)).toBeCloseTo(CLOSE.near, 3);
    expect(Math.max(...wants)).toBeCloseTo(CLOSE.far, 3);
    expect(wantBehind(3, 500)).toBeCloseTo(wantBehind(3 + CLOSE.every, 500), 6);
    // Never a leap: slower than anybody walks.
    for (let i = 1; i < wants.length; i++) expect(Math.abs(wants[i] - wants[i - 1])).toBeLessThan(0.17);
  });

  it("leaves the last stretch to the child, whatever moment that falls on", () => {
    for (const t of CLOCK) for (const left of [0, 10, 20, CLOSE.line * 0.6]) expect(wantBehind(t, left), `${left} m before the line, at ${t} s`).toBeGreaterThanOrEqual(CLOSE.stays);
    // It drops back over the way there, and is not suddenly further off.
    const nearest = CLOSE.every / 2;
    for (let left = CLOSE.line + 5; left > 0; left -= 0.5) expect(wantBehind(nearest, left - 0.5) - wantBehind(nearest, left)).toBeLessThan(0.3);
    // Far enough that nobody is beside him there.
    expect(CLOSE.stays).toBeGreaterThan(5);
  });
});

describe("how fast it goes for that", () => {
  it("is quicker than the child while it is too far back, though never quicker than it can go, and slower while it is too near", () => {
    expect(closePace(9, 20, 6, 10, 14)).toBe(14);
    expect(closePace(16, 40, 6, 10, 14)).toBe(16);
    expect(closePace(9, 8, 6, 10, 14)).toBeCloseTo(10 + 2 * CLOSE.firm, 6);
    expect(closePace(9, 6, 6, 10, 14)).toBeCloseTo(10, 6);
    expect(closePace(9, 3, 6, 10, 14)).toBeLessThan(10);
    expect(closePace(9, 0, 60, 5, 14)).toBe(0);
  });

  it("does not wait behind a child who hardly moves: there it goes at its own pace, and past", () => {
    for (const his of [0, 2, CLOSE.keeps]) expect(closePace(9, 1, 6, his, 14)).toBe(9);
  });
});
