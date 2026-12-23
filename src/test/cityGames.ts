/**
 * Hands that play Cogwheel City's games in the tests: by the keys alone, by
 * touch alone, all wrong, or not at all.
 */
import { createRng, pick, randInt, type Rng } from "@/game/core/rng";
import { beamsHint } from "@/game/logic/beamCourt";
import { sparksHint } from "@/game/logic/brightSparks";
import { CITY_CUP } from "@/game/logic/cityDriving";
import { numberCity, pressCity, startCity, tapCity, tickCity, type CityEvent, type CityGame, type CityInput, type CityPress } from "@/game/logic/cityGames";
import { gearsHint } from "@/game/logic/gearTrain";
import { hoverGlow } from "@/game/logic/hoverCup";
import { ordersHint } from "@/game/logic/robotOrders";
import { sortHint } from "@/game/logic/sortMachine";
import { roadNearest, roadSpot } from "@/game/world/city/circuit";
import { CITY_GAMES, type CityGameId } from "@/game/world/types";

const IDLE: CityInput = { steer: 0, throttle: 0, brake: 0 };
const DT = 1 / 30;
/** The five that are played standing at a place of their own. */
export const STANDING = CITY_GAMES.filter((id) => id !== "hovering");

/** What a child does at one moment: a button, a number, a tap, or what is held down. */
export interface Hands {
  press?: CityPress;
  number?: number;
  tap?: number;
  held?: Partial<CityInput>;
}

/** Plays on for so many seconds, or until it is over, asking a pair of hands what to do every so often. `heard` is each event with the game as it was then. */
export function playCity(game: CityGame, seconds: number, hands: (game: CityGame) => Hands = () => ({}), input: Partial<CityInput> = {}, every = 0.4) {
  const begun = game.state.time;
  const events: CityEvent[] = [];
  const heard: [CityEvent, CityGame][] = [];
  let now = game;
  let held: Partial<CityInput> = {};
  let next = 0;
  for (let t = DT; t <= seconds && now.state.phase !== "done"; t += DT) {
    if (t >= next || now.id === "hovering") {
      next = t + every;
      const does = hands(now);
      held = does.held ?? {};
      for (const step of [
        does.press === undefined ? null : pressCity(now, does.press),
        does.number === undefined ? null : numberCity(now, does.number),
        does.tap === undefined ? null : tapCity(now, does.tap),
      ]) {
        if (!step) continue;
        now = step.game;
        events.push(...step.events);
        for (const event of step.events) heard.push([event, now]);
      }
    }
    const step = tickCity(now, begun + t, { ...IDLE, ...input, ...held });
    now = step.game;
    events.push(...step.events);
    for (const event of step.events) heard.push([event, now]);
  }
  return { game: now, events, heard };
}
export const kindsOf = (events: readonly CityEvent[]) => events.map(({ event }) => event.type as string);
/** A game that has just asked its first question. */
export const readyCity = (id: CityGameId, round = 1, seed = 7) => playCity(startCity(id, round, seed, 0), 0.5).game;

const towards = (pick: number, to: number): Hands => ({ press: to > pick ? "right" : "left" });

/** Hands that do what the help says, by the keys alone. */
export const byKeys = (game: CityGame): Hands => {
  if (game.id !== "hovering" && game.state.phase !== "play") return {};
  switch (game.id) {
    case "hovering":
      return driving(game);
    case "coding": {
      const hint = ordersHint(game.state);
      if (hint.kind !== "lay") return { press: hint.kind === "take" ? "down" : "go" };
      const to = game.state.board.cards.indexOf(hint.card);
      return to === game.state.pick ? { press: "up" } : towards(game.state.pick, to);
    }
    case "gearing": {
      const hint = gearsHint(game.state);
      if (hint.kind === "go") return { press: "go" };
      if (hint.kind === "way") return { press: hint.way === 1 ? "right" : "left" };
      return hint.peg === game.state.pick ? { press: hint.teeth > game.state.gears[hint.peg] ? "up" : "down" } : towards(game.state.pick, hint.peg);
    }
    case "wiring": {
      const hint = sparksHint(game.state);
      if (hint.kind === "go") return { press: "go" };
      const to = hint.kind === "thing" ? hint.thing : hint.place;
      return to === game.state.pick ? { press: hint.kind === "place" && !hint.on ? "down" : "up" } : towards(game.state.pick, to);
    }
    case "beaming": {
      const hint = beamsHint(game.state);
      return hint.kind === "pick" ? { press: "go" } : { held: { steer: hint.kind === "turn" ? hint.way : 0 } };
    }
    case "sifting": {
      const hint = sortHint(game.state);
      if (hint.kind === "box") return { press: hint.yes ? "left" : "right" };
      if (hint.kind === "lever") return { press: "go" };
      return hint.card === game.state.pick ? { press: "up" } : towards(game.state.pick, hint.card);
    }
  }
};

/** Hands that do what the help says, by what is to be touched on the screen. */
export const byTouch = (game: CityGame): Hands => {
  if (game.id !== "hovering" && game.state.phase !== "play") return {};
  switch (game.id) {
    case "coding": {
      const hint = ordersHint(game.state);
      return hint.kind === "lay" ? { number: game.state.board.cards.indexOf(hint.card) } : hint.kind === "take" ? { tap: hint.at } : { press: "go" };
    }
    case "gearing": {
      const hint = gearsHint(game.state);
      if (hint.kind === "go") return { press: "go" };
      if (hint.kind === "way") return { number: hint.way };
      return hint.peg === game.state.pick ? { number: hint.teeth } : { tap: hint.peg };
    }
    case "wiring": {
      const hint = sparksHint(game.state);
      return hint.kind === "go" ? { press: "go" } : hint.kind === "thing" ? { number: hint.thing } : { tap: hint.place };
    }
    case "beaming": {
      const hint = beamsHint(game.state);
      return hint.kind === "pick" ? { tap: hint.mirror } : { held: { steer: hint.kind === "turn" ? hint.way : 0 } };
    }
    case "sifting": {
      const hint = sortHint(game.state);
      return hint.kind === "box" ? { tap: hint.yes ? 0 : 1 } : hint.kind === "lever" ? { press: "go" } : { number: hint.card };
    }
    default:
      return byKeys(game);
  }
};

/** Hands at the wheel, of somebody who looks up the road and hops when the button lights. */
function driving(game: Extract<CityGame, { id: "hovering" }>): Hands {
  const { racer } = game.state.milo;
  const to = roadSpot(roadNearest(racer.x, racer.z).along + 7 + racer.speed * 0.35, 0);
  const way = Math.atan2(to.x - racer.x, to.z - racer.z) - racer.yaw;
  return { held: { steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(way), Math.cos(way)) * 2)), throttle: 1, hop: hoverGlow(game.state, CITY_CUP) === "hop" } };
}

const PRESSES: readonly CityPress[] = ["left", "right", "up", "down", "go"];
/** Hands that press, tap and choose whatever comes under them. */
export const atRandom = (seed: number, rng: Rng = createRng(seed)) => (): Hands => {
  const by = randInt(rng, 0, 9);
  if (by < 6) return { press: pick(rng, PRESSES) };
  if (by === 6) return { number: pick(rng, [-1, 0, 1, 2, 3, 4, 8, 12, 16, 32]) };
  if (by === 7) return { tap: randInt(rng, 0, 7) };
  return { held: { steer: pick(rng, [-1, 1]), throttle: 1 } };
};
