/**
 * What Storybook Castle sounds like: Domino's hooves in each of her gaits, and
 * the six games. Letters ring as Milo lands on them, banners flap open, pages
 * turn and books slide home; the right answer chimes, another one makes the
 * same gentle sound as in every other game, and two small horns on the gate
 * tower play for each game finished.
 */
import { activityPony, type ActivityEvent } from "@/game/logic/activities";
import { LETTERS } from "@/game/logic/moatLetters";
import { THANKS, type Gait, type Pony, type PonyEvent } from "@/game/logic/pony";
import { atTheWheel, type useGameStore } from "@/game/state/gameStore";
import { GREAT_BRIDGE, NORTH_BRIDGE } from "@/game/world/castle/layout";
import { bridgeLocal } from "@/game/world/props";
import type { BridgeSpec } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import type { SfxId } from "./audio";
import type { Sound } from "./townSounds";

type CastleEvent = Extract<ActivityEvent, { game: "galloping" | "reading" | "spelling" | "rhyming" | "telling" | "shelving" }>;

const vary = (amount: number) => 1 + (Math.random() - 0.5) * 2 * amount;

// ---------------------------------------------------------------------------
// Domino's hooves
// ---------------------------------------------------------------------------

/**
 * What is heard of her in each gait: at which moments of a stride, as shares
 * of it from the moment her hind foot comes down (the same moments at which
 * her feet are drawn coming down), which sound, and how loud. At a walk each
 * foot is heard by itself and at a trot they come down two and two; a canter
 * and a gallop are too quick for that, so there one sound is a whole stride.
 */
export const HOOFBEATS: Readonly<Record<Gait, { at: readonly number[]; sound: SfxId; volume: number; tones: readonly number[] }>> = {
  stand: { at: [0, 0.25, 0.5, 0.75], sound: "hoof", volume: 0.4, tones: [1, 1.12, 0.97, 1.09] },
  walk: { at: [0, 0.25, 0.5, 0.75], sound: "hoof", volume: 0.6, tones: [1, 1.12, 0.97, 1.09] },
  trot: { at: [0, 0.5], sound: "hoof", volume: 0.85, tones: [1, 1.08] },
  canter: { at: [0], sound: "hoofcanter", volume: 0.9, tones: [1] },
  gallop: { at: [0], sound: "hoofgallop", volume: 1, tones: [1] },
};

/** What her hooves come down on. */
export type Footing = "turf" | "stone" | "wood" | "water";
/** Higher on the great bridge's stone, and hollow and lower on the planks of the small one. */
const RINGS: Readonly<Record<Footing, number>> = { turf: 1, stone: 1.2, wood: 0.82, water: 0.9 };

const over = (bridge: BridgeSpec, x: number, z: number): boolean => {
  const { s, w } = bridgeLocal(bridge, x, z);
  return Math.abs(s) <= bridge.length / 2 && Math.abs(w) <= bridge.width / 2;
};

/** The ground under a pony who stands at a height above the sea. */
export function underHoof({ x, y, z }: { x: number; y: number; z: number }): Footing {
  if (over(GREAT_BRIDGE, x, z)) return "stone";
  if (over(NORTH_BRIDGE, x, z)) return "wood";
  return y < getWorld("castle").config.seaLevel - 0.08 ? "water" : "turf";
}

/** The longest a hoof is waited for, in seconds: after a longer pause than this between two pictures there is no telling when it falls. */
const AHEAD = 0.05;

/**
 * Listens to her stride and says when each hoof is heard. A picture is drawn
 * thirty or sixty times a second, and hooves heard only as pictures are drawn
 * would limp: so each is told of a picture early, with how long it is until
 * the foot comes down.
 */
export class Hooves {
  /** How far through her strides she was at the last look, when that was, and up to where every hoof has been told of. */
  private last: { stride: number; now: number } | null = null;
  private told = 0;

  /** Domino as she is at `now`, in seconds; or null while Milo is not on her back. */
  step(pony: Pony | null, now: number): Sound[] {
    if (!pony) {
      this.last = null;
      return [];
    }
    const { kart, mind } = pony;
    const { last } = this;
    const { stride } = mind;
    const gone = last ? stride - last.stride : -1;
    this.last = { stride, now };
    // Another ride, or the first look at this one.
    if (!last || gone < 0 || gone > 1) {
      this.told = stride;
      return [];
    }
    if (gone === 0) return [];
    const from = Math.max(this.told, last.stride);
    const until = stride + gone;
    this.told = Math.max(this.told, until);
    if (kart.airborne || mind.leap) return [];
    const { at, sound, volume, tones } = HOOFBEATS[mind.gait];
    const time = Math.min(AHEAD, now - last.now);
    const footing = underHoof(kart);
    const heard: Sound[] = [];
    for (let whole = Math.floor(from); whole <= until; whole++) {
      at.forEach((share, i) => {
        const beat = whole + share;
        if (beat <= from || beat > until) return;
        const wait = Math.max(0, Math.round(((beat - stride) / gone) * time * 1000));
        heard.push([sound, { rate: tones[i] * RINGS[footing] * vary(0.03), volume }, wait]);
        if (footing === "water") heard.push(["splash", { rate: 1.1 * vary(0.1), volume: 0.45 * volume, each: true }, wait]);
      });
    }
    return heard;
  }
}

/** Domino while Milo is on her back, in a game as between them; or null. While the game is paused she stands still, and so do her hooves. */
export function riddenNow(state: Pick<ReturnType<typeof useGameStore.getState>, "activity" | "drive">): Pony | null {
  if (!atTheWheel(state)) return null;
  if (state.activity) return activityPony(state.activity.game);
  const mind = state.drive?.pony;
  return state.drive && mind ? { kart: state.drive.kart, mind } : null;
}

// ---------------------------------------------------------------------------
// Domino herself
// ---------------------------------------------------------------------------

/** She greets him as he gets up. */
export const GETS_UP: Sound[] = [["whicker"]];
/** He pats her neck as he is down, and she has her apple, bite by bite. */
export const GETS_DOWN: Sound[] = [["patpat", undefined, 250], ...THANKS.bites.map((bite, i): Sound => ["apple", { rate: 1 + i * 0.06, volume: 1 - i * 0.12 }, bite * 1000])];

/** What Domino sounds like as she leaps, lands and stops, in the games as between them. Her gaits are heard in her hooves. */
export function ponySounds(event: PonyEvent): Sound[] {
  switch (event.type) {
    case "leap":
      // A jump asked in good time has a glint to it.
      return event.clean ? [["jump", { rate: 0.8 }], ["chime", { rate: 1.5, volume: 0.5 }, 120]] : [["jump", { rate: 0.8 }]];
    case "hop":
      return [["jump", { rate: 0.95, volume: 0.8 }]];
    case "land":
      return [["hoofland", { rate: vary(0.05), volume: event.id === null ? 0.7 : 1 }]];
    case "late":
      return [["whicker", { rate: 1.1, volume: 0.6 }]];
    case "bump":
      return [["patpat", { rate: 0.8, volume: Math.min(1, 0.4 + event.speed / 12) }]];
    case "shy":
      // It is Domino who says no to deep water, softly, and tosses her head.
      return [["whicker", { rate: 0.95, volume: 0.6 }]];
    case "gait":
    case "over":
      return [];
  }
}

// ---------------------------------------------------------------------------
// The six games
// ---------------------------------------------------------------------------

const ASK: Sound = ["callout"];
const OTHER: Sound = ["tryagain"];
/** For a press that can do nothing just now: the same soft sound as in the other worlds. */
const NUDGE: Sound[] = [["boop", { rate: 0.75, volume: 0.7 }]];
/** When Milo comes down on the next stone, in milliseconds. */
const LANDS = LETTERS.hop * 1000;

/** `rising` is how much higher the note is for each step up. */
export function castleSounds(activity: CastleEvent, rising: (step: number) => number): Sound[] {
  const { type } = activity.event;
  // What every one of them has in common.
  if (type === "finish") return [["herald"]];
  if (type === "glow" || type === "remind" || type === "done") return [];
  if (type === "pony") return ponySounds(activity.event.event);
  // The child goes on before the cheer is over: a tap, as for any button.
  if (type === "onward") return [["tap"]];
  switch (activity.game) {
    case "galloping": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
          return [["whicker"]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "call":
          return [["callout"]];
        case "lap":
          return [[event.left === 1 ? "ding" : "lap"]];
        case "passed":
          return [["swish", { rate: 1.1, volume: 0.5 }]];
        case "wide":
          return [["rustle"]];
        case "astray":
          return [["tryagain", { volume: 0.7 }]];
        default:
          return [];
      }
    }
    case "reading": {
      const event = activity.event;
      switch (event.type) {
        case "order":
          return [["page"], ["callout", undefined, 260]];
        case "step":
          return [["ding"]];
        case "right":
          return [["correct"]];
        case "other":
        case "early":
          return [OTHER];
        case "astray":
          return [["tryagain", { volume: 0.7 }]];
        default:
          return [];
      }
    }
    case "spelling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [ASK];
        case "hop":
          return [["jump", { rate: 1.1, volume: 0.6 }], ["stone", { rate: rising(event.row) }, LANDS]];
        case "plop":
          return [["jump", { rate: 1.1, volume: 0.6 }], ["bloop", undefined, LANDS], ["tryagain", undefined, LANDS + 180]];
        case "far":
          return NUDGE;
        // The last hop has yet to land.
        case "spelled":
          return [["correct", undefined, LANDS + 260]];
        default:
          return [];
      }
    }
    case "rhyming": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [ASK];
        case "up":
          return [["unroll"], ["correct", undefined, 220]];
        case "down":
          return [["unroll", { rate: 0.85 }], ["correct", undefined, 220]];
        case "apart":
          return [OTHER];
        case "verse":
          return [["harp", undefined, 900]];
        default:
          return [];
      }
    }
    case "telling": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [ASK];
        case "hang":
          return [["unroll", { rate: 1.15 }], ["ding", { rate: rising(event.picture) }, 180]];
        case "later":
          return [OTHER];
        case "whole":
          return [["correct", undefined, 420], ["harp", { volume: 0.8 }, 1100]];
        case "tell":
          return [["page", { volume: 0.8 }]];
        default:
          return [];
      }
    }
    case "shelving": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [ASK];
        case "shelve":
          return [["shelve"], ["ding", { rate: rising(event.place), volume: 0.8 }, 180]];
        case "later":
        case "gap":
          return [OTHER];
        case "shelved":
          return [["correct", undefined, 420], ["harp", { volume: 0.8 }, 1100]];
        default:
          return [];
      }
    }
  }
}

/** What is said of a child's answer to a friend's question, so that it follows the question. */
const ANSWERS: ReadonlySet<string> = new Set(["right", "step", "other", "early", "plop", "far", "spelled", "up", "down", "apart", "hang", "later", "whole", "shelve", "gap", "shelved"]);
/** The answers after which the question is old news. (A verse is said in place of one that waits.) */
const SETTLED: ReadonlySet<string> = new Set(["right", "spelled", "whole", "shelved"]);

/** Whether an event in one of the castle's games answers what the friend asked. In the Gallop nothing is asked. */
export const answersCastleCall = ({ game, event }: CastleEvent): boolean => game !== "galloping" && ANSWERS.has(event.type);

/** Whether the answer settles the question, so that it is not said any more if it is still waiting to be. */
export const settlesCastleCall = ({ game, event }: CastleEvent): boolean => game !== "galloping" && SETTLED.has(event.type);
