import { describe, expect, it } from "vitest";
import { pressActivity, roundCount, startActivity, type ActivityGame } from "@/game/logic/activities";
import { RAILWAY_GAMES, type RailwayGameId } from "@/game/world/types";
import { activityView, keyHints, padKind } from "./actionPad";
import { playButton } from "./playButton";
import { engineKeys, engineRace, leverGlow, pressPad, railwayTask } from "./railwayPad";

/** One of the railway's games at a round, with some of what its rules hold changed. */
function game(id: RailwayGameId, round = 1, change: Record<string, unknown> = {}): ActivityGame {
  const made = startActivity(id, round, 5, 0);
  return { ...made, state: { ...made.state, ...change } } as ActivityGame;
}
const buttons = (made: ActivityGame) => {
  const pad = pressPad(made)!;
  return [...pad.groups.flatMap((group) => group.buttons), pad.go];
};
const lit = (made: ActivityGame) => buttons(made).filter((one) => one.glow).map((one) => one.press);

describe("the railway's pads", () => {
  it("gives the cab's levers to the two games driven, and buttons to the four played beside the line", () => {
    const kinds = Object.fromEntries(RAILWAY_GAMES.map((id) => [id, padKind(id)]));
    expect(kinds).toEqual({ steaming: "train", stopping: "train", coupling: "press", shunting: "press", chiming: "press", routing: "press" });
    for (const id of RAILWAY_GAMES) expect(pressPad(game(id)) !== null, id).toBe(padKind(id) === "press");
  });

  it("has a different press on every button, each with a name of its own", () => {
    for (const id of ["coupling", "shunting", "chiming", "routing"] as const) {
      const all = buttons(game(id, 3));
      expect(new Set(all.map((one) => one.press)).size, id).toBe(all.length);
      expect(new Set(all.map((one) => one.name)).size, id).toBe(all.length);
      for (const one of all) expect(one.text ?? one.icon, `${id} ${one.press}`).toBeTruthy();
    }
  });

  it("couples ten more seats with +10 and one more with +1", () => {
    const start = game("coupling");
    const press = (text: string) => buttons(start).find((one) => one.text === text)!.press;
    expect(pressActivity(start, press("+10")).game.state).toMatchObject({ coaches: 1, trucks: 0 });
    expect(pressActivity(start, press("+1")).game.state).toMatchObject({ coaches: 0, trucks: 1 });
  });

  it("leaves the minutes out while whole hours are all there is, and says how many a press turns after that", () => {
    const captions = (round: number) => pressPad(game("chiming", round))!.groups.map((group) => group.caption);
    expect(captions(1)).toEqual(["1 hour"]);
    expect(captions(2)).toEqual(["1 hour", "30 minutes"]);
    expect(captions(3)).toEqual(["1 hour", "15 minutes"]);
  });

  it("lights one button when the help is lit, and none before", () => {
    for (const id of ["coupling", "shunting", "chiming", "routing"] as const) {
      expect(lit(game(id)), id).toEqual([]);
      expect(lit(game(id, 1, { lit: true })), id).toHaveLength(1);
    }
    const yard = (at: number) => lit(game("shunting", 1, { lit: true, goal: 10, front: 6, trucks: [1, 4, 3, 5], at }));
    expect([yard(0), yard(1), yard(3)]).toEqual([["right"], ["go"], ["left"]]);
  });

  it("waits, still there, while the train goes, and is gone once the round is over", () => {
    expect(pressPad(game("coupling", 1, { phase: "away" }))!.ready).toBe(false);
    expect(pressPad(game("coupling"))!.ready).toBe(true);
    for (const id of ["coupling", "shunting", "chiming", "routing"] as const) expect(pressPad(game(id, 1, { phase: "finish" })), id).toBeNull();
  });
});

describe("what was asked, kept up on a card", () => {
  it("writes the numbers of each game big", () => {
    expect(railwayTask(game("coupling", 1, { waiting: 23, aboard: 0 }))).toMatchObject({ who: "maggie", sum: "23" });
    expect(railwayTask(game("coupling", 3, { waiting: 23, aboard: 45 }))?.sum).toBe("23 + 45");
    expect(railwayTask(game("stopping", 1, { target: 40 }))).toMatchObject({ who: "clyde", sum: "40" });
    expect(railwayTask(game("shunting", 1, { front: 6, goal: 10 }))).toMatchObject({ who: "pippa", sum: "6 + ? = 10" });
    expect(railwayTask(game("chiming", 3, { target: 195 }))).toMatchObject({ who: "gilbert", words: "Quarter past 3", sum: "3:15" });
    expect(railwayTask(game("routing", 1, { halt: "halt-5" }))).toMatchObject({ who: "angus", sum: "5" });
    // The race has its task up till it is on.
    expect(railwayTask(game("steaming"))).toMatchObject({ who: "freddie", words: "2 times round! Press Go!", sum: null });
    expect(railwayTask(game("steaming", 3))?.words).toBe("3 times round! Press Go!");
    expect(railwayTask(game("steaming", 1, { phase: "race" }))).toBeNull();
  });

  it("counts what is done, and the race by its laps", () => {
    expect(roundCount(game("shunting", 1, { right: 2 }))).toEqual({ done: 2, need: 4 });
    expect(roundCount(game("steaming"))).toBeNull();
    expect(engineRace(game("steaming", 1, { place: 2 }))).toEqual({ lap: 1, laps: 2, place: 2, karts: 3, home: false });
    expect(engineRace(game("steaming", 1, { right: 2 }))).toMatchObject({ lap: 2, home: true });
    expect(engineRace(game("shunting"))).toBeNull();
  });

  it("puts it all in the overlay's view", () => {
    const made = game("coupling", 1, { waiting: 12, aboard: 0 });
    const view = activityView({ id: "coupling", round: 1, status: "playing", leaving: false, game: made } as Parameters<typeof activityView>[0], true);
    expect(view.presses?.go.press).toBe("go");
    expect(view.task?.sum).toBe("12");
    expect(view.tally).toMatchObject({ done: 0 });
  });
});

describe("in the cab", () => {
  it("lights the lever the race wants next, and none in the other games", () => {
    expect(leverGlow(game("stopping", 1, { lit: true }))).toBeNull();
    expect(leverGlow(game("steaming", 1, { played: 2, since: 0 }))).toBeNull();
    expect(leverGlow(game("steaming", 1, { played: 9, since: 0 }))).toBe("go");
  });

  it("says its keys, with the points between the games and the way out while E is one", () => {
    // In the first round of the clock these keys turn whole hours too.
    expect(JSON.stringify(keyHints("chiming"))).not.toContain("inutes");
    for (const id of RAILWAY_GAMES) expect(keyHints(id).length, id).toBeGreaterThan(1);
    expect(engineKeys(false).map((hint) => hint.what)).toContain("Pick a track");
    expect(engineKeys(false).map((hint) => hint.what)).not.toContain("Hop out");
    expect(engineKeys(true).map((hint) => hint.what)).toContain("Hop out");
  });

  it("calls the engine an engine on the button for hopping in and out", () => {
    expect(playButton("kart-in", { vehicle: "engine" })).toEqual({ icon: "engineIn", tone: "sun", label: "Hop in the engine" });
    expect(playButton("kart-out", { vehicle: "engine" })).toEqual({ icon: "engineOut", tone: "sun", label: "Hop out of the engine" });
    expect(playButton("job", { job: "polish" })?.icon).toBe("bell");
  });
});
