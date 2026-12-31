/**
 * The castle's six games as the hub of all the games plays them
 * (`activities.ts`): what each is set up with, moved on by, answered and
 * tapped with, and how much of a round is done. The hub hands everything of
 * the castle's on to here.
 */
import { clamp } from "@/game/core/math";
import { isCastleGame, type ActionGameId, type CastleGameId } from "@/game/world/types";
import { COURSE_LAP } from "@/game/world/castle/terrain";
import { chooseBook, pressLibrary, startLibrary, tickLibrary, type LibraryEvent, type LibraryState } from "./castleLibrary";
import { GAME_PARK, courseGround } from "./castleSite";
import { GALLOP, gallopGuide, startGallop, tickGallop, type GallopEvent, type GallopState, type Steer } from "./gallopRace";
import { chooseStone, pressLetters, startLetters, tapStone, tickLetters, type LettersEvent, type LettersState } from "./moatLetters";
import { wrapYaw } from "./kart";
import type { PonyInput } from "./pony";
import { headFor, scoutFor, trailTo } from "./ponyTrail";
import type { QuayPress } from "./quayGame";
import { chooseBanner, pressBanners, startBanners, tickBanners, type BannersEvent, type BannersState } from "./rhymeBanners";
import { ordersGuide, startOrders, tickOrders, type OrdersEvent, type OrdersState } from "./royalOrders";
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

/** What the arrow of a ridden game leads to: the course or the meadow for one who has lost it, or what an order asks for. Null while none is shown. */
function guideOf(game: CastleActivity): { x: number; z: number } | null {
  if (game.id === "galloping") return game.state.astray && game.state.phase === "race" ? gallopGuide(game.state) : null;
  return game.id === "reading" ? ordersGuide(game.state) : null;
}

/** Where the arrow of a ridden game points her: at what it leads to, or, when something stands in between, along a way that brings her round it. Null while none is shown. */
export function ponyGuide(game: CastleActivity): { x: number; z: number } | null {
  const to = guideOf(game);
  return to && (game.id === "galloping" || game.id === "reading") ? headFor(trailTo(GAME_PARK, to), game.state.pony.kart) : null;
}

/** Pointing no further off than this, she goes the right way as it is, in radians. */
const NEAR_ENOUGH = 0.35;

const turnTo = ({ kart }: GallopState["pony"], to: { x: number; z: number }) => wrapYaw(Math.atan2(to.x - kart.x, to.z - kart.z) - kart.yaw);

/**
 * Which way to steer, for a child who has lost the way: back to it, and at the
 * Gallop on round the bends for a lap, or she would be off it again at the
 * next. Null while nobody needs to be shown.
 */
function steerFor(game: CastleActivity): Steer | null {
  if (game.id !== "galloping" && game.id !== "reading") return null;
  const onCourse = game.id === "galloping" && game.state.phase === "race" && !game.state.astray && game.state.progress < game.state.guided;
  const to = onCourse ? gallopGuide(game.state) : game.state.astray ? ponyGuide(game) : null;
  if (!to) return null;
  const turn = turnTo(game.state.pony, to);
  // Steering to the right takes her heading down.
  return Math.abs(turn) < NEAR_ENOUGH ? "on" : turn > 0 ? "left" : "right";
}

/** A side that is shown stays so for this long at the least: it is a light, and must not flicker as she turns. */
const SHOWN_FOR = 0.5;

/** Shows whoever has lost the way which way to steer; and says whether Go is held already, so that nobody is told to press it who does. */
function shownTheSide(step: CastleActivityStep, reins: PonyInput): CastleActivityStep {
  const { game } = step;
  if (game.id !== "galloping" && game.id !== "reading") return step;
  const steer = steerFor(game);
  const { shown, shownAt, time } = game.state;
  const turned = steer !== shown && time - shownAt >= SHOWN_FOR;
  const told = reins.throttle > 0 && step.events.some(({ event }) => event.type === "astray");
  if (!turned && !told) return step;
  return {
    game: turned ? ({ id: game.id, state: { ...game.state, shown: steer, shownAt: time } } as CastleActivity) : game,
    events: told ? step.events.map((each) => (each.event.type === "astray" ? ({ ...each, event: { ...each.event, held: true } } as CastleActivityEvent) : each)) : step.events,
  };
}

/**
 * How Domino goes for a child who has lost the way. She turns only so hard for
 * a rein, and past the way she turns but slowly until she is so far round:
 * whoever looks and leans a little late would else turn her past it again and
 * again, first to one side and then to the other. Where she finds it by
 * herself she goes no faster than at an easy canter.
 */
const LOST = { lean: 0.5, past: 0.2, until: 1, pace: 0.5 } as const;

/** A pony knows the way home: for a child who has lost it and only holds Go she follows it by herself. Whoever takes the reins has them. */
function knowsTheWay(game: Extract<CastleActivity, { id: "galloping" | "reading" }>, reins: PonyInput): PonyInput {
  const to = game.state.astray && reins.throttle > 0 ? ponyGuide(game) : null;
  if (!to) return reins;
  const turn = turnTo(game.state.pony, to);
  // Steering to the right takes her heading down.
  const past = reins.steer * turn > 0 && Math.abs(turn) < LOST.until;
  if (reins.steer !== 0) return { ...reins, steer: reins.steer * (past ? LOST.past : LOST.lean) };
  return { ...reins, steer: clamp(-turn * 2.6, -1, 1), throttle: Math.min(reins.throttle, LOST.pace) };
}

/** Looks a little further for the way back for a child who has just ridden off, so that it is known by the time the arrow is shown. */
function lookedOut(before: CastleActivity, step: CastleActivityStep): CastleActivityStep {
  const { game } = step;
  if (game.id !== "galloping" && game.id !== "reading") return step;
  const off = game.state.offSince !== null;
  const to = guideOf(off ? ({ id: game.id, state: { ...game.state, astray: true } } as CastleActivity) : game);
  if (to) scoutFor(trailTo(GAME_PARK, to), game.state.pony.kart, game.state.time - before.state.time);
  return step;
}

/** `talking` is whether somebody is being heard to talk: the games of words go on when they have done. */
export function tickCastleActivity(game: CastleActivity, now: number, reins: PonyInput, talking = false): CastleActivityStep {
  switch (game.id) {
    case "galloping":
      return shownTheSide(lookedOut(game, stepOf(game, tickGallop(game.state, now, knowsTheWay(game, reins), courseGround(game.state.round - 1)))), reins);
    case "reading":
      return shownTheSide(lookedOut(game, stepOf(game, tickOrders(game.state, now, knowsTheWay(game, reins), GAME_PARK))), reins);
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
