/**
 * What the screen shows for the games of Lantern Fair: what there is to pick
 * from (pegs, turns of the big wheel, faces, numbers and tiles), what is set
 * between a button for less and one for more, the big button that does it,
 * the card with what the friend asks for, and for the marble run the laps,
 * the places and the call at the fork. Plain rules, no drawing.
 */
import { ACTIVITY_HOSTS, type ActivityGame, type AnyPress } from "@/game/logic/activities";
import { wheelFree, wheelHelp, type RiderId, type Turn } from "@/game/logic/bigWheel";
import { coasterFree, coasterHelp, tooTall } from "@/game/logic/coasterHills";
import { beckons } from "@/game/logic/fairGame";
import { MARBLE_COURSE } from "@/game/logic/fairSite";
import { turnWords } from "@/game/logic/fairWords";
import { hoopHelp, hoopsFree, hoopTotal, PEGS, tossStop } from "@/game/logic/hoopToss";
import { golfFree, golfHelp } from "@/game/logic/lanternGolf";
import { forkCall, marbleGlow, marbleLap } from "@/game/logic/marbleRun";
import { numberWord } from "@/game/logic/narration";
import { tileSquares, WHOLE, type TileKind } from "@/game/logic/stageShapes";
import { FROM_TRAY, stageFree, stageHelp, takesUp } from "@/game/logic/stageTiles";
import type { NpcId } from "@/game/world/types";
import type { IconName } from "../kit/Icon";
import type { CallCard, KeyHint, Pedal, RaceCard, TaskCard } from "./actionPad";

/** What pressing a button does: a press of the game's own, a touch on something in the world (the car, a peg, a tile), or an answer, counted from 0. */
export type FairDoes = { press: AnyPress } | { tap: number } | { answer: number };

interface FairButton {
  /** What a screen reader calls it. */
  name: string;
  does: FairDoes;
  /** Lit up to help. */
  glow: boolean;
  /** Whether the game would take the press just now. */
  ready: boolean;
}

/**
 * What is drawn on something to pick. The last two are the airfield's (see
 * airfieldPad.ts): a plane with its number, in the colours of whoever flies
 * it, or a cloud while nobody can be seen; and a hold in a cargo plane with the
 * number it has and the crates that stand in it.
 */
export type FairLook =
  | { kind: "peg"; worth: number }
  | { kind: "turn"; turn: Turn }
  | { kind: "face"; who: RiderId }
  | { kind: "number"; number: number }
  | { kind: "tile"; tile: TileKind; turn: number; across: number }
  | { kind: "plane"; number: number; pilot: NpcId | null }
  | { kind: "hold"; step: number; crates: number };

export interface FairPick extends FairButton {
  key: string;
  look: FairLook;
  /** Picked out with the arrow keys; of the tiles, the one in hand. */
  picked: boolean;
  /** A tile that lies on the stage already, or a plane that is down. */
  laid: boolean;
}

export interface FairAct extends FairButton {
  /** What is written on it; nothing on the two buttons of a stepper, which are drawn. */
  word: string;
  icon: IconName | null;
  /** The key that does the same, if there is one just now. */
  key: string | null;
}

/** Something to set between two buttons: less and more, or an arrow either way. */
export interface FairStepper {
  what: string;
  look: "sign" | "slide";
  value: string | null;
  less: FairAct;
  more: FairAct;
}

export interface FairPad {
  /** A turn to think through, as a picture: the big wheel's, before it is said who comes, and the mill's. */
  turn: Turn | null;
  /** What the hoops on the pegs come to, and the way the number was made the first time when another is asked for. */
  sum: string | null;
  before: string | null;
  picks: FairPick[];
  steppers: FairStepper[];
  /** Takes back the last thing done. */
  undo: FairAct | null;
  /** The big button. */
  go: FairAct | null;
  /** Keys with no button of their own on the screen. */
  hints: KeyHint[];
  /** The half of the picture in which there is what the buttons stand for, when it goes right across the screen: they are under that half. */
  half?: "left" | "right";
}

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** A pad with nothing on it yet. */
export const NO_BUTTONS: FairPad = { turn: null, sum: null, before: null, picks: [], steppers: [], undo: null, go: null, hints: [] };

/** Numbers added up, written out: "5 + 5 + 2 = 12"; one alone is just itself. */
export const sumOf = (parts: readonly number[]): string => (parts.length < 2 ? `${hoopTotal(parts)}` : `${parts.join(" + ")} = ${hoopTotal(parts)}`);

/** How many squares a tile is long. */
const longOf = (kind: TileKind): number => Math.max(...tileSquares(kind, 0).map((square) => Math.max(square.x, square.z))) + 1;

/** The squares a tile covers, in words. */
function covers(kind: TileKind): string {
  if (kind === "half") return "half a square";
  const count = tileSquares(kind, 0).filter((square) => square.part === WHOLE).length;
  return `${kind === "corner" ? "a corner of " : ""}${numberWord(count)} squares`;
}

/**
 * The buttons of the game that is on: while a turn is played, and quietly
 * there while its cheer is heard. The car that Milo rides once the coaster is
 * built has one of its own, to hop off.
 */
export function fairPad(game: ActivityGame): FairPad | null {
  if (game.id === "coasting" && game.state.phase === "finish" && game.state.riding) {
    return { ...NO_BUTTONS, go: { word: "Hop off", name: "Hop off the car", icon: "hopOff", key: "Space", does: { press: "go" }, glow: false, ready: true } };
  }
  switch (game.id) {
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      if (game.state.phase !== "play" && game.state.phase !== "rest") return null;
      break;
    default:
      return null;
  }
  /** Makes the buttons of one game: `lit` is the press that is lit to help, if any. */
  const kit = (ready: boolean, lit: AnyPress | null) => {
    const press = (does: AnyPress, key: string, name: string, word = "", icon: IconName | null = null): FairAct => ({ word, name, icon, key, does: { press: does }, glow: lit === does, ready });
    return {
      press,
      upDown: (what: string, value: string, less: string, more: string): FairStepper => ({ what, look: "sign", value, less: press("down", "↓", less), more: press("up", "↑", more) }),
      turns: (what: string, less: string, more: string): FairStepper => ({ what, look: "slide", value: null, less: press("left", "←", less), more: press("right", "→", more) }),
    };
  };
  switch (game.id) {
    case "coasting": {
      const { state } = game;
      const { round, start, hills, held, pick } = state;
      const ready = coasterFree(state);
      const next = coasterHelp(state);
      // Before the way is lit the car lights up only where it stands ready to get over them all.
      const send = next ? next.do === "send" : round < 3 && !held && beckons(state) && ready && tooTall(start, hills) === null;
      const { press, upDown } = kit(ready, next && (next.do === "up" || next.do === "down" || next.do === "drop") ? (next.do === "drop" ? "go" : next.do) : null);
      if (held) {
        return { ...NO_BUTTONS, go: press("go", "Space", "Put the hill down", "Put down", "putDown"), hints: [{ keys: ["←", "→"], what: "Carry the hill" }] };
      }
      const go: FairAct = { word: "Send", name: "Send the car", icon: "play", key: round === 3 || pick === 0 ? "Space" : null, does: { tap: 0 }, glow: send, ready };
      if (round === 3) return { ...NO_BUTTONS, steppers: [upDown("Start", `${start}`, "Start lower", "Start higher")], go };
      return { ...NO_BUTTONS, go, hints: [{ keys: ["←", "→"], what: "Pick a hill" }, ...(pick === 0 ? [] : [{ keys: ["Space"], what: "Lift it" }])] };
    }
    case "putting": {
      const { state } = game;
      const { press, upDown, turns } = kit(golfFree(state), golfHelp(state)?.press ?? null);
      const way = state.round === 3 ? turns("Chute", "Turn the chute to the left", "Turn the chute to the right") : turns("Arrow", "Turn the arrow to the left", "Turn the arrow to the right");
      return {
        ...NO_BUTTONS,
        // Which way the mill turns is what the last round is about.
        turn: state.spin === 0 ? null : { quarters: 1, way: state.spin },
        steppers: state.strongest === 1 ? [way] : [way, upDown("Push", `${state.strength}`, "Push softer", "Push harder")],
        go: press("go", "Space", "Roll the ball", "Roll", "play"),
      };
    }
    case "tossing": {
      const { state } = game;
      const ready = hoopsFree(state);
      const next = hoopHelp(state);
      const back = next ? next.do === "take" : (state.refused || beckons(state)) && ready && tossStop(state) !== null;
      return {
        ...NO_BUTTONS,
        sum: sumOf(state.over),
        before: state.before && sumOf(state.before),
        picks: PEGS.map((worth, i) => ({
          key: `peg-${worth}`,
          name: `Toss a hoop over the ${worth}`,
          look: { kind: "peg", worth },
          does: { tap: i },
          glow: next?.do === "throw" && next.peg === worth,
          ready,
          picked: i === state.pick,
          laid: false,
        })),
        undo: { word: "Take back", name: "Take one hoop back", icon: "undo", key: "↓", does: { press: "down" }, glow: back, ready },
        hints: [
          { keys: ["←", "→"], what: "Pick a peg" },
          { keys: ["Space"], what: "Toss a hoop" },
        ],
      };
    }
    case "wheeling": {
      const { state } = game;
      const { ask, cards, riders } = state;
      const lit = wheelHelp(state);
      const rest = (answer: number) => ({ does: { answer }, glow: lit === answer, ready: wheelFree(state), picked: state.pick === answer, laid: false });
      return {
        ...NO_BUTTONS,
        turn: ask.kind === "tell" ? ask.turn : null,
        picks:
          ask.kind === "tell"
            ? riders.map((who, i) => ({ key: who, name: capitalised(who), look: { kind: "face", who }, ...rest(i) }))
            : cards.map((turn, i) => ({ key: `${turn.quarters}:${turn.way}`, name: capitalised(turnWords(turn)), look: { kind: "turn", turn }, ...rest(i) })),
        hints: [
          { keys: ["←", "→"], what: ask.kind === "tell" ? "Pick a friend" : "Pick a card" },
          { keys: ["Space"], what: ask.kind === "tell" ? "Say who" : "Turn the wheel" },
        ],
      };
    }
    case "tiling": {
      const { state } = game;
      const { step, choices, tiles, laid, turns, hand, floor } = state;
      const ready = stageFree(state);
      const next = stageHelp(state);
      if (step === "count") {
        return {
          ...NO_BUTTONS,
          picks: choices.map((number, i) => ({
            key: `${number}`,
            name: `${number}`,
            look: { kind: "number", number },
            does: { answer: i },
            glow: next !== null && number === floor.squares,
            ready,
            picked: i === state.pick,
            laid: false,
          })),
          hints: [
            { keys: ["←", "→"], what: "Pick a number" },
            { keys: ["Space"], what: "That many!" },
          ],
        };
      }
      // Drawn as big as the longest of them allows, and all to one scale.
      const across = Math.max(...tiles.map(longOf));
      return {
        ...NO_BUTTONS,
        picks: tiles.map((tile, i) => {
          const lying = laid[i];
          const does: FairDoes = i === hand ? { press: "turn" } : { tap: FROM_TRAY + i };
          const name = `${i === hand ? "Turn this tile" : lying ? `Take up tile ${i + 1}` : `Take tile ${i + 1}`}, ${covers(tile)}`;
          return { key: `tile-${i}`, name, look: { kind: "tile", tile, turn: lying ? lying.turn : turns[i], across }, does, glow: next?.tile === i, ready, picked: i === hand, laid: lying !== null };
        }),
        // While a tile is to come up again it is the tile that is lit, and nothing else.
        go: kit(ready, next?.tile === null && next.press === "turn" ? "turn" : null).press("turn", "Z", "Turn the tile", "Turn", "restart"),
        hints: [
          { keys: ["←", "↑", "↓", "→"], what: "Move it" },
          ...(laid.filter((tile) => tile === null).length > 1 ? [{ keys: ["X"], what: "Another tile" }] : []),
          { keys: ["Space"], what: takesUp(state) === null ? "Lay it" : "Take it up" },
        ],
      };
    }
  }
}

/** What is asked for in the games played standing, kept up while it is to be done. */
export function fairTask(game: ActivityGame): TaskCard | null {
  switch (game.id) {
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      if (!game.state.said || game.state.phase === "finish" || game.state.phase === "done") return null;
      break;
    default:
      return null;
  }
  const card = (words: string, sum: string | null = null): TaskCard => ({ who: ACTIVITY_HOSTS[game.id], words, sum, way: false });
  switch (game.id) {
    case "coasting":
      return card(game.state.round === 3 ? "Find the lowest start that works!" : "Get the car over every hill!");
    case "putting": {
      const { round, spin } = game.state;
      if (round === 3) return card(`The mill turns a quarter ${spin === 1 ? "right" : "left"}!`);
      return card(round === 1 ? "Roll the ball into the hole!" : "Off the wall, and into the hole!");
    }
    case "tossing": {
      const { round, total, before } = game.state;
      return card(before ? "Another way to make" : round === 2 ? "With three hoops, make" : "Make", `${total}`);
    }
    case "wheeling": {
      const { ask } = game.state;
      if (ask.kind === "tell") return card(ask.spot === "top" ? "Who will be at the top?" : "Who will be down here?");
      return card(ask.kind === "round" ? `${capitalised(ask.who)} wants to go right round!` : `Bring ${capitalised(ask.who)} down here!`);
    }
    case "tiling":
      return card(game.state.step === "count" ? "How many squares are there?" : `Cover the whole ${game.state.floor.name}!`);
  }
}

/** The marble run's laps, and Milo's place among everybody who rolls. */
export function fairRace(game: ActivityGame): RaceCard | null {
  if (game.id !== "marbling") return null;
  const { milo, laps, place, rivals } = game.state;
  return { lap: marbleLap(game.state, MARBLE_COURSE), laps, place: milo.home ?? place, karts: rivals.length + 1, home: milo.home !== null };
}

/** Paco's call at the fork, with an arrow the way Milo has not been yet. */
export function fairCall(game: ActivityGame): CallCard | null {
  const call = game.id === "marbling" ? forkCall(game.state, MARBLE_COURSE) : null;
  if (!call) return null;
  const word = call.tried === null ? "Straight\u00a0on, or left?" : call.tried === "run" ? "Straight\u00a0on this time!" : "Left this time!";
  return { who: ACTIVITY_HOSTS.marbling, word, arrow: call.tried === null ? null : call.tried === "run" ? "up" : "left", glow: false };
}

/** The pedal that lights up in the ball: Go, while one who stands still is told to hold it. */
export const fairPedal = (game: ActivityGame): Pedal | undefined => (game.id === "marbling" && marbleGlow(game.state) ? "go" : undefined);
