/**
 * The castle's six games as the hub of all the games plays them
 * (`activities.ts`): what each is set up with, moved on by, answered and
 * tapped with, and how much of a round is done. The hub hands everything of
 * the castle's on to here.
 */
import { isCastleGame, type ActionGameId, type CastleGameId } from "@/game/world/types";
import { COURSE_LAP } from "@/game/world/castle/terrain";
import { chooseBook, pressLibrary, startLibrary, tickLibrary, type LibraryEvent, type LibraryState } from "./castleLibrary";
import { CASTLE_PARK, courseGround } from "./castleSite";
import { GALLOP, startGallop, tickGallop, type GallopEvent, type GallopState } from "./gallopRace";
import { chooseStone, pressLetters, startLetters, tapStone, tickLetters, type LettersEvent, type LettersState } from "./moatLetters";
import type { PonyInput } from "./pony";
import type { QuayPress } from "./quayGame";
import { chooseBanner, pressBanners, startBanners, tickBanners, type BannersEvent, type BannersState } from "./rhymeBanners";
import { startOrders, tickOrders, type OrdersEvent, type OrdersState } from "./royalOrders";
import { choosePicture, pressTapestry, startTapestry, tapPicture, tickTapestry, type TapestryEvent, type TapestryState } from "./storyTapestry";

export type CastleActivity =
  | { id: "galloping"; state: GallopState }
  | { id: "reading"; state: OrdersState }
  | { id: "spelling"; state: LettersState }
  | { id: "rhyming"; state: BannersState }
  | { id: "telling"; state: TapestryState }
  | { id: "shelving"; state: LibraryState };

export type CastleActivityEvent =
  | { game: "galloping"; event: GallopEvent }
  | { game: "reading"; event: OrdersEvent }
  | { game: "spelling"; event: LettersEvent }
  | { game: "rhyming"; event: BannersEvent }
  | { game: "telling"; event: TapestryEvent }
  | { game: "shelving"; event: LibraryEvent };

/** Whether a game is one of the castle's. */
export const atCastle = (game: { id: ActionGameId }): game is CastleActivity => isCastleGame(game.id);

export interface CastleActivityStep {
  game: CastleActivity;
  events: CastleActivityEvent[];
}

type StateOf<I extends CastleGameId> = Extract<CastleActivity, { id: I }>["state"];
type EventOf<I extends CastleGameId> = Extract<CastleActivityEvent, { game: I }>["event"];

/** A game's own step as one of the hub's. A game in which nothing changed stays the very same. */
function stepOf<I extends CastleGameId>(game: { id: I; state: StateOf<I> }, step: { state: StateOf<I>; events: readonly EventOf<I>[] }): CastleActivityStep {
  const next = step.state === game.state ? game : { id: game.id, state: step.state };
  return { game: next as unknown as CastleActivity, events: step.events.map((event) => ({ game: game.id, event }) as unknown as CastleActivityEvent) };
}

export function startCastle(id: CastleGameId, round: number, seed: number, now: number): CastleActivity {
  switch (id) {
    case "galloping":
      return { id, state: startGallop(round, seed, now) };
    case "reading":
      return { id, state: startOrders(round, seed, now) };
    case "spelling":
      return { id, state: startLetters(round, seed, now) };
    case "rhyming":
      return { id, state: startBanners(round, seed, now) };
    case "telling":
      return { id, state: startTapestry(round, seed, now) };
    case "shelving":
      return { id, state: startLibrary(round, seed, now) };
  }
}

/** `talking` is whether somebody is being heard to talk: the games of words go on when they have done. */
export function tickCastleActivity(game: CastleActivity, now: number, reins: PonyInput, talking = false): CastleActivityStep {
  switch (game.id) {
    case "galloping":
      return stepOf(game, tickGallop(game.state, now, reins, courseGround(game.state.round - 1)));
    case "reading":
      return stepOf(game, tickOrders(game.state, now, reins, CASTLE_PARK));
    case "spelling":
      return stepOf(game, tickLetters(game.state, now, talking));
    case "rhyming":
      return stepOf(game, tickBanners(game.state, now, talking));
    case "telling":
      return stepOf(game, tickTapestry(game.state, now, talking));
    case "shelving":
      return stepOf(game, tickLibrary(game.state, now, talking));
  }
}

/** An answer button: the place of a stone, a banner, a picture, a book or a gap on the shelf. */
export function answerCastle(game: CastleActivity, place: number): CastleActivityStep {
  switch (game.id) {
    case "spelling":
      return stepOf(game, chooseStone(game.state, place));
    case "rhyming":
      return stepOf(game, chooseBanner(game.state, place));
    case "telling":
      return stepOf(game, choosePicture(game.state, place));
    case "shelving":
      return stepOf(game, chooseBook(game.state, place));
    default:
      return { game, events: [] };
  }
}

/** A tap on the thing itself: any of the nine stones; a picture, which is read before it is hung; a banner, a book or a gap. */
export function tapCastle(game: CastleActivity, cell: number): CastleActivityStep {
  if (game.id === "spelling") return stepOf(game, tapStone(game.state, cell));
  if (game.id === "telling") return stepOf(game, tapPicture(game.state, cell));
  return answerCastle(game, cell);
}

export function pressCastle(game: CastleActivity, press: QuayPress): CastleActivityStep {
  switch (game.id) {
    case "spelling":
      return stepOf(game, pressLetters(game.state, press));
    case "rhyming":
      return stepOf(game, pressBanners(game.state, press));
    case "telling":
      return stepOf(game, pressTapestry(game.state, press));
    case "shelving":
      return stepOf(game, pressLibrary(game.state, press));
    default:
      return { game, events: [] };
  }
}

/** Laps of the Gallop, and turns of the others. */
export function castleCount(game: CastleActivity): { done: number; need: number } {
  if (game.id !== "galloping") return { done: game.state.right, need: game.state.need };
  const need = GALLOP.laps[game.state.round - 1];
  return { done: Math.max(0, Math.min(need, Math.floor(game.state.progress / COURSE_LAP))), need };
}
