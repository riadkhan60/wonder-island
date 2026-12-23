/**
 * Lantern Fair's six games as the hub in `activities.ts` runs them: started,
 * moved along, and worked by a press, a touch or an answer. The marble run is
 * driven with the pedals and the wheel; the other five are played standing.
 * A step that changes nothing gives back the very same game.
 */
import { isFunfairGame, type ActionGameId, type FunfairGameId } from "@/game/world/types";
import type { ActivityInput, ActivityPress } from "./activities";
import { answerWheel, pressWheel, startWheel, tapWheel, tickWheel, type WheelEvent, type WheelState } from "./bigWheel";
import { pressCoaster, startCoaster, tapCoaster, tickCoaster, type CoasterEvent, type CoasterState } from "./coasterHills";
import { MARBLE_COURSE } from "./fairSite";
import { pressHoops, startHoops, tapHoops, tickHoops, type HoopEvent, type HoopState } from "./hoopToss";
import { pressGolf, startGolf, tapGolf, tickGolf, type GolfEvent, type GolfState } from "./lanternGolf";
import { startMarble, tickMarble, type MarbleEvent, type MarbleState } from "./marbleRun";
import { answerStage, pressStage, startStage, tapStage, tickStage, type StageEvent, type StageState } from "./stageTiles";

export type FairActivity =
  | { id: "marbling"; state: MarbleState }
  | { id: "coasting"; state: CoasterState }
  | { id: "putting"; state: GolfState }
  | { id: "tossing"; state: HoopState }
  | { id: "wheeling"; state: WheelState }
  | { id: "tiling"; state: StageState };

export type FairActivityEvent =
  | { game: "marbling"; event: MarbleEvent }
  | { game: "coasting"; event: CoasterEvent }
  | { game: "putting"; event: GolfEvent }
  | { game: "tossing"; event: HoopEvent }
  | { game: "wheeling"; event: WheelEvent }
  | { game: "tiling"; event: StageEvent };

interface FairStep {
  game: FairActivity;
  events: FairActivityEvent[];
}

export const isFairActivity = (game: { id: ActionGameId }): game is FairActivity => isFunfairGame(game.id);

/** What a game's own rules give back, with its name on it. */
function named<Id extends FunfairGameId, S, E>(game: { id: Id; state: S }, step: { state: S; events: E[] }) {
  return {
    game: step.state === game.state ? game : { id: game.id, state: step.state },
    events: step.events.map((event) => ({ game: game.id, event })),
  };
}

export function startFair(id: FunfairGameId, round: number, seed: number, now: number): FairActivity {
  switch (id) {
    case "marbling":
      return { id, state: startMarble(round, seed, now, MARBLE_COURSE) };
    case "coasting":
      return { id, state: startCoaster(round, seed, now) };
    case "putting":
      return { id, state: startGolf(round, seed, now) };
    case "tossing":
      return { id, state: startHoops(round, seed, now) };
    case "wheeling":
      return { id, state: startWheel(round, seed, now) };
    case "tiling":
      return { id, state: startStage(round, seed, now) };
  }
}

export function tickFairActivity(game: FairActivity, now: number, input: ActivityInput): FairStep {
  switch (game.id) {
    case "marbling":
      return named(game, tickMarble(game.state, now, input, MARBLE_COURSE));
    case "coasting":
      return named(game, tickCoaster(game.state, now));
    case "putting":
      return named(game, tickGolf(game.state, now));
    case "tossing":
      return named(game, tickHoops(game.state, now));
    case "wheeling":
      return named(game, tickWheel(game.state, now));
    case "tiling":
      return named(game, tickStage(game.state, now));
  }
}

/** A button pressed: the arrows and the big one, and on the stage the two that turn a tile and take the next. The marble run has none. */
export function pressFair(game: FairActivity, press: ActivityPress): FairStep {
  if (press === "scoop" || game.id === "marbling") return { game, events: [] };
  if (game.id === "tiling") return named(game, pressStage(game.state, press));
  if (press === "turn" || press === "next") return { game, events: [] };
  switch (game.id) {
    case "coasting":
      return named(game, pressCoaster(game.state, press));
    case "putting":
      return named(game, pressGolf(game.state, press));
    case "tossing":
      return named(game, pressHoops(game.state, press));
    case "wheeling":
      return named(game, pressWheel(game.state, press));
  }
}

/** A touch on one of the things there are, by its place: a hill or the car, a lamp or a side of the mill, a peg, a card of the wheel, a square of the stage or a tile beside it. */
export function tapFair(game: FairActivity, place: number): FairStep {
  switch (game.id) {
    case "marbling":
      return { game, events: [] };
    case "coasting":
      return named(game, tapCoaster(game.state, place));
    case "putting":
      return named(game, tapGolf(game.state, place));
    case "tossing":
      return named(game, tapHoops(game.state, place));
    case "wheeling":
      return named(game, tapWheel(game.state, place));
    case "tiling":
      return named(game, tapStage(game.state, place));
  }
}

/** One of the answers offered, by its place among them: a turn or a friend at the wheel, a number of squares at the stage. */
export function answerFair(game: FairActivity, choice: number): FairStep {
  if (game.id === "wheeling") return named(game, answerWheel(game.state, choice));
  if (game.id === "tiling") return named(game, answerStage(game.state, choice));
  return { game, events: [] };
}
