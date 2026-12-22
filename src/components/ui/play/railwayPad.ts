/**
 * What the screen shows while one of Whistle Junction's games is on: the
 * buttons that couple coaches, pick a siding, turn the clock and lay the
 * plan, with the one to press next lit when a child needs the help; what the
 * friend asked for, written big; the laps and places of the race; and the
 * keys that do the same. Plain rules, no drawing: the overlay draws them.
 */
import { ACTIVITY_HOSTS, type ActivityGame, type ActivityPress } from "@/game/logic/activities";
import { RACE, raceGlow } from "@/game/logic/loopRace";
import { timetable } from "@/game/logic/railwayWords";
import { haltNumber, routeGlow } from "@/game/logic/routePlan";
import { CLOCK, clockGlow } from "@/game/logic/stationClock";
import { tensGlow } from "@/game/logic/tensTrain";
import { yardGlow } from "@/game/logic/tenYard";
import type { RailwayGameId } from "@/game/world/types";
import type { ButtonTone } from "../kit/Button";
import type { IconName } from "../kit/Icon";
import type { KeyHint, RaceCard, TaskCard } from "./actionPad";

/** Under the thumbs in the cab: Go and Brake, the whistle, and the lever for the points. */
export type LeverKind = "go" | "brake" | "whistle" | "left" | "right";

/** One big button of a railway game that is pressed rather than held. */
export interface PressButton {
  press: ActivityPress;
  /** What stands on it: a few letters, or a picture turned to point a way. */
  text: string | null;
  icon: IconName | null;
  /** How far the picture is turned, in quarters of the way round. */
  turn: number;
  /** What it does, for a screen reader. */
  name: string;
  tone: ButtonTone;
  glow: boolean;
}

/** Buttons that belong together, with the word over them. */
export interface PressGroup {
  caption: string | null;
  buttons: PressButton[];
}

/** The buttons under one of the games played beside the line: those that change something, and the one that says "I am ready". */
export interface PressPad {
  groups: PressGroup[];
  go: PressButton;
  /** Whether presses count now, or everybody is watching what happens. */
  ready: boolean;
}

const button = (glow: string | null) => (press: ActivityPress, name: string, tone: ButtonTone, look: { text?: string; icon?: IconName; turn?: number }): PressButton => ({
  press,
  text: look.text ?? null,
  icon: look.icon ?? null,
  turn: look.turn ?? 0,
  name,
  tone,
  glow: glow === press,
});

export function pressPad(game: ActivityGame): PressPad | null {
  switch (game.id) {
    case "coupling": {
      const { state } = game;
      if (state.phase === "finish" || state.phase === "done") return null;
      const make = button(tensGlow(state));
      return {
        groups: [
          { caption: "Coaches", buttons: [make("down", "Take a coach of ten off", "sky", { text: "−10" }), make("up", "Add a coach of ten", "sky", { text: "+10" })] },
          { caption: "Trucks", buttons: [make("left", "Take a truck of one off", "sun", { text: "−1" }), make("right", "Add a truck of one", "sun", { text: "+1" })] },
        ],
        go: make("go", "Blow the whistle", "leaf", { text: "Whistle!" }),
        ready: state.phase === "build",
      };
    }
    case "shunting": {
      const { state } = game;
      if (state.phase === "finish" || state.phase === "done") return null;
      const fits = yardGlow(state);
      const make = button(fits === null ? null : fits < state.at ? "left" : fits > state.at ? "right" : "go");
      return {
        groups: [
          { caption: null, buttons: [make("left", "The truck on the left", "sky", { icon: "next", turn: 2 })] },
          { caption: null, buttons: [make("right", "The truck on the right", "sky", { icon: "next" })] },
        ],
        go: make("go", "Send it", "leaf", { text: "Send it!" }),
        ready: state.phase === "choose",
      };
    }
    case "chiming": {
      const { state } = game;
      if (state.phase === "finish" || state.phase === "done") return null;
      const make = button(clockGlow(state));
      const turn = CLOCK.turn[state.round - 1];
      // The hour's buttons wear the red of the hour hand, and the minutes' the blue of the minute hand.
      const hours: PressGroup = { caption: "1 hour", buttons: [make("down", "Back one hour", "coral", { text: "−" }), make("up", "On one hour", "coral", { text: "+" })] };
      const minutes: PressGroup = {
        caption: `${turn} minutes`,
        buttons: [make("left", `Back ${turn} minutes`, "sky", { text: "−" }), make("right", `On ${turn} minutes`, "sky", { text: "+" })],
      };
      return { groups: turn === 60 ? [hours] : [hours, minutes], go: make("go", "Ring the bell", "leaf", { text: "Ring!" }), ready: state.phase === "set" };
    }
    case "routing": {
      const { state } = game;
      if (state.phase === "finish" || state.phase === "done") return null;
      const make = button(routeGlow(state));
      return {
        groups: [
          {
            caption: null,
            buttons: [
              make("left", "Lay an arrow to the left", "sky", { icon: "next", turn: 2.5 }),
              make("up", "Lay an arrow straight on", "sky", { icon: "next", turn: 3 }),
              make("right", "Lay an arrow to the right", "sky", { icon: "next", turn: 3.5 }),
            ],
          },
          { caption: null, buttons: [make("down", "Take the last arrow back", "sun", { icon: "restart" })] },
        ],
        go: make("go", "Send the train", "leaf", { text: "Send!" }),
        ready: state.phase === "plan",
      };
    }
    default:
      return null;
  }
}

/** Which lever of the cab glows to help: only in the race, whose friend says so too. */
export function leverGlow(game: ActivityGame): LeverKind | null {
  return game.id === "steaming" ? raceGlow(game.state) : null;
}

/** What a friend of the railway asked for, kept up while it is to be done. */
export function railwayTask(game: ActivityGame): TaskCard | null {
  const card = (id: RailwayGameId, words: string | null, sum: string | null): TaskCard => ({ who: ACTIVITY_HOSTS[id], words, sum, way: false });
  switch (game.id) {
    case "coupling": {
      const { phase, waiting, aboard } = game.state;
      return phase === "build" ? card("coupling", "Make seats for", aboard > 0 ? `${waiting} + ${aboard}` : `${waiting}`) : null;
    }
    case "stopping": {
      const { phase, target } = game.state;
      return phase === "drive" || phase === "rest" ? card("stopping", "Stop at", `${target}`) : null;
    }
    case "shunting": {
      const { phase, front, goal } = game.state;
      return phase === "finish" || phase === "done" ? null : card("shunting", null, `${front} + ? = ${goal}`);
    }
    case "chiming": {
      const { phase, target } = game.state;
      if (phase !== "set") return null;
      const { words, figures } = timetable(target);
      return card("chiming", words, figures);
    }
    case "routing": {
      const { phase, halt } = game.state;
      return phase === "plan" || phase === "run" ? card("routing", "Parcel for halt", `${haltNumber(halt)}`) : null;
    }
    default:
      return null;
  }
}

/** The race round the loop as it stands: the lap Milo is on, and his place among the three engines. */
export function engineRace(game: ActivityGame): RaceCard | null {
  if (game.id !== "steaming") return null;
  const { right, need, place, phase, rivals, round } = game.state;
  const laps = RACE.laps[round - 1];
  return { lap: Math.min(laps, right + 1), laps, place, karts: rivals.length + 1, home: right >= need || phase === "finish" || phase === "done" };
}

/** How many of a railway game's questions are done, of those that finish the round. The race shows its laps instead. */
export function railwayTally(game: ActivityGame): { right: number; need: number } | null {
  switch (game.id) {
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
      return { right: game.state.right, need: game.state.need };
    default:
      return null;
  }
}

/** The cab's keys. Between the games the lever for the points is worked too. */
const CAB_KEYS: readonly KeyHint[] = [
  { keys: ["↑"], what: "Go" },
  { keys: ["↓"], what: "Brake, then back up" },
  { keys: ["Space"], what: "Whistle" },
];

/** The keys that play each of the railway's games, on the card shown with a keyboard. */
export function railwayKeys(id: RailwayGameId): KeyHint[] {
  switch (id) {
    case "steaming":
    case "stopping":
      return CAB_KEYS.map((hint) => ({ ...hint, keys: [...hint.keys] }));
    case "coupling":
      return [
        { keys: ["↑", "↓"], what: "Coaches" },
        { keys: ["→", "←"], what: "Trucks" },
        { keys: ["Space"], what: "Whistle" },
      ];
    case "shunting":
      return [
        { keys: ["←", "→"], what: "Pick a truck" },
        { keys: ["Space"], what: "Send it" },
      ];
    case "chiming":
      return [
        { keys: ["↑", "↓"], what: "Hours" },
        { keys: ["→", "←"], what: "Turn the hands" },
        { keys: ["Space"], what: "Ring the bell" },
      ];
    case "routing":
      return [
        { keys: ["←", "↑", "→"], what: "Lay an arrow" },
        { keys: ["↓"], what: "Take one back" },
        { keys: ["Space"], what: "Send the train" },
      ];
  }
}

/** The keys while Milo drives his engine about between the games; while E is the way out, that too. */
export function engineKeys(out: boolean): KeyHint[] {
  const keys: KeyHint[] = [...CAB_KEYS.map((hint) => ({ ...hint, keys: [...hint.keys] })), { keys: ["←", "→"], what: "Pick a track" }];
  return out ? [...keys, { keys: ["E"], what: "Hop out" }] : keys;
}
