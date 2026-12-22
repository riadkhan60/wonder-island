/**
 * What the six games of Puffin Harbour sound like. Coins clink, crates knock
 * on the planks and chalk squeaks softly; the right answer chimes and another
 * one makes the same gentle sound as in every other game, and a ship's bell
 * is rung for each game finished.
 */
import type { ActivityEvent } from "@/game/logic/activities";
import type { KartEvent } from "@/game/logic/kart";
import type { Sound } from "./townSounds";

type HarbourEvent = Extract<ActivityEvent, { game: "sailing" | "charting" | "paying" | "sharing" | "mooring" | "tallying" }>;

/** The bigger the coin, the lower it clinks. */
const CLINK = { 1: 1.3, 2: 1.18, 5: 1.06, 10: 0.94, 20: 0.84 } as const;

/** For a press that can do nothing just now: the same soft sound as in the town and on the railway. */
const NUDGE: Sound[] = [["boop", { rate: 0.75, volume: 0.7 }]];

const vary = (amount: number) => 1 + (Math.random() - 0.5) * 2 * amount;

/** `knocks` says what the boat sounds like as it bumps into something, or into another boat this fast: as the kart does. */
export function harbourSounds(activity: HarbourEvent, knocks: { kart: (event: KartEvent) => Sound[]; nudge: (speed: number) => Sound }): Sound[] {
  const { type } = activity.event;
  // What every one of them has in common.
  if (type === "finish") return [["shipbell"]];
  if (type === "glow" || type === "done") return [];
  switch (activity.game) {
    case "sailing": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
        case "steady":
          return [["boop"]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "buoy":
          return [["buoy", { rate: vary(0.04) }]];
        case "lap":
          return [[event.last ? "ding" : "lap"]];
        case "astray":
          return [["tryagain", { volume: 0.7 }]];
        case "nudge":
          return [knocks.nudge(event.speed)];
        case "kart":
          return knocks.kart(event.event);
        default:
          return [];
      }
    }
    case "charting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "reached":
          return [["correct"]];
        case "other":
          return [["tryagain"]];
        case "kart":
          return knocks.kart(event.event);
        default:
          return [];
      }
    }
    case "paying": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "coin":
          return [["coin", { rate: CLINK[event.coin] }]];
        case "back":
          return [["coin", { rate: CLINK[event.coin], volume: 0.6 }]];
        case "nudge":
          return NUDGE;
        case "off":
        case "many":
          return [["tryagain"]];
        case "right":
          return [["correct"]];
        default:
          return [];
      }
    }
    case "sharing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
        case "question":
          return [["callout"]];
        case "load":
          return [["stow", { rate: vary(0.06) }]];
        case "unload":
          return [["stow", { rate: 0.85 * vary(0.04), volume: 0.8 }]];
        case "nudge":
          return NUDGE;
        case "uneven":
        case "again":
        case "other":
          return [["tryagain"]];
        case "fair":
        case "right":
          return [["correct"]];
        default:
          return [];
      }
    }
    case "mooring": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
        case "question":
          return [["callout"]];
        case "lay":
          return [["stow", { rate: vary(0.06) }]];
        case "lift":
          return [["stow", { rate: 0.85 * vary(0.04), volume: 0.8 }]];
        case "nudge":
          return NUDGE;
        case "short":
        case "long":
        case "other":
          return [["tryagain"]];
        case "measured":
        case "right":
          return [["correct"]];
        default:
          return [];
      }
    }
    case "tallying": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
        case "question":
          return [["callout"]];
        // The fifth mark is drawn right across the other four.
        case "mark":
          return [["chalk", { rate: (event.marks % 5 === 0 ? 0.75 : 1) * vary(0.04) }]];
        case "chart":
          return [["pick"]];
        case "other":
        case "wrong":
          return [["tryagain"]];
        case "right":
          return [["correct"]];
        default:
          return [];
      }
    }
  }
}

/** What comes of something the child tried, right or not: said as an answer, ahead of a quick word. */
const TRIED: ReadonlySet<string> = new Set(["reached", "other", "off", "many", "uneven", "again", "fair", "short", "long", "measured", "wrong", "right"]);
/** The regatta is a race: nothing in it answers a question. */
export const answersHarbourCall = (activity: HarbourEvent): boolean => activity.game !== "sailing" && TRIED.has(activity.event.type);

/** What is asked is old news once it has been done; after another try it is still to be done, so it must still be heard. */
const SETTLED: ReadonlySet<string> = new Set(["reached", "right", "fair", "measured"]);
export const settlesHarbourCall = (activity: HarbourEvent): boolean => activity.game !== "sailing" && SETTLED.has(activity.event.type);
