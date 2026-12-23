/**
 * What the screen shows to play Cogwheel City's games with: the cards laid
 * for the robots and those there are to lay, gears of every size, the things
 * out of Greta's box, the two arrows that turn a mirror, Pascal's boxes and
 * cards, and the big button that sends it all off; the card of what is to be
 * done; and for the Hover Cup the lap, the place and the keys. Plain rules,
 * no drawing.
 */
import { ACTIVITY_HOSTS, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { beamsHint } from "@/game/logic/beamCourt";
import { sparksHint, type SparkThing } from "@/game/logic/brightSparks";
import { ruleWords, thingName } from "@/game/logic/cityWords";
import { GEAR_TEETH, gearsHint, type GearPrize, type GearWay } from "@/game/logic/gearTrain";
import type { HoverCupState } from "@/game/logic/hoverCup";
import { ordersHint, type OrderCard } from "@/game/logic/robotOrders";
import { sortHint, type SortRule } from "@/game/logic/sortMachine";
import type { PlayAction } from "@/game/state/gameStore";
import type { KeyHint, RaceCard, TaskCard } from "./actionPad";

/** What is drawn on a button. */
export type CityPicture =
  | { of: "order"; card: OrderCard }
  /** With the teeth of the biggest there is to choose, to be drawn as big as it is beside that. */
  | { of: "gear"; teeth: number; most: number }
  | { of: "way"; way: GearWay }
  | { of: "thing"; thing: SparkThing }
  | { of: "rule"; rule: SortRule }
  | { of: "arrow"; to: "left" | "right" }
  /** Everything the rule leaves over; the robots' way to go; Gordon's handle; Greta's big switch; the next mirror; Pascal's lever. */
  | { of: "others" | "go" | "handle" | "switch" | "mirror" | "lever" };

/** What a finger on it does: it gives an answer, touches something in the game, presses one of its buttons, or turns something for as long as it stays there. */
export type CityDoes = { answer: number } | { tap: number } | { press: ActivityPress } | { hold: "left" | "right" };

export interface CityButton {
  /** What tells it from the others, from one moment to the next. */
  id: string;
  does: CityDoes;
  picture: CityPicture;
  /** The word or the number on it. */
  word: string | null;
  /** What it is called, for who cannot see it. */
  label: string;
  /** The key that presses it too. */
  key: string | null;
  /** Lit to help. */
  glow: boolean;
  /** The one that the keys have picked out. */
  picked: boolean;
  /** It stays pressed: the gear that is on the peg, a thing that is in the gap, the card being done. */
  down: boolean;
  /** Set aside: a card that was not it. */
  out: boolean;
  /** Whether a press is taken just now. */
  ready: boolean;
  /** What has been found out about a thing: whether it lets a spark through. */
  lets: boolean | null;
}

export interface CityPad {
  /** The places for the robots' cards, those laid and those still free; how many times over the row is done, and which time it is just now, or 0. */
  row: { cards: (CityButton | null)[]; times: number; pass: number } | null;
  /** What there is to choose from, from left to right. */
  picks: CityButton[];
  /** The big button that sets it all going. */
  go: CityButton | null;
  /** Keys with no button of their own on the screen. */
  hints: KeyHint[];
}

const CARD_NAMES: Readonly<Record<OrderCard, string>> = { forward: "Forward", left: "Turn left", right: "Turn right", until: "On until something is in the way" };
const SIZES = ["Small", "Middle", "Big"] as const;
const PRIZES: Readonly<Record<GearPrize, string>> = { windmill: "windmill", cuckoo: "cuckoo", roundabout: "roundabout" };
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const hint = (what: string, ...keys: string[]): KeyHint => ({ keys, what });

/** The buttons of the five games that are played standing; null for every other game. */
export function cityPad(game: ActivityGame): CityPad | null {
  /** Makes the buttons of one game: they take a press while there is something to do. What is to be done next is asked for only once it is lit, for there is nothing next after the last thing. */
  const kit = <S extends { phase: string; lit: boolean }, H>(state: S, hintOf: (state: S) => H) => {
    const ready = state.phase === "play";
    return {
      next: ready && state.lit ? hintOf(state) : null,
      button: (id: string, does: CityDoes, picture: CityPicture, label: string, more: Partial<CityButton> = {}): CityButton => ({
        id,
        does,
        picture,
        word: null,
        label,
        key: null,
        picked: false,
        down: false,
        out: false,
        lets: null,
        glow: false,
        ...more,
        ready: ready && (more.ready ?? true),
      }),
    };
  };
  switch (game.id) {
    case "coding": {
      const { state: s } = game;
      const { button, next } = kit(s, ordersHint);
      const doing = s.phase === "run" && s.at >= 0 ? s.steps[s.at] : null;
      return {
        row: {
          cards: Array.from({ length: s.board.slots }, (_, at) => {
            const card = s.row[at];
            if (!card) return null;
            return button(`laid-${at}`, { tap: at }, { of: "order", card }, `Take back card ${at + 1}: ${CARD_NAMES[card]}`, { down: at === doing?.card, glow: next?.kind === "take" && next.at === at });
          }),
          times: s.board.times,
          pass: doing ? doing.pass + 1 : 0,
        },
        picks: s.board.cards.map((card, i) => button(`card-${card}`, { answer: i }, { of: "order", card }, CARD_NAMES[card], { picked: i === s.pick, glow: next?.kind === "lay" && next.card === card })),
        go: button("go", { press: "go" }, { of: "go" }, "Go", { word: "Go", key: "Space", glow: next?.kind === "go" }),
        hints: [hint("Pick a card", "←", "→"), hint("Lay it", "↑"), hint("Take one back", "↓")],
      };
    }
    case "gearing": {
      const { state: s } = game;
      const { button, next } = kit(s, gearsHint);
      const go = button("go", { press: "go" }, { of: "handle" }, "Turn the handle", { word: "Turn", key: "Space", glow: next?.kind === "go" });
      if (s.round === 2) {
        const way = (to: GearWay, key: string, label: string) => button(`way-${to}`, { answer: to }, { of: "way", way: to }, label, { key, down: s.guess === to, glow: next?.kind === "way" && next.way === to });
        return { row: null, picks: [way(-1, "←", "The other way"), way(1, "→", "The way a clock goes")], go, hints: [] };
      }
      const { open } = s.board;
      const to = next?.kind === "gear" ? next.peg - s.pick : 0;
      const gears = GEAR_TEETH[s.round].map((teeth, i) =>
        button(`gear-${teeth}`, { answer: teeth }, { of: "gear", teeth, most: Math.max(...GEAR_TEETH[s.round as 1 | 3]) }, `${teeth} teeth: the ${SIZES[i].toLowerCase()} gear`, { word: `${teeth}`, down: s.gears[s.pick] === teeth, glow: next?.kind === "gear" && to === 0 && next.teeth === teeth }),
      );
      const arrow = (side: "left" | "right", by: 1 | -1, key: string, label: string) => button(side, { press: side }, { of: "arrow", to: side }, label, { key, ready: open.includes(s.pick + by), glow: to * by > 0 });
      const picks = open.length > 1 ? [arrow("left", -1, "←", "The peg before"), ...gears, arrow("right", 1, "→", "The next peg")] : gears;
      return { row: null, picks, go, hints: [hint("Bigger gear", "↑"), hint("Smaller gear", "↓")] };
    }
    case "wiring": {
      const { state: s } = game;
      const { button, next } = kit(s, sparksHint);
      const go = button("go", { press: "go" }, { of: "switch" }, "Switch it on", { word: "Switch", key: "Space", glow: next?.kind === "go" });
      if (s.round !== 2) return { row: null, picks: [], go, hints: [hint(s.round === 1 ? "Pick a gap" : "Pick a switch", "←", "→"), hint("Close it", "↑"), hint("Open it", "↓")] };
      const picks = s.board.things.map((thing, i) => {
        const lets = s.known[i];
        const name = capitalised(thingName(thing));
        return button(`thing-${thing}`, { answer: i }, { of: "thing", thing }, lets === null ? name : `${name}: ${lets ? "lets a spark through" : "stops a spark"}`, { picked: i === s.pick, down: s.slots.includes(i), lets, glow: next?.kind === "thing" && next.thing === i });
      });
      return { row: null, picks, go, hints: [hint("Pick a thing", "←", "→"), hint("Put it in", "↑"), hint("Take it out", "↓")] };
    }
    case "beaming": {
      const { state: s } = game;
      const { button, next } = kit(s, beamsHint);
      const turn = (hold: "left" | "right", way: GearWay, key: string, label: string) => button(hold, { hold }, { of: "way", way }, label, { key, glow: next?.kind === "turn" && next.way === way });
      const other = button("next", { press: "go" }, { of: "mirror" }, "Next mirror", { word: "Next", key: "Space", glow: next?.kind === "pick" });
      return {
        row: null,
        picks: [turn("left", -1, "←", "Turn it to the left"), ...(s.board.mirrors.length > 1 ? [other] : []), turn("right", 1, "→", "Turn it to the right")],
        go: null,
        hints: [],
      };
    }
    case "sifting": {
      const { state: s } = game;
      const { button, next } = kit(s, sortHint);
      if (s.round < 3) {
        const into = (yes: boolean) => ({ key: yes ? "←" : "→", glow: next?.kind === "box" && next.yes === yes });
        const { rule } = s.board;
        return {
          row: null,
          picks: [button("yes", { tap: 0 }, { of: "rule", rule }, `${capitalised(ruleWords(rule))}: to the left`, into(true)), button("no", { tap: 1 }, { of: "others" }, "Others: to the right", { word: "Others", ...into(false) })],
          go: null,
          hints: [],
        };
      }
      return {
        row: null,
        picks: s.board.cards.map((rule, i) =>
          button(`rule-${i}`, { answer: i }, { of: "rule", rule }, capitalised(ruleWords(rule)), { picked: i === s.pick, down: s.card === i, out: s.out[i], glow: next?.kind === "card" && next.card === i }),
        ),
        go: button("go", { press: "go" }, { of: "lever" }, "Pull the lever", { word: "Pull", key: "Space", glow: next?.kind === "lever" }),
        hints: [hint("Pick a card", "←", "→"), hint("This one!", "↑")],
      };
    }
    default:
      return null;
  }
}

/** What is to be done, kept up while it is. */
export function cityTask(game: ActivityGame): TaskCard | null {
  switch (game.id) {
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting": {
      const { asked, phase } = game.state;
      if (!asked || phase === "finish" || phase === "done") return null;
      const [words, sum] = whatToDo(game);
      return { who: ACTIVITY_HOSTS[game.id], words, sum, way: false };
    }
    default:
      return null;
  }
}

/** In a few words; or where numbers count, in numbers. */
function whatToDo(game: Extract<ActivityGame, { id: "coding" | "gearing" | "wiring" | "beaming" | "sifting" }>): [words: string | null, sum: string | null] {
  switch (game.id) {
    case "coding": {
      const { round } = game.state;
      return [round === 1 ? "Bring Tock to the mat!" : round === 2 ? "Tock does your row three times!" : "One row, both robots home!", null];
    }
    case "gearing": {
      const { prize, wish } = game.state.board;
      const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
      if (wish) return [null, `${some(wish.turns, "turn")} = ${some(wish.rings, "ring")}`];
      return [prize ? `Reach the ${PRIZES[prize]}!` : "Which way will the last one turn?", null];
    }
    case "wiring": {
      const { dark, wish } = game.state.board;
      if (wish) return [wish.length > 1 ? "Light the star and the moon!" : `Light only the ${wish[0]}!`, null];
      return [dark ? "Keep the lamp dark!" : "Light the lamp!", null];
    }
    case "beaming": {
      const { flowers, together } = game.state.board;
      return [together ? "Wake both sisters together!" : flowers.length > 1 ? "Wake the flowers!" : "Wake the flower!", null];
    }
    case "sifting": {
      const { round, board } = game.state;
      return [round === 3 ? "Which card is the secret rule?" : `${capitalised(ruleWords(board.rule))} go left!`, null];
    }
  }
}

/** The Hover Cup as it stands: the lap and the place, and never how long it takes. */
export function cupCard(cup: HoverCupState): RaceCard {
  return {
    // Before the line Milo is about to begin the first lap.
    lap: Math.max(1, cup.lap),
    laps: cup.laps,
    place: cup.place,
    karts: cup.rivals.length + 1,
    home: cup.phase === "finish" || cup.phase === "done",
  };
}

/** The keys of the hover racer, in the race and about the city; with the way out while E is that. */
export function hoverKeys(action: PlayAction | null): KeyHint[] {
  const card = [hint("Go", "↑"), hint("Back", "↓"), hint("Steer", "←", "→"), hint("Hop", "Space")];
  return action === "kart-out" ? [...card, hint("Hop out", "E")] : card;
}
