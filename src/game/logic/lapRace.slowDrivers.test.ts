import { describe, expect, it } from "vitest";
import { away, driving, idle, of, play, saw } from "@/test/cupRace";
import { CANYON_CUP } from "./canyonDriving";
import { CUP_FIELD } from "./cupField";
import type { DriverPlan } from "./kartDriver";
import { CUP, rematch, startCup } from "./lapRace";

describe("slow children against the whole field", () => {
  it("come well down the field at first if they are slow, and in the first three in the next round, driving no better: all but the two quickest have slowed to their pace", () => {
    const slow: DriverPlan = { lane: 0, pace: 0.5 };
    const first = play(away(1, 1, 7, CUP_FIELD), driving(slow), 400, saw("done"));
    const placed = of(first.events, "done");
    expect(placed).toHaveLength(1);
    expect(placed[0].placing).toBeGreaterThan(10);
    // Whoever drives all the way round has finished a round.
    expect(placed[0].passed).toBe(true);
    const again = play(rematch(first.state, 8, first.state.time, CANYON_CUP, 2), idle, 5, saw("go")).state;
    expect(again).toMatchObject({ round: 2, laps: 3 });
    const second = play(again, driving(slow), 400, saw("done"));
    const result = of(second.events, "done");
    expect(result).toHaveLength(1);
    expect(result[0].placing).toBeLessThanOrEqual(3);
    expect(result[0].passed).toBe(true);
    // Beaten on the road, not waved through: most of the field was still racing when Milo crossed the line.
    expect(second.state.rivals.filter((rival) => rival.home === null).length).toBeGreaterThan(40);
  }, 240_000);

  it("get past the others one at a time when they race again, slow as they are, and come in the first three whatever the draw: never walled in behind a field all at one pace", () => {
    const slow: DriverPlan = { lane: 0, pace: 0.5 };
    // Raced again after keeping up a little under half the kart's best, from three draws.
    for (const seed of [104, 112, 113]) {
      const start = play(startCup(1, 2, seed, 0, CANYON_CUP, CUP_FIELD, 0.48), idle, 5, saw("go")).state;
      const alone = play({ ...start, rivals: [], touching: [] }, driving(slow), 400, saw("done")).state.took!;
      const race = play(start, driving(slow), 400, saw("done"));
      const done = of(race.events, "done");
      expect(done, `${seed}`).toHaveLength(1);
      expect(done[0].placing, `${seed}`).toBeLessThanOrEqual(CUP.podium);
      // Held up by the others for a moment here and there, and no more: hardly slower than with the road to Milo alone.
      expect(race.state.took!, `${seed}`).toBeLessThan(alone * 1.15);
    }
  }, 300_000);
});
