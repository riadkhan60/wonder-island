import { describe, expect, it } from "vitest";
import { away, driving, idle, of, play, saw } from "@/test/cupRace";
import { CANYON_CUP } from "./canyonDriving";
import { CUP_FIELD } from "./cupField";
import { CUP, startCup } from "./lapRace";

describe("children who drive well, or steadily, against the whole field", () => {
  it("come in the first three when they drive well, whatever the draw, and often win: never held up behind the others for long", () => {
    const placings: number[] = [];
    for (let seed = 1; seed <= 10; seed++) {
      const race = play(away(1, 1, seed, CUP_FIELD), driving(), 200, saw("done"));
      const done = of(race.events, "done");
      expect(done, `${seed}`).toHaveLength(1);
      placings.push(done[0].placing);
    }
    for (const placing of placings) expect(placing).toBeLessThanOrEqual(CUP.podium);
    // Ten draws, so that a win or two either way is not the luck of a few.
    expect(placings.filter((placing) => placing === 1).length).toBeGreaterThanOrEqual(4);
  }, 300_000);

  it("still finish in the first three if they are steady, from part-way down the grid", () => {
    const race = play(away(1, 1, 7, CUP_FIELD), driving({ lane: 0, pace: 0.86 }), 200, saw("done"));
    const done = of(race.events, "done");
    expect(done).toHaveLength(1);
    expect(done[0].placing).toBeLessThanOrEqual(3);
    expect(done[0].passed).toBe(true);
  }, 90_000);

  it("finish all the same on a phone that only manages thirty frames a second", () => {
    const start = play(startCup(1, 1, 7, 0, CANYON_CUP), idle, 5, saw("go"), undefined, 30).state;
    const race = play(start, driving({ lane: 0, pace: 1 }, 30), 150, saw("done"), undefined, 30);
    const done = of(race.events, "done");
    expect(done).toHaveLength(1);
    expect(done[0].passed).toBe(true);
    expect(of(race.events, "mark")).toHaveLength(13);
  }, 90_000);
});
