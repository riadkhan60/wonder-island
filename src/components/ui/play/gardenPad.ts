/**
 * What the screen shows to play Dewdrop Garden's games with: a button for
 * less and one for more with what they change between them, the one big
 * button that plants, shines, cuts, serves or drums, the numbers to choose
 * from, and the card of what is to be done. Plain rules, no drawing.
 */
import { ACTIVITY_HOSTS, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { dewGlow, type DewState } from "@/game/logic/doubleDew";
import { LAPS, POND_TRACK } from "@/game/logic/pondLaps";
import { sliceGlow } from "@/game/logic/petalCake";
import { plantGlow } from "@/game/logic/seedRows";
import type { AnswerButton, KeyHint, Tally, TaskCard } from "./actionPad";

export interface PadButton {
  press: ActivityPress;
  /** What it does, said to who cannot see the picture; on the big button, the word on it. */
  label: string;
  /** The key that presses it too. */
  key: string;
  glow: boolean;
  ready: boolean;
}

/** A button either side of what they change: how it is drawn is `sign` (less and more) or `slide` (an arrow each way). */
export interface Stepper {
  what: string;
  look: "sign" | "slide";
  less: PadButton;
  more: PadButton;
  /** The number between them, where it is not for the child to count. */
  value: string | null;
}

export interface GardenPad {
  steppers: Stepper[];
  /** The big button. `atOnce` when it presses as it is touched rather than as it is let go: a drum. */
  go: (PadButton & { atOnce: boolean }) | null;
  /** Keys with no button of their own on the screen. */
  hints: KeyHint[];
}

const NO_HINTS: KeyHint[] = [];

/** The buttons of the garden's five standing games; null for every other game. */
export function gardenPad(game: ActivityGame): GardenPad | null {
  /** Makes the buttons of one game: `glow` is the press that is lit to help, if any. */
  const kit = (ready: boolean, glow: ActivityPress | number | null) => {
    const button = (press: ActivityPress, key: string, label: string): PadButton => ({ press, label, key, glow: glow === press, ready });
    return {
      upDown: (what: string, less: string, more: string, value: string | null): Stepper => ({ what, look: "sign", less: button("down", "↓", less), more: button("up", "↑", more), value }),
      leftRight: (what: string, look: Stepper["look"], less: string, more: string, value: string | null): Stepper => ({ what, look, less: button("left", "←", less), more: button("right", "→", more), value }),
      go: (label: string) => ({ ...button("go", "Space", label), atOnce: false }),
    };
  };
  switch (game.id) {
    case "planting": {
      const { state: s } = game;
      if (s.round === 2) return { steppers: [], go: null, hints: NO_HINTS };
      const { upDown, leftRight, go } = kit(s.phase === "set", plantGlow(s));
      const rows = upDown("Rows", "One row less", "One more row", `${s.rows}`);
      const each = leftRight("In a row", "sign", "One seed less in each row", "One more seed in each row", `${s.each}`);
      return { steppers: s.round === 1 ? [rows, each] : [rows], go: go("Plant"), hints: NO_HINTS };
    }
    case "doubling": {
      const { state: s } = game;
      if (s.round === 2) return { steppers: [], go: null, hints: NO_HINTS };
      const { upDown, leftRight, go } = kit(s.phase === "set", dewGlow(s));
      const drops = s.round === 1 ? upDown("Drops", "One drop less", "One more drop", `${s.right}`) : leftRight("Roll a drop", "slide", "Roll a drop to the left", "Roll a drop to the right", null);
      return { steppers: [drops], go: go("Shine"), hints: NO_HINTS };
    }
    case "slicing": {
      const { state: s } = game;
      const { upDown, leftRight, go } = kit(s.phase === "set", sliceGlow(s));
      if (s.round === 3) return { steppers: [upDown("Quarters", "One quarter less", "One more quarter", `${s.at}`)], go: go("Serve"), hints: NO_HINTS };
      const turns = s.round === 2;
      return { steppers: [leftRight(turns ? "Turn" : "Slide", "slide", turns ? "Turn the cutter to the left" : "Slide the cutter left", turns ? "Turn the cutter to the right" : "Slide the cutter right", null)], go: go("Cut"), hints: NO_HINTS };
    }
    case "drumming": {
      const { state: s } = game;
      if (s.round === 3) {
        return {
          steppers: [],
          go: { press: "up", label: "Play", key: "↑", glow: false, ready: s.phase === "make", atOnce: false },
          hints: [
            { keys: ["←", "→"], what: "Pick a place" },
            { keys: ["Space"], what: "Beat or rest" },
          ],
        };
      }
      return { steppers: [], go: { press: "go", label: "Tap", key: "Space", glow: false, ready: s.phase === "turn", atOnce: true }, hints: NO_HINTS };
    }
    case "mirroring":
      return {
        steppers: [],
        go: null,
        hints: [
          { keys: ["←", "↑", "↓", "→"], what: "Pick a square" },
          { keys: ["Space"], what: "Paint it" },
        ],
      };
    default:
      return null;
  }
}

/** Ember's drops, both leaves together. */
const bothLeaves = (s: Pick<DewState, "left" | "right">) => s.left + s.right;

/** The numbers to choose from in the second round of Seed Rows and of Double Dew; null when there are none. */
export function gardenAnswers(game: ActivityGame): AnswerButton[] | null {
  if ((game.id !== "planting" && game.id !== "doubling") || game.state.round !== 2) return null;
  const { choices, tried, phase, good } = game.state;
  if (phase === "finish" || phase === "done") return null;
  const right = game.id === "planting" ? game.state.ask.rows * game.state.ask.each : 2 * game.state.one;
  const glow = game.id === "planting" ? plantGlow(game.state) : dewGlow(game.state);
  return choices.map((number) => {
    const look = tried.includes(number) ? "tried" : glow === number ? "glow" : "plain";
    return { number, look, picked: phase !== "set" && good && number === right, ready: phase === "set" && look !== "tried" };
  });
}

/** What is to be done, kept up while it is. */
export function gardenTask(game: ActivityGame): TaskCard | null {
  const card = (words: string | null, sum: string | null = null): TaskCard => ({ who: ACTIVITY_HOSTS[game.id], words, sum, way: false });
  switch (game.id) {
    case "planting": {
      const { said, phase, round, ask } = game.state;
      if (!said || phase === "finish" || phase === "done") return null;
      if (round === 3) return card(`${ask.each} in each row`, `${ask.rows * ask.each} seeds`);
      return card(null, `${ask.rows} rows of ${ask.each}${round === 2 ? " = ?" : ""}`);
    }
    case "doubling": {
      const { said, phase, round, one } = game.state;
      if (!said || phase === "finish" || phase === "done") return null;
      if (round === 1) return card("Make both leaves the same");
      return round === 2 ? card(null, `${one} + ${one} = ?`) : card("The same on each leaf", `Half of ${bothLeaves(game.state)}`);
    }
    case "mirroring": {
      const { said, phase } = game.state;
      return !said || phase === "finish" || phase === "done" ? null : card("Paint the wings to match");
    }
    case "slicing": {
      const { said, phase, round, want } = game.state;
      if (!said || phase === "finish" || phase === "done") return null;
      if (round === 3) return card(null, `${want} ${want === 1 ? "quarter" : "quarters"}`);
      return card(round === 1 ? "Two halves, just the same" : "Four quarters, all the same");
    }
    case "drumming": {
      const { said, phase } = game.state;
      if (!said) return null;
      if (phase === "listen") return card("Listen!");
      // "Your turn!" is said, and the big button lights up: a card would hold the words over the lights.
      return phase === "make" ? card("Tap to change a beat") : phase === "band" ? card("Here is your band!") : phase === "rest" ? card("Listen!") : null;
    }
    default:
      return null;
  }
}

/** How much of one of the garden's rounds is done: patches, leaves, butterflies, cakes or rows of beats, or laps of the pond. */
export function gardenTally(game: ActivityGame): Tally | null {
  switch (game.id) {
    case "planting":
    case "slicing":
    case "drumming":
      return { done: game.state.right, need: game.state.need };
    case "doubling":
      return { done: game.state.done, need: game.state.need };
    case "mirroring":
      return { done: game.state.flown, need: game.state.need };
    case "skimming": {
      const need = LAPS.laps[game.state.round - 1];
      return { done: Math.max(0, Math.min(need, Math.floor(game.state.progress / POND_TRACK.length))), need };
    }
    default:
      return null;
  }
}
