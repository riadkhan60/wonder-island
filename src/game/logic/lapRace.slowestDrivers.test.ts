import { describe, expect, it } from "vitest";
import { driving, idle, of, play, saw, type Child } from "@/test/cupRace";
import { CANYON_CUP } from "./canyonDriving";
import { CUP_FIELD } from "./cupField";
import { IDLE } from "./kart";
import { CUP, startCup } from "./lapRace";

/** A child who drives at a tenth of the kart's best. */
const creeping = (): Child => driving({ lane: 0, pace: 0.1 }, 30);

/** A child who drives at half the kart's best for ten seconds, then stops to look about for ten, and so on all the way round. */
const dawdling = (): Child => {
  const drive = driving({ lane: 0, pace: 0.5 }, 30);
  return (state) => ((state.time - state.went) % 20 < 10 ? drive(state) : IDLE);
};

/** The third round against the whole field, for a child who has come in behind the first three twice, and managed so much of the kart's best the time before. */
function thirdRound(child: Child, managed: number) {
  const start = play(startCup(3, 3, 104, 0, CANYON_CUP, CUP_FIELD, managed), idle, 5, saw("go"), undefined, 30).state;
  const race = play(start, child, 1300, saw("done"), undefined, 30);
  return { done: of(race.events, "done"), took: race.state.took! };
}

describe("the slowest of children", () => {
  it("come in the first three by the third round at a tenth of the kart's best", () => {
    const { done, took } = thirdRound(creeping(), 0.1);
    expect(done).toHaveLength(1);
    expect(done[0].placing).toBeLessThanOrEqual(CUP.podium);
    // Never held up behind the last of the others, a lap further on.
    expect(took).toBeLessThan(1050);
  }, 600_000);

  it("come in the first three by the third round standing still half the time", () => {
    const { done, took } = thirdRound(dawdling(), 0.19);
    expect(done).toHaveLength(1);
    expect(done[0].placing).toBeLessThanOrEqual(CUP.podium);
    // Not even the one who is far quicker than the others, half the time.
    expect(took).toBeLessThan(600);
  }, 600_000);
});
