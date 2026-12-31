/**
 * What Lantern Fair sounds like: its six games, its two rides and the big airy
 * ball Milo rolls about in. A hill clonks lower the taller it is and a hoop
 * knocks lower the bigger its peg; the car rings a note for every hill it gets
 * over and the big wheel clonks at every quarter it turns, each a little
 * higher, so that both can be counted along by ear. The right answer chimes
 * and another one makes the same gentle sound as in every other game, and the
 * fair's little barrel organ plays a flourish for each game finished.
 */
import type { ActivityEvent } from "@/game/logic/activities";
import { BALL } from "@/game/logic/ball";
import { WHEELING, turnTime } from "@/game/logic/bigWheel";
import { HELTER_TIMES, type FairRideId, type FairRidePart } from "@/game/logic/fairRides";
import type { KartEvent } from "@/game/logic/kart";
import { SLIDE } from "@/game/world/funfair/rides";
import type { FunfairGameId } from "@/game/world/types";
import type { EngineSound } from "./audio";
import type { Sound } from "./townSounds";

type FairEvent = Extract<ActivityEvent, { game: FunfairGameId }>;

/** For a press that can do nothing just now: the same soft sound as in the town, on the railway and in the harbour. */
const NUDGE: Sound[] = [["boop", { rate: 0.75, volume: 0.7 }]];
const OTHER: Sound[] = [["tryagain"]];
const RIGHT: Sound[] = [["correct"]];
const ASKED: Sound[] = [["callout"]];

const vary = (amount: number) => 1 + (Math.random() - 0.5) * 2 * amount;

/** So many steps up the five notes that always sound well together. */
const STEPS = [0, 2, 4, 7, 9, 12, 14] as const;
const rising = (step: number): number => 2 ** (STEPS[Math.max(0, Math.min(STEPS.length - 1, step))] / 12);

/** The bigger the peg, the lower a hoop knocks on it. */
const PEG: Readonly<Record<number, number>> = { 2: 1.2, 3: 1.1, 5: 0.97, 10: 0.82 };
/** The taller a hill, the lower it clonks. */
const hillPitch = (height: number): number => 1.32 - 0.085 * height;

/** The clonks of the big wheel, one just as it has gone each quarter: evenly all the way but for its getting going and its coming to rest. */
function quarters(count: number): Sound[] {
  return Array.from({ length: count }, (_, i): Sound => {
    const at = i + 1 === count ? turnTime(count) - 0.1 : (i + 1) / WHEELING.speed + WHEELING.ease / 2;
    return ["quarter", { rate: rising(i) }, Math.round(at * 1000)];
  });
}

/** `knocks` says what the ball sounds like as it bumps into something, or into another ball this fast: as the kart does. */
export function fairSounds(activity: FairEvent, knocks: { kart: (event: KartEvent) => Sound[]; nudge: (speed: number) => Sound }): Sound[] {
  // What every one of them has in common.
  if (activity.event.type === "finish") return [["organ"]];
  switch (activity.game) {
    case "marbling": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
        case "steady":
          return [["boop"]];
        case "go":
          return [["boop", { rate: 2 }]];
        // The big bell rings for the last lap, as it does in every race, however it came to be the last.
        case "lap":
          return [[event.last ? "ding" : "lap"]];
        case "fewer":
          return [["ding"]];
        case "fork":
          return ASKED;
        // He has been both ways, and has found out which was quicker.
        case "way":
          return event.quicker === null ? [] : RIGHT;
        case "quick":
          return [["swish", { rate: 0.8 }]];
        case "place":
          return event.place < event.was && event.place <= 3 ? [["swish", { rate: 1.15 * vary(0.05), volume: 0.7 }]] : [];
        case "nudge":
          return [knocks.nudge(event.speed)];
        case "kart":
          return knocks.kart(event.event);
        default:
          return [];
      }
    }
    case "coasting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "lift":
          return [["pick", { rate: hillPitch(event.height) }]];
        case "swap":
          return [["tock", { rate: hillPitch(event.height), volume: 0.7 }]];
        case "show":
          return [["tock", { rate: hillPitch(event.height), volume: 0.35 }]];
        case "drop":
          return [["stack", { rate: hillPitch(event.height) }]];
        case "start":
          return [["ratchet", { rate: 0.5 + 0.07 * event.start }]];
        case "nudge":
          return NUDGE;
        case "send":
        case "ride":
          return [["trundle"]];
        case "over":
          return [["chime", { rate: rising(event.hill - 1), volume: 0.6 }]];
        case "short":
        case "spare":
          return OTHER;
        case "right":
          return RIGHT;
        case "off":
          return [["jump"]];
        default:
          return [];
      }
    }
    case "putting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "aim":
          return [["tick", { rate: vary(0.03), volume: 0.7 }]];
        // The chute goes a quarter of the way round, and so does the mill with the ball in it.
        case "turn":
          return [["twist"]];
        case "mill":
          return [["creak", { rate: 1.25, volume: 0.8 }]];
        case "strength":
          return [["tock", { rate: 0.85 + 0.07 * event.strength }]];
        case "nudge":
          return NUDGE;
        case "putt":
          return [["putt"]];
        case "wall":
          return [["tock", { rate: 0.7, volume: 0.8 }]];
        case "out":
          return [["tock", { rate: 0.8, volume: 0.6 }]];
        case "short":
        case "past":
        case "wide":
        case "bump":
        case "along":
        case "side":
          return OTHER;
        case "right":
          return [["holed"], ["correct", {}, 260]];
        default:
          return [];
      }
    }
    case "tossing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "throw":
          return [["swish", { rate: 1.2 * vary(0.05), volume: 0.7 }]];
        case "land":
          return [["hoopla", { rate: PEG[event.peg] ?? 1 }]];
        case "take":
          return [["hoopla", { rate: 1.12 * (PEG[event.peg] ?? 1), volume: 0.55 }]];
        case "nudge":
          return NUDGE;
        case "over":
        case "short":
        case "count":
        case "same":
          return OTHER;
        case "right":
          return RIGHT;
        default:
          return [];
      }
    }
    case "wheeling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return ASKED;
        case "turn":
          return [["creak", { rate: 0.85, volume: 0.7 }], ...quarters(event.quarters)];
        case "back":
          return [["creak", { rate: 0.75, volume: 0.5 }]];
        case "other":
          return OTHER;
        case "right":
          return RIGHT;
        default:
          return [];
      }
    }
    case "tiling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
        case "question":
          return ASKED;
        case "hold":
          return [["pick", { rate: vary(0.05) }]];
        case "turn":
          return [["twist", { rate: vary(0.04) }]];
        case "lay":
          return [["plank", { rate: 1.25 * vary(0.05) }]];
        case "lift":
          return [["plank", { rate: 1.5 * vary(0.05), volume: 0.6 }]];
        case "nudge":
          return NUDGE;
        case "stuck":
        case "other":
          return OTHER;
        case "covered":
        case "right":
          return RIGHT;
        default:
          return [];
      }
    }
  }
}

/** What comes of something the child tried, right or not: said as an answer, ahead of a quick word. In the race that is the way taken at the fork. */
const TRIED: Readonly<Record<FunfairGameId, ReadonlySet<string>>> = {
  marbling: new Set(["way"]),
  coasting: new Set(["short", "spare", "right"]),
  putting: new Set(["short", "past", "wide", "bump", "along", "side", "right"]),
  tossing: new Set(["over", "short", "count", "same", "right"]),
  wheeling: new Set(["other", "right"]),
  tiling: new Set(["stuck", "covered", "other", "right"]),
};
export const answersFairCall = (activity: FairEvent): boolean => TRIED[activity.game].has(activity.event.type);

/** What is asked is old news once it has been done; after another try it is still to be done, so it must still be heard. */
const SETTLED: ReadonlySet<string> = new Set(["way", "covered", "right"]);
export const settlesFairCall = (activity: FairEvent): boolean => SETTLED.has(activity.event.type);

/**
 * Whose turn it is for two things that are not told as others of their kind
 * are; null for all the rest. The fork is only a few seconds off when Paco
 * asks which way: that is no time to wait for a quick word to be over, so his
 * question takes over from it, as what is said of an answer does, and is not
 * cut off by the next. And Nina's first call to cover the stage only says
 * again what her game's own words have just said: where those were told in
 * full it is left out.
 */
export function fairTurn(activity: ActivityEvent, told: boolean): "answer" | "aside" | null {
  if (activity.game === "marbling" && activity.event.type === "fork") return "answer";
  return activity.game === "tiling" && activity.event.type === "ask" && activity.event.first && told ? "aside" : null;
}

/** How many clicks take the basket up the tower. */
const CLICKS = 8;
/** A swish for every half turn of the slide. */
const BENDS = Math.round(SLIDE.turns * 2);

/** What the two rides sound like as each part of the way begins. */
export function rideSounds({ part }: { id: FairRideId; part: FairRidePart | "over" }): Sound[] {
  switch (part) {
    // He walks in at the door first, and hops into the basket then.
    case "in":
      return [["jump", {}, Math.round((HELTER_TIMES.up - (HELTER_TIMES.clear - HELTER_TIMES.out)) * 1000)]];
    case "up": {
      const apart = ((HELTER_TIMES.out - HELTER_TIMES.up) * 1000) / CLICKS;
      return Array.from({ length: CLICKS }, (_, i): Sound => ["ratchet", { rate: 0.8 + 0.05 * i, volume: 0.8 }, Math.round(i * apart)]);
    }
    case "slide": {
      const bend = ((HELTER_TIMES.off - HELTER_TIMES.slide) * 1000) / (BENDS + 1);
      return [["slide"], ...Array.from({ length: BENDS }, (_, i): Sound => ["swish", { rate: 0.8, volume: 0.6 }, Math.round((i + 1) * bend)])];
    }
    case "round":
      return [["organ"]];
    case "out":
    case "off":
    case "on":
    case "down":
      return [["jump"]];
    case "over":
      return [];
  }
}

/**
 * The ball as it rolls this fast, forwards or backwards, or null while it lies
 * still: a soft, hollow rumble that turns quicker and grows with its speed. The
 * numbers are rounded, so the sound is changed only every so often.
 */
export function ballRoll(speed: number): EngineSound | null {
  const pace = Math.min(1, Math.abs(speed) / BALL.top);
  if (pace < 0.03) return null;
  return { id: "engine-ball", rate: Math.round((0.55 + 0.85 * pace) * 25) / 25, volume: Math.round((0.12 + 0.68 * pace) * 20) / 20 };
}
