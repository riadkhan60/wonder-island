import { describe, expect, it } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { ACTION_GAMES, WORLD_IDS } from "@/game/world/types";
import { isWatched, slowFramesCount, tooFewFrames } from "./useQuality";

describe("the frame rate", () => {
  it("is watched only while picture quality sets itself and can still go down", () => {
    for (const drop of [0, 1]) expect(isWatched("auto", drop, null), `${drop}`).toBe(true);
    expect(isWatched("auto", 2, null)).toBe(false);
    for (const setting of ["low", "medium", "high"] as const) expect(isWatched(setting, 0, null), setting).toBe(false);
  });

  it("is not watched behind the clouds the balloon flies through, where whole islands and two hundred animals are being got ready, and afresh from when it lands", () => {
    for (const to of [...WORLD_IDS, "sea", "party"] as const) expect(isWatched("auto", 0, to), to).toBe(false);
  });

  it("may be lower for a while where something is still being got ready in the background, but not so low that nobody could play", () => {
    expect(tooFewFrames(false)).toBe(38);
    // A screen that shows sixty pictures a second shows thirty of them as soon as each takes a little too long.
    expect(tooFewFrames(true)).toBeLessThan(28);
    expect(tooFewFrames(true)).toBeGreaterThanOrEqual(20);
  });
});

describe("slow frames", () => {
  it("say nothing of the device in the first seconds, while the picture is still being got ready", () => {
    expect(slowFramesCount(0, null)).toBe(false);
    expect(slowFramesCount(5.9, null)).toBe(false);
    expect(slowFramesCount(6.1, null)).toBe(true);
  });

  it("say nothing of it while the Canyon Cup gets its racers ready on the grid, and do so again from the word Go", () => {
    const cup = startActivity("laps", 1, 7, 0) as Extract<ActivityGame, { id: "laps" }>;
    expect(cup.state.phase).toBe("ready");
    expect(slowFramesCount(60, cup)).toBe(false);
    for (const phase of ["race", "finish", "done"] as const) {
      expect(slowFramesCount(60, { ...cup, state: { ...cup.state, phase } }), phase).toBe(true);
    }
  });

  it("count at the start of every other game", () => {
    for (const id of ACTION_GAMES) if (id !== "laps") expect(slowFramesCount(60, startActivity(id, 1, 7, 0)), id).toBe(true);
  });
});
