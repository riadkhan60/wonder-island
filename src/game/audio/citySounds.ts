/**
 * What Cogwheel City sounds like: the hover racer on its cushion of air, the
 * letter tube, and the six games. Everything is small and round: brass clinks
 * and cards slap softly, robots beep low, a spark sings a little higher at
 * every place it comes through. The right answer chimes and a try that is
 * something else makes the same gentle sound as in every other game; and the
 * great clock strikes for each round that is done.
 */
import type { ActivityEvent, ActivityGame } from "@/game/logic/activities";
import { METAL, type LampId, type SparkThing } from "@/game/logic/brightSparks";
import type { GearPrize } from "@/game/logic/gearTrain";
import { HOVER, type HoverEvent } from "@/game/logic/hover";
import type { RobotMove } from "@/game/logic/robotOrders";
import type { CityGameId } from "@/game/world/types";
import type { EngineSound } from "./audio";
import type { Sound } from "./townSounds";

type CityActivity = Extract<ActivityEvent, { game: CityGameId }>;

/** For a press that can do nothing just now: the same soft sound as in the town, on the railway and in the harbour. */
const NUDGE: Sound = ["boop", { rate: 0.75, volume: 0.7 }];
const RIGHT: Sound = ["correct"];
const TRY: Sound = ["tryagain"];
/** The same sound, so many milliseconds later. */
const later = ([id, options]: Sound, after: number): Sound => [id, options, after];

/** In the Hover Cup these places are told of whoever has been passed. */
const FIRST_THREE = 3;

const vary = (amount: number) => 1 + (Math.random() - 0.5) * 2 * amount;
/** A note so many half steps up from the first. */
const up = (halfSteps: number) => 2 ** (halfSteps / 12);
/** The five notes that always sound well together, one after the other, and on into the next eight. */
const LADDER = [0, 2, 4, 7, 9];
const ladder = (step: number) => up(LADDER[step % 5] + 12 * Math.floor(step / 5));

/**
 * The hover racer: a hop of air, a soft landing on it, the push of a boost
 * strip. It bumps and splashes as Milo's kart does: `knock` says how a bump
 * at this speed sounds.
 */
export function hoverSounds(event: HoverEvent, knock: (speed: number) => Sound): Sound[] {
  switch (event.type) {
    case "bump":
      return [knock(event.speed)];
    case "splash":
      return [["splash"]];
    case "crouch":
      return [["pick", { rate: vary(0.05) }]];
    case "hop":
      return [["hop", { rate: vary(0.05) }]];
    case "land":
      return [["cushion", { rate: vary(0.06) }]];
    case "boost":
      return [["boost"]];
  }
}

/** The racer's hum: a soft whirr of air, higher and a little louder the faster it goes, forwards or backwards. It is rounded, so it changes only now and then. */
export function hoverHum(speed: number): EngineSound {
  const pace = Math.min(1, Math.abs(speed) / HOVER.top);
  return { id: "engine-hover", rate: Math.round((0.8 + 0.6 * pace) * 50) / 50, volume: Math.round((0.4 + 0.5 * pace) * 20) / 20 };
}

/** Milo is drawn into the letter tube, and pops out again at the other end. */
export const TUBE_SOUNDS = { in: "tubeIn", out: "tubeOut" } as const;

/** Tock's voice, and Tick's a little higher. */
const VOICES = [1, up(5)];
/** What a robot says as it does a card: one beep to go on, another to turn. */
const BEEPS: Readonly<Record<Exclude<RobotMove, "wait" | "bump">, number>> = { go: 1, turn: up(3) };

/** The robots do a card one just after the other, so that both are heard. */
const stepSounds = (moves: readonly RobotMove[]): Sound[] =>
  moves.flatMap((move, who): Sound[] => {
    if (move === "wait") return [];
    if (move === "bump") return [["bonk", { rate: 1.2, volume: 0.5 }, who * 120]];
    return [["bip", { rate: BEEPS[move] * VOICES[who % 2] }, who * 120]];
  });

/** The bigger the gear, the lower it clinks. */
const clink = (teeth: number) => (12 / Math.max(4, teeth)) ** 0.4;
/** What the train of gears was to turn. */
const PRIZES: Readonly<Record<GearPrize, Sound>> = { windmill: ["swish", { rate: 0.8 }], cuckoo: ["cuckoo"], roundabout: ["jingle"] };

/** What a thing out of Greta's box sounds like in the gap: metal clinks, the rubber duck squeaks, and the rest is laid down like a card. */
function thingSound(thing: SparkThing, rate: number, volume: number): Sound {
  if (METAL.has(thing)) return ["coin", { rate: 0.9 * rate, volume }];
  return thing === "duck" ? ["squeak", { rate: 1.2 * rate, volume }] : ["card", { rate: 0.8 * rate, volume }];
}
/** The lamp of the first rounds, and the star and the moon each on a note of its own. */
const LAMPS: Readonly<Record<LampId, number>> = { lamp: 1, star: up(5), moon: up(-3) };

/** `knock` is how a bump at some speed sounds, and `game` the game as it stands once the thing has happened. */
export function citySounds(activity: CityActivity, game: ActivityGame | undefined, knock: (speed: number) => Sound): Sound[] {
  switch (activity.game) {
    case "hovering": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
        case "steady":
          return [["boop"]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "lap":
          // The first lap begins with the start itself; the big bell rings for the last one.
          return event.lap === 1 ? [] : [[event.last ? "ding" : "lap"]];
        case "over":
          return [["correct", { volume: 0.7 }]];
        case "skipped":
          return [["tryagain", { volume: 0.7 }]];
        case "place":
          // As in the Canyon Cup: heard when it is told of, and never when a place goes again.
          return event.place < event.was && (event.passed !== null || event.place <= FIRST_THREE) ? [["nyoom", { rate: vary(0.06) }]] : [];
        case "nudge":
          return [knock(event.speed)];
        case "hover":
          return hoverSounds(event.event, knock);
        case "finish":
          return [["cityclock"]];
        // The bends and the canal are called out, the splash has been heard, and standing still is nothing to be told of with a sound.
        case "bend":
        case "canal":
        case "wet":
        case "hint":
        case "flag":
        case "home":
        case "done":
          return [];
      }
      break;
    }
    case "coding": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "pick":
          return [["pick", { rate: vary(0.05) }]];
        case "lay":
          return [["card", { rate: vary(0.04) }]];
        case "take":
          return [["card", { rate: 0.82, volume: 0.8 }]];
        case "nudge":
        case "end":
          return [NUDGE];
        case "send":
          return [["lever"]];
        case "step":
          return stepSounds(event.moves);
        case "right":
          return [["beepboop"], RIGHT];
        case "other":
          return [TRY];
        case "finish":
          return [["cityclock"]];
        case "remind":
        case "done":
          return [];
      }
      break;
    }
    case "gearing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "pick":
        case "say":
          return [["pick", { rate: vary(0.05) }]];
        case "put":
          // One that is too big for its peg is set down again.
          return [["gear", { rate: clink(event.teeth) }], ...(event.sits === "big" ? [later(NUDGE, 160)] : [])];
        case "take":
          return [["gear", { rate: 0.8, volume: 0.7 }]];
        case "nudge":
        case "end":
          return [NUDGE];
        case "turn":
          return [["crank"]];
        case "round":
          return [["tock", { volume: 0.7 }]];
        case "ring":
          return [["cogbell"]];
        case "right": {
          const prize = game?.id === "gearing" ? game.state.board.prize : null;
          return prize ? [PRIZES[prize], RIGHT] : [RIGHT];
        }
        case "other":
          return [TRY];
        case "finish":
          return [["cityclock"]];
        case "remind":
        case "done":
          return [];
      }
      break;
    }
    case "wiring": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "pick":
          return [["pick", { rate: vary(0.05) }]];
        case "put":
          return [["clip"]];
        case "take":
          return [["clip", { rate: 0.8, volume: 0.8 }]];
        case "lay":
          return [thingSound(event.thing, 1, 1)];
        case "lift":
          return [thingSound(event.thing, 0.85, 0.7)];
        case "flick":
          return [["flick", { rate: event.on ? 1.1 : 0.9 }]];
        case "nudge":
        case "end":
          return [NUDGE];
        case "throw":
          return [["lever"]];
        case "pass":
          return [["spark", { rate: ladder(event.place) }]];
        case "stop":
          return [["fizzle"]];
        case "lamp":
          return [["glow", { rate: LAMPS[event.lamp], volume: 0.8 }]];
        case "right":
          return [RIGHT];
        case "other":
          return [TRY];
        case "finish":
          return [["cityclock"]];
        case "remind":
        case "done":
          return [];
      }
      break;
    }
    case "beaming": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "pick":
          return [["pick", { rate: vary(0.05) }]];
        case "catch":
          // Higher from mirror to mirror, and highest on a flower.
          return [["glint", { rate: event.thing.kind === "flower" ? 2 : ladder(event.thing.at) }]];
        case "dark":
        case "end":
          return [NUDGE];
        case "wake":
          // The sisters open at one moment: two harps a third apart, and not one of them twice as loud.
          return [["bloom", { rate: event.left % 2 ? 1 : up(4), volume: 0.85 }]];
        case "right":
          return [RIGHT];
        case "finish":
          return [["cityclock"]];
        // Her light has just rung on the flower.
        case "half":
        case "remind":
        case "done":
          return [];
      }
      break;
    }
    case "sifting": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "pick":
          return [["pick", { rate: vary(0.05) }]];
        case "send":
          // In the third round it is the lever that sends things off.
          return game?.id === "sifting" && game.state.round === 3 ? [["lever"], later(["belt"], 160)] : [["belt"]];
        case "in":
          return [["plop", { rate: event.yes ? up(3) : 1 }]];
        case "choose":
          return [["card"]];
        case "nudge":
        case "end":
          return [NUDGE];
        case "right":
          return [RIGHT];
        case "other":
          return [TRY];
        case "finish":
          return [["cityclock"]];
        case "remind":
        case "done":
          return [];
      }
      break;
    }
  }
  return [];
}

/** What comes of something the child tried, right or not, is said as an answer. In the race there is nothing to answer. */
export const answersCityCall = (activity: CityActivity): boolean => activity.game !== "hovering" && (activity.event.type === "right" || activity.event.type === "other");

/** What was asked is old news once it is done; after another try it is still to be done, so it must still be heard. */
export const settlesCityCall = (activity: CityActivity): boolean => activity.game !== "hovering" && activity.event.type === "right";
