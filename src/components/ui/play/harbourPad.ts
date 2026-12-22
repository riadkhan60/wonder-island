/**
 * What the screen shows for the games of Puffin Harbour: the buttons of the
 * four games on the quay, what each friend asks for, how much of it is done,
 * the regatta's laps and places, and Sylvie's chart. Plain rules, no drawing.
 */
import type { ActivityGame, ActivityPress } from "@/game/logic/activities";
import { ACTIVITY_HOSTS } from "@/game/logic/activities";
import { compassGuide, squareLook, squareName } from "@/game/logic/captainsCompass";
import { sharesHelp } from "@/game/logic/fairShares";
import { COMPASS_COURSE, REGATTA_COURSES } from "@/game/logic/harbourSite";
import { shopHelp, type Coin } from "@/game/logic/harbourShop";
import { CATCH_NAMES, compassAskLine, shareAskLine, shopAskLine, tallyQuestionLine } from "@/game/logic/harbourWords";
import { berthHelp } from "@/game/logic/measureBerth";
import { lapNow, nextBuoy, pointTowards, regattaGuide, type RegattaState } from "@/game/logic/regatta";
import { byPicture, CATCH, tallyHelp, type Catch } from "@/game/logic/tallyCatch";
import type { IconName } from "../kit/Icon";
import type { KeyHint, RaceCard, TaskCard } from "./actionPad";

/** One button on the quay: a coin, a number, a picture, or something to do. */
export interface QuayButton {
  key: string;
  /** What a screen reader calls it; written on the button too when it has no picture. */
  label: string;
  coin?: Coin;
  number?: number;
  item?: Catch;
  icon?: IconName;
  /** What pressing it does. */
  does: { answer: number } | { press: ActivityPress };
  /** Lit up to help. */
  glow: boolean;
  /** Picked out with the arrow keys. */
  picked: boolean;
  ready: boolean;
}

/** The buttons in two groups: what there is to pick from, and what to do with it. */
export interface QuayPad {
  picks: QuayButton[];
  acts: QuayButton[];
  /** What the keys of a keyboard do just now. */
  hints: KeyHint[];
}

const act = (key: string, label: string, press: ActivityPress, glow: boolean, icon?: IconName): QuayButton => ({ key, label, ...(icon ? { icon } : {}), does: { press }, glow, picked: false, ready: true });
const numbers = (choices: readonly number[], pick: number, lit: number | null): QuayButton[] =>
  choices.map((number, i) => ({ key: `number-${number}`, label: String(number), number, does: { answer: number }, glow: number === lit, picked: i === pick, ready: true }));

/** The buttons of the quay game that is on: while a turn is played, and quietly there while its cheer is heard. */
export function quayPad(game: ActivityGame): QuayPad | null {
  switch (game.id) {
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      if (game.state.phase !== "play" && game.state.phase !== "rest") return null;
      break;
    default:
      return null;
  }
  const { picks, acts } = buttonsOf(game);
  const playing = game.state.phase === "play";
  if (!playing) for (const button of [...picks, ...acts]) button.ready = false;
  return { picks, acts, hints: hintsOf(game, picks) };
}

type QuayGame = Extract<ActivityGame, { id: "paying" | "sharing" | "mooring" | "tallying" }>;

/** With numbers to choose from the keys choose one, where a moment before they moved crates about. */
function hintsOf(game: QuayGame, picks: QuayButton[]): KeyHint[] {
  if (picks.some((button) => button.number !== undefined)) {
    return [
      { keys: ["←", "→"], what: "Pick a number" },
      { keys: ["Space"], what: "Choose" },
    ];
  }
  const hints = quayKeys(game.id);
  const change = game.id === "paying" && game.state.task === "change";
  return change ? hints.map((hint) => (hint.what === "Pay" ? { ...hint, what: "Give the change" } : hint)) : hints;
}

function buttonsOf(game: QuayGame): Omit<QuayPad, "hints"> {
  switch (game.id) {
    case "paying": {
      const { state } = game;
      const help = shopHelp(state);
      return {
        picks: state.purse.map((coin, i) => ({ key: `coin-${coin}`, label: `${coin}`, coin, does: { answer: coin }, glow: help === coin, picked: i === state.pick, ready: true })),
        acts: [act("back", "Take one back", "down", help === "back", "restart"), act("pay", state.task === "change" ? "Give the change!" : "Pay!", "go", help === "pay")],
      };
    }
    case "sharing": {
      const { state } = game;
      const help = sharesHelp(state);
      if (state.step !== "share") return { picks: numbers(state.choices, state.pick, help?.do === "answer" ? help.answer : null), acts: [] };
      const to = help && (help.do === "load" || help.do === "unload") ? help.boat - state.at : 0;
      const moving = to === 0;
      return {
        picks: [
          act("left", "The boat to the left", "left", to < 0, "next"),
          act("out", "Take a crate out", "down", moving && help?.do === "unload"),
          act("in", "Put a crate in", "up", moving && help?.do === "load"),
          act("right", "The boat to the right", "right", to > 0, "next"),
        ],
        acts: [act("fair", "All fair!", "go", help?.do === "fair")],
      };
    }
    case "mooring": {
      const { state } = game;
      const help = berthHelp(state);
      if (state.steps[state.step].kind !== "lay") return { picks: numbers(state.choices, state.pick, help?.do === "answer" ? help.answer : null), acts: [] };
      return {
        picks: [act("out", "Pick one up", "left", help?.do === "lift"), act("in", "Lay one more", "right", help?.do === "lay")],
        acts: [act("measured", "Just as long!", "go", help?.do === "measured")],
      };
    }
    case "tallying": {
      const { state } = game;
      const help = tallyHelp(state);
      if (state.asking !== null && !byPicture(state.questions[state.asking])) return { picks: numbers(state.choices, state.pick, help), acts: [] };
      return { picks: CATCH.map((item, i) => ({ key: item, label: CATCH_NAMES[item].many, item, does: { answer: i }, glow: help === i, picked: i === state.pick, ready: true })), acts: [] };
    }
  }
}

/** What the friend asks for, kept up on their card while it is to be done. */
export function harbourTask(game: ActivityGame): TaskCard | null {
  const card = (words: string, way = false): TaskCard => ({ who: ACTIVITY_HOSTS[game.id], words, sum: null, way });
  switch (game.id) {
    case "sailing": {
      const { state } = game;
      if (state.phase !== "race") return null;
      const next = nextBuoy(state, state.milo);
      const buoy = REGATTA_COURSES[state.round - 1].buoys[next];
      return card(`Buoy\u00a0${next + 1}: ${pointTowards(state.milo.boat, buoy)}!`, true);
    }
    case "charting":
      return game.state.phase === "sail" && game.state.said ? card(compassAskLine(game.state.clue), compassGuide(game.state, COMPASS_COURSE) !== null) : null;
    case "paying": {
      const { state } = game;
      return state.phase === "play" && state.said ? card(shopAskLine(state.task, state.ware, state.price, state.paid)) : null;
    }
    case "sharing": {
      const { state } = game;
      if (state.phase !== "play" || !state.said) return null;
      if (state.step === "share") return card(shareAskLine(state.crates, state.boats.length));
      return card(state.step === "each" ? "How many crates did each boat get?" : "How many are left over on the wharf?");
    }
    case "mooring": {
      const { state } = game;
      if (state.phase !== "play" || !state.said) return null;
      const step = state.steps[state.step];
      if (step.kind === "lay") {
        if (state.unit === "box") return card("How many boxes long is the boat?");
        return card(state.boats.length > 1 ? `How many crates long is the ${step.boat === 0 ? "first" : "second"} boat?` : "How many crates long is this boat?");
      }
      if (step.kind === "more") return card("How many crates longer is the long boat?");
      const length = state.measured[0];
      return card(`Which berth is ${length} ${state.unit === "box" ? "boxes" : "crates"} long?`);
    }
    case "tallying": {
      const { state } = game;
      if (state.phase !== "play" || !state.said) return null;
      return card(state.asking === null ? "What comes ashore? Make its mark!" : tallyQuestionLine(state.questions[state.asking]));
    }
    default:
      return null;
  }
}

/** The way the arrow on the friend's card points, as a heading: to the next buoy, or to a square that has been hard to find. */
export function harbourWay(game: ActivityGame): number | null {
  if (game.id === "sailing") return regattaGuide(game.state, REGATTA_COURSES[game.state.round - 1])?.yaw ?? null;
  if (game.id === "charting") return compassGuide(game.state, COMPASS_COURSE)?.yaw ?? null;
  return null;
}

/** The regatta as it stands: the lap, and Milo's place among the boats; once he is home, the place he came in. */
export function regattaCard(state: RegattaState): RaceCard {
  return { lap: lapNow(state), laps: state.laps, place: state.milo.home ?? state.place, karts: state.rivals.length + 1, home: state.milo.home !== null };
}

/** A square of Sylvie's chart as the screen shows it: `shut` has the Rock in it. */
export interface ChartSquare {
  name: string;
  look: "plain" | "glow" | "tried" | "done" | "shut";
  /** Where the way in the clue starts. */
  from: boolean;
}

/** The chart, square by square from the top left as it is read, north at the top. */
export interface ChartView {
  squares: ChartSquare[];
}

export function chartView(game: ActivityGame): ChartView | null {
  if (game.id !== "charting" || game.state.phase === "done") return null;
  const { state } = game;
  const { columns, rows, shut } = COMPASS_COURSE;
  const squares: ChartSquare[] = [];
  for (let row = rows.length - 1; row >= 0; row--) {
    for (let col = 0; col < columns.length; col++) {
      const { from } = state.clue;
      squares.push({
        name: squareName({ col, row }),
        look: shut.some((s) => s.col === col && s.row === row) ? "shut" : squareLook(state, { col, row }),
        // In the second round the way starts where the boat is, which the chart shows anyway.
        from: state.round === 3 && from !== null && from.col === col && from.row === row,
      });
    }
  }
  return { squares };
}

/** Where something on the water is on the chart, as shares of its width from the west and of its height from the north; it stays on the chart's edge when it is off it. */
export function chartSpot(at: { x: number; z: number }): { across: number; down: number } {
  const { columns, rows, size } = COMPASS_COURSE;
  const share = (value: number, from: number, long: number) => Math.max(0, Math.min(1, (value - from) / long));
  return { across: share(at.x, columns[0] - size / 2, columns.length * size), down: share(at.z, rows[rows.length - 1] - size / 2, rows.length * size) };
}

/** The keys of the quay's games, as each begins. */
export function quayKeys(id: ActivityGame["id"]): KeyHint[] {
  switch (id) {
    case "paying":
      return [
        { keys: ["←", "→"], what: "Pick a coin" },
        { keys: ["↑", "↓"], what: "Put, take back" },
        { keys: ["Space"], what: "Pay" },
      ];
    case "sharing":
      return [
        { keys: ["←", "→"], what: "Pick" },
        { keys: ["↑", "↓"], what: "Crate in, out" },
        { keys: ["Space"], what: "All fair" },
      ];
    case "mooring":
      return [
        { keys: ["←", "→"], what: "One less, one more" },
        { keys: ["Space"], what: "Just as long" },
      ];
    case "tallying":
      return [
        { keys: ["←", "→"], what: "Pick" },
        { keys: ["Space"], what: "Choose" },
      ];
    default:
      return [];
  }
}
