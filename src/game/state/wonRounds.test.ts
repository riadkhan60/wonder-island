import { beforeEach, describe, expect, it } from "vitest";
import { FLIGHT_COURSE, roundCount, roundWon, startActivity, type ActivityGame } from "@/game/logic/activities";
import { POND_TRACK } from "@/game/logic/pondLaps";
import { completePuzzleRound, createProgress, worldOfPuzzle } from "@/game/logic/progression";
import { COURSE_LAP } from "@/game/world/castle/terrain";
import { ACTION_GAMES, BUILDING_GAMES, type ActionGameId } from "@/game/world/types";
import { invited, playTown } from "@/test/townGames";
import { gameEvents } from "./events";
import { celebrationUp, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { PROGRESS_STORAGE_KEY } from "./save";

const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const roundsDone = (id: ActionGameId) => progress()[worldOfPuzzle(id)].puzzles[id] ?? 0;

/** What a child who closed the page now would find on coming back. */
function saved(id: ActionGameId): number {
  const { state } = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)!);
  return state.progress[worldOfPuzzle(id)].puzzles[id] ?? 0;
}

/** The two ways out of a game that is still on. */
const WAYS_OUT = {
  "the Leave button": () => game().leaveActivity(),
  "the pause card's way to the menu": () => {
    game().pause();
    game().quitToMenu();
    game().play();
  },
} as const;

/** A game just as its last piece is done and its friend begins to cheer. */
function atTheCheer(id: ActionGameId): ActivityGame {
  const start = startActivity(id, 1, 4, runtime.time);
  const { need } = roundCount(start) ?? { need: 0 };
  const cheering = (() => {
    switch (id) {
      case "racing":
        return { phase: "finish", whooshes: 3 };
      case "flying":
        return { phase: "landing", landing: 5, pending: FLIGHT_COURSE.sites.map(() => false) };
      case "climbing":
        return { phase: "top" };
      case "herding":
        return { phase: "cheer" };
      case "laps":
        return { phase: "finish", placing: 2 };
      case "skimming":
        return { phase: "finish", place: 1, progress: need * POND_TRACK.length };
      case "galloping":
        return { phase: "finish", place: 1, progress: need * COURSE_LAP };
      case "sailing":
      case "steaming":
        return { phase: "finish" };
      case "doubling":
        return { phase: "finish", done: need };
      case "mirroring":
        return { phase: "finish", flown: need };
      default:
        return { phase: "finish", right: need };
    }
  })();
  return { ...start, state: { ...start.state, ...cheering } } as ActivityGame;
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  runtime.time = 0;
  runtime.teleport = null;
  useGameStore.setState(useGameStore.getInitialState(), true);
  useProgressStore.setState({ progress: createProgress(), world: "town" });
  game().play();
});

describe("a round that is won", () => {
  for (const id of BUILDING_GAMES) {
    for (const [way, leave] of Object.entries(WAYS_OUT)) {
      it(`is the child's to keep from its last piece on: ${id}, left in the cheer by ${way}`, () => {
        invited(id);
        playTown(roundWon);
        const { activity } = game();
        expect(activity!.status).toBe("playing");
        const count = roundCount(activity!.game)!;
        expect(count.done).toBe(count.need);
        // A frame later the round is kept, though the friend has not finished cheering.
        runtime.time += 1 / 60;
        game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } });
        expect(game().activity!.status).toBe("playing");
        expect(roundsDone(id)).toBe(1);
        expect(saved(id)).toBe(1);
        leave();
        expect(game().activity).toBeNull();
        expect(roundsDone(id)).toBe(1);
        // Asked again, the friend goes on to the next round.
        invited(id);
        expect(game().activity!.round).toBe(2);
      });
    }
  }

  it("is kept in the same way by every game played out in the world", () => {
    for (const id of ACTION_GAMES) {
      useProgressStore.setState({ progress: createProgress(), world: worldOfPuzzle(id) });
      useGameStore.setState({ activity: { id, round: 1, game: atTheCheer(id), status: "playing", leaving: false }, celebrations: [] });
      expect(roundWon(game().activity!.game), id).toBe(true);
      expect(roundsDone(id), id).toBe(0);
      runtime.time += 1 / 60;
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: { x: 200, z: 200 } });
      expect(game().activity!.status, id).toBe("playing");
      expect(roundsDone(id), id).toBe(1);
    }
  });

  it("is told of once, at its end, and its card waits until then", () => {
    // The third round of the last game: it brings the game's own sticker.
    let before = createProgress();
    for (const round of [1, 2]) before = completePuzzleRound(before, "weighing", round);
    useProgressStore.setState({ progress: before, world: "town" });
    const told: { id: string; round: number; finished: boolean }[] = [];
    const cheered: string[] = [];
    gameEvents.on("minigame-round-complete", (event) => told.push(event));
    gameEvents.on("celebration", ({ title }) => cheered.push(title));
    invited("weighing");
    playTown(roundWon);
    const wonAt = runtime.time;
    playTown(() => runtime.time > wonAt + 1);
    // A second into the cheer: kept, but nobody has been told and no card is up.
    expect(roundsDone("weighing")).toBe(3);
    expect(told).toEqual([]);
    expect(game().celebrations.length).toBeGreaterThan(0);
    expect(celebrationUp(game())).toBe(false);
    expect(cheered).toEqual([]);
    playTown();
    expect(game().activity!.status).toBe("finished");
    expect(told).toEqual([{ id: "weighing", round: 3, finished: true }]);
    expect(celebrationUp(game())).toBe(true);
    expect(cheered).toEqual([game().celebrations[0].title]);
    // One card for each thing earned, not two.
    const titles = game().celebrations.map((card) => card.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("is not kept before its last piece is done, nor when it is to be played again", () => {
    for (const id of BUILDING_GAMES) {
      useProgressStore.setState({ progress: createProgress(), world: "town" });
      useGameStore.setState({ activity: null });
      invited(id);
      playTown((on) => roundCount(on)!.done === roundCount(on)!.need - 1);
      const { activity } = game();
      expect(roundWon(activity!.game), id).toBe(false);
      expect(roundsDone(id), id).toBe(0);
      game().leaveActivity();
      expect(roundsDone(id), id).toBe(0);
    }
    // A race with too few calls followed, a Cup outside the first three, or one still being raced with Milo in front, and a flight brought home early.
    const over = [
      ["racing", { phase: "finish", whooshes: 0 }],
      ["laps", { phase: "finish", placing: 9 }],
      ["laps", { phase: "race", place: 1, placing: null }],
      ["flying", { phase: "landing", landing: 5 }],
    ] as const;
    for (const [id, state] of over) {
      const start = startActivity(id, 1, 4, 0);
      expect(roundWon({ ...start, state: { ...start.state, ...state } } as ActivityGame), id).toBe(false);
    }
  });
});
