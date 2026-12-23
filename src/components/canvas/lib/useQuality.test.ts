import { describe, expect, it } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { ACTION_GAMES } from "@/game/world/types";
import { slowFramesCount } from "./useQuality";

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
