import { describe, expect, it } from "vitest";
import { inTheMix } from "@/test/soundMeasure";
import { GREETINGS } from "./voices";

const HELLOS = [...new Set(Object.values(GREETINGS))];

// A phone's little speaker plays nothing of what is lower than about 500 hertz: a model of it, not a real phone.
describe("the friends' hellos", () => {
  it("are all about as loud on a phone: none is lost, and none stands out", () => {
    const heard = HELLOS.map((id) => ({ id, loud: Math.round(inTheMix(id, true) * 10) / 10 })).sort((a, b) => a.loud - b.loud);
    expect(heard.length).toBeGreaterThan(100);
    expect(heard.filter(({ loud }) => loud < -24.5 || loud > -15.6)).toEqual([]);
    expect(heard[heard.length - 1].loud - heard[0].loud, `${heard[0].id} and ${heard[heard.length - 1].id}`).toBeLessThanOrEqual(8.6);
  });

  it("stay deep where the friend is big: most of a deep voice is in its low notes", () => {
    for (const id of ["bear", "grunt", "blub", "hrumm", "snorfle", "low", "boom", "brrm", "hoho"] as const) expect(inTheMix(id) - inTheMix(id, true), id).toBeGreaterThan(3);
  });
});
