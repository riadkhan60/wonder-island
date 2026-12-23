/**
 * The six games of Cogwheel City, for the one way all games are run
 * (`activities.ts`): how each is started, moved along, pressed, given a
 * number, tapped and counted. Every event says which game it came from, and a
 * press that changes nothing leaves the very same game.
 */
import { isCityGame, type CityGameId } from "@/game/world/types";
import type { ActivityGame, ActivityPress } from "./activities";
import { pickMirror, pressBeams, startBeams, tickBeams, type BeamEvent, type BeamState } from "./beamCourt";
import { chooseThing, pressSparks, startSparks, tickSparks, touchPlace, type SparkEvent, type SparkState } from "./brightSparks";
import { CITY_CUP } from "./cityDriving";
import { pickPeg, pressGears, putGear, sayWay, startGears, tickGears, type GearEvent, type GearState } from "./gearTrain";
import type { Hover, HoverInput } from "./hover";
import { lookForWays, startHoverCup, tickHoverCup, type HoverCupEvent, type HoverCupState } from "./hoverCup";
import { layOrder, liftOrder, pressOrders, startOrders, tickOrders, type OrdersEvent, type OrdersState } from "./robotOrders";
import { chooseCard, pressSorting, sendTo, startSorting, tickSorting, type SortEvent, type SortState } from "./sortMachine";

export type CityGame =
  | { id: "hovering"; state: HoverCupState }
  | { id: "coding"; state: OrdersState }
  | { id: "gearing"; state: GearState }
  | { id: "wiring"; state: SparkState }
  | { id: "beaming"; state: BeamState }
  | { id: "sifting"; state: SortState };

export type CityEvent =
  | { game: "hovering"; event: HoverCupEvent }
  | { game: "coding"; event: OrdersEvent }
  | { game: "gearing"; event: GearEvent }
  | { game: "wiring"; event: SparkEvent }
  | { game: "beaming"; event: BeamEvent }
  | { game: "sifting"; event: SortEvent };

export type CityPress = ActivityPress;

export interface CityInput extends HoverInput {
  /** Whether somebody is being heard to talk: reminders wait for quiet. */
  talking?: boolean;
}

export interface CityStep {
  game: CityGame;
  events: CityEvent[];
}

/** Whether a game is one of the city's. */
export const isCityPlay = (game: ActivityGame): game is CityGame => isCityGame(game.id);

type StateOf<I extends CityGameId> = Extract<CityGame, { id: I }>["state"];
type EventOf<I extends CityGameId> = Extract<CityEvent, { game: I }>["event"];

/** A step of one of the games, told as one of the city's. */
function told<I extends CityGameId>(id: I, game: CityGame, { state, events }: { state: StateOf<I>; events: readonly EventOf<I>[] }): CityStep {
  return { game: state === game.state ? game : ({ id, state } as CityGame), events: events.map((event) => ({ game: id, event }) as CityEvent) };
}

export function startCity(id: CityGameId, round: number, seed: number, now: number): CityGame {
  switch (id) {
    case "hovering":
      return { id, state: startHoverCup(round, seed, now, CITY_CUP) };
    case "coding":
      return { id, state: startOrders(round, seed, now) };
    case "gearing":
      return { id, state: startGears(round, seed, now) };
    case "wiring":
      return { id, state: startSparks(round, seed, now) };
    case "beaming":
      return { id, state: startBeams(round, seed, now) };
    case "sifting":
      return { id, state: startSorting(round, seed, now) };
  }
}

/** Moves a game on to `now`. The push of the wheel is what turns a mirror, too. */
export function tickCity(game: CityGame, now: number, input: CityInput): CityStep {
  switch (game.id) {
    case "hovering": {
      const step = tickHoverCup(game.state, now, input, CITY_CUP);
      lookForWays(step.state, CITY_CUP, step.state.time - game.state.time);
      return told("hovering", game, step);
    }
    case "coding":
      return told("coding", game, tickOrders(game.state, now, input.talking));
    case "gearing":
      return told("gearing", game, tickGears(game.state, now, input.talking));
    case "wiring":
      return told("wiring", game, tickSparks(game.state, now, input.talking));
    case "beaming":
      return told("beaming", game, tickBeams(game.state, now, input.steer, input.talking));
    case "sifting":
      return told("sifting", game, tickSorting(game.state, now, input.talking));
  }
}

/** A button pressed. The race has none: it is driven; and a mirror is turned by holding left or right. */
export function pressCity(game: CityGame, press: CityPress): CityStep {
  if (press === "scoop") return { game, events: [] };
  switch (game.id) {
    case "hovering":
      return { game, events: [] };
    case "coding":
      return told("coding", game, pressOrders(game.state, press));
    case "gearing":
      return told("gearing", game, pressGears(game.state, press));
    case "wiring":
      return told("wiring", game, pressSparks(game.state, press));
    case "beaming":
      return press === "left" || press === "right" ? { game, events: [] } : told("beaming", game, pressBeams(game.state, press));
    case "sifting":
      return told("sifting", game, pressSorting(game.state, press));
  }
}

/** A numbered button: a card of the robot's tray to lay; the teeth of the gear to put on the peg, or which way the last one will turn (1 or -1); a thing out of Greta's box; or the card that is the machine's rule. */
export function numberCity(game: CityGame, number: number): CityStep {
  switch (game.id) {
    case "coding":
      return told("coding", game, layOrder(game.state, number));
    case "gearing":
      if (game.state.round === 2) return number === 1 || number === -1 ? told("gearing", game, sayWay(game.state, number)) : { game, events: [] };
      return told("gearing", game, putGear(game.state, number));
    case "wiring":
      return told("wiring", game, chooseThing(game.state, number));
    case "sifting":
      return told("sifting", game, chooseCard(game.state, number));
    default:
      return { game, events: [] };
  }
}

/**
 * A tap on something in the game: a card that is laid, to take it back; a
 * peg, or the first one of all, 0, for the handle on it; a place in the wire,
 * or the one after the last for the big switch; a mirror; or a box, 0 the one
 * with the rule on it and 1 the other, and in the third round 2 for the lever.
 */
export function tapCity(game: CityGame, at: number): CityStep {
  switch (game.id) {
    case "coding":
      return told("coding", game, liftOrder(game.state, at));
    case "gearing":
      return told("gearing", game, at === 0 ? pressGears(game.state, "go") : pickPeg(game.state, at));
    case "wiring":
      return told("wiring", game, at === game.state.board.places.length ? pressSparks(game.state, "go") : touchPlace(game.state, at));
    case "beaming":
      return told("beaming", game, pickMirror(game.state, at));
    case "sifting":
      if (at === 2 && game.state.round === 3) return told("sifting", game, pressSorting(game.state, "go"));
      return at === 0 || at === 1 ? told("sifting", game, sendTo(game.state, at === 0)) : { game, events: [] };
    default:
      return { game, events: [] };
  }
}

/** Milo's racer in the Hover Cup; the other games have none. */
export const cityRacer = (game: CityGame): Hover | null => (game.id === "hovering" ? game.state.milo.racer : null);

/** How many turns of a round are done, and how many there are. A race has laps and a place instead. */
export const cityCount = (game: CityGame): { done: number; need: number } | null => (game.id === "hovering" ? null : { done: game.state.right, need: game.state.need });
