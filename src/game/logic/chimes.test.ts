import { describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { chimeRate, starRate } from "./chimes";

describe("the notes of the singing stones", () => {
  it("plays the first stone's bell just as it was recorded", () => {
    expect(chimeRate(0)).toBe(1);
  });

  it("goes up from every stone to the next", () => {
    for (let note = 1; note < 8; note++) expect(chimeRate(note), `stone ${note + 1}`).toBeGreaterThan(chimeRate(note - 1));
  });

  it("uses a scale of five notes, so that any stones played one after another sound like a tune", () => {
    // Whole steps and one-and-a-half steps only: never the half step that makes two notes clash.
    for (let note = 1; note < 8; note++) {
      const semitones = Math.round(12 * Math.log2(chimeRate(note) / chimeRate(note - 1)));
      expect([2, 3], `from stone ${note} to stone ${note + 1}`).toContain(semitones);
    }
  });

  it("starts again an octave higher after five stones", () => {
    expect(chimeRate(5)).toBeCloseTo(2, 10);
    expect(chimeRate(6)).toBeCloseTo(chimeRate(1) * 2, 10);
    expect(chimeRate(7)).toBeCloseTo(chimeRate(2) * 2, 10);
  });

  it("never plays the bell so fast that it stops sounding like a bell", () => {
    for (let note = 0; note < 8; note++) expect(chimeRate(note)).toBeLessThan(2.6);
  });
});

describe("the chime of a star", () => {
  const climb = (total: number) => Array.from({ length: total }, (_, i) => starRate(i + 1, total));

  it("goes up one step of the scale with every star, and the last one is at the top", () => {
    const ten = climb(10);
    for (let i = 1; i < 10; i++) expect(Math.round(12 * Math.log2(ten[i] / ten[i - 1])), `star ${i + 1}`).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < 10; i++) expect(Math.round(12 * Math.log2(ten[i] / ten[i - 1])), `star ${i + 1}`).toBeLessThanOrEqual(3);
  });

  it("climbs twice where there are twenty", () => {
    expect(climb(20)).toEqual([...climb(10), ...climb(10)]);
  });

  it("is neither a slow gong nor a squeak on any island", () => {
    for (const world of ALL_WORLDS) {
      const all = climb(world.stars.length);
      expect(all[all.length - 1], world.id).toBe(Math.max(...all));
      expect(Math.min(...all), world.id).toBeGreaterThan(0.4);
      expect(Math.max(...all), world.id).toBeLessThan(1.6);
    }
  });
});
