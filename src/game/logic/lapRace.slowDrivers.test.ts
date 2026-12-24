import { describe, expect, it } from "vitest";
import { away, driving, idle, of, play, saw, type Child } from "@/test/cupRace";
import { CANYON_CUP } from "./canyonDriving";
import { CUP_FIELD } from "./cupField";
import { IDLE } from "./kart";
import type { DriverPlan } from "./kartDriver";
import { CUP, rematch, startCup } from "./lapRace";

describe("slow children against the whole field", () => {
  it("come well down the field at first if they are slow, and in the first three the next time, driving no better: all but the two quickest have slowed to their pace", () => {
    const slow: DriverPlan = { lane: 0, pace: 0.5 };
    const first = play(away(1, 1, 7, CUP_FIELD), driving(slow), 400, saw("done"));
    const placed = of(first.events, "done");
    expect(placed).toHaveLength(1);
    expect(placed[0].placing).toBeGreaterThan(10);
    expect(placed[0].passed).toBe(false);
    const again = play(rematch(first.state, 8, first.state.time, CANYON_CUP), idle, 5, saw("go")).state;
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

  it("come in the first three by the second time they race a round again, at a tenth of the kart's best, or standing still half the time", () => {
    /** A child who drives at half the kart's best for ten seconds, then stops to look about for ten, and so on all the way round. */
    const dawdling = (): Child => {
      const drive = driving({ lane: 0, pace: 0.5 }, 30);
      return (state) => ((state.time - state.went) % 20 < 10 ? drive(state) : IDLE);
    };
    const creeping = () => driving({ lane: 0, pace: 0.1 }, 30);
    // What each of them managed the time before, among so many others.
    for (const [who, child, managed] of [
      ["creeping", creeping, 0.1],
      ["dawdling", dawdling, 0.19],
    ] as const) {
      const start = play(startCup(1, 3, 104, 0, CANYON_CUP, CUP_FIELD, managed), idle, 5, saw("go"), undefined, 30).state;
      const race = play(start, child(), 900, saw("done"), undefined, 30);
      const done = of(race.events, "done");
      expect(done, who).toHaveLength(1);
      expect(done[0].placing, who).toBeLessThanOrEqual(CUP.podium);
      expect(done[0].passed, who).toBe(true);
      // Never held up behind the last of the others, a lap further on: not even the one who is far quicker than they are, half the time.
      expect(race.state.took!, who).toBeLessThan(who === "dawdling" ? 400 : 700);
    }
  }, 300_000);
});
