/**
 * Listens to game events and decides what to play and say. This is the only
 * place where game logic and audio meet.
 */
import { activityWords, againWords, type WordsTone } from "@/game/logic/actionWords";
import type { ActivityEvent, ActivityGame } from "@/game/logic/activities";
import { byTheWay } from "@/game/logic/castleWords";
import { whereIs, type Destination } from "@/game/chapter/chapter";
import { howManyFollow, type FieldState } from "@/game/chapter/field";
import { howManyHere } from "@/game/chapter/party";
import type { SeaState } from "@/game/chapter/rescue";
import { fieldWelcome, fieldWords, nameWords, partyWelcome, partyWords, seaWelcome, seaWords } from "@/game/chapter/words";
import { isTouchMode } from "@/game/input/touchMode";
import { rollSpeed } from "@/game/logic/ball";
import { chimeRate, starRate } from "@/game/logic/chimes";
import { partyHop } from "@/game/logic/matParty";
import { endLine } from "@/game/logic/roundEnds";
import { KART, type KartEvent } from "@/game/logic/kart";
import type { ShimmerEvent } from "@/game/logic/dragonflyFlight";
import type { Bell } from "@/game/logic/lambRoundUp";
import { RUNS } from "@/game/logic/sledRace";
import { CUP } from "@/game/logic/lapRace";
import { MINIGAMES } from "@/game/logic/minigames";
import {
  jobAsk,
  jobLine,
  joinedLine,
  littleOneLine,
  musicAsk,
  starCount,
  starLine,
  stickersLine,
  TUNE_OOPS,
  tuneTurnLine,
  treasureLine,
  tuneCopiedLine,
  tuneStartLine,
  welcomeLine,
} from "@/game/logic/narration";
import { vehicleIn } from "@/game/logic/vehicles";
import { gameEvents } from "@/game/state/events";
import { atTheWheel, kartNow, useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { LEAF_DRUM } from "@/game/world/garden/layout";
import { type NpcId, isAirfieldGame, isFunfairGame, type GardenGameId, type Surface } from "@/game/world/types";
import { getWorld, worldOfNpc } from "@/game/world/worlds";
import { BUFFERS_LINE } from "@/game/logic/railwayWords";
import { engineSounds, railwaySounds, steamSound } from "./railwaySounds";
import { audio, type EngineSound, type MusicId, type PlayOptions, type SfxId } from "./audio";
import { answersTownCall, diggerHum, DIGGER_STARTS, scoopSounds, settlesTownCall, townSounds, type Sound } from "./townSounds";
import { answersHarbourCall, harbourSounds, settlesHarbourCall } from "./harbourSounds";
import { answersCityCall, citySounds, hoverHum, hoverSounds, settlesCityCall, TUBE_SOUNDS } from "./citySounds";
import { answersCastleCall, castleSounds, GETS_DOWN, GETS_UP, Hooves, ponySounds, riddenNow, settlesCastleCall } from "./castleSounds";
import { answersFairCall, ballRoll, fairSounds, fairTurn, rideSounds, settlesFairCall } from "./funfairSounds";
import { airfieldSounds, airfieldTurn, answersAirfieldCall, CALLED_DOWN, chuteSounds, heardFrom, JUMPS_OUT, planeHum, planeSounds, settlesAirfieldCall } from "./airfieldSounds";
import { EVERYBODY_HOPS, isDone, partySounds, partyTurn, seaSounds, seaTurn, Sleepers, type ChapterTurn } from "./chapterSounds";
import { feetSound, fieldSounds, fieldTurn, Naps } from "./fieldSounds";
import { JOB_SOUNDS, nearbySounds } from "./nearby";
import { TOY_SOUNDS } from "./toySounds";
import { voice } from "./voice";
import { GREETINGS, LAMB, PEEPS, storyVoice, voiceOf } from "./voices";

const TUNES: Record<Destination, MusicId> = {
  forest: "music",
  snow: "music-snow",
  beach: "music-beach",
  meadow: "music-meadow",
  valley: "music-valley",
  savanna: "music-savanna",
  jungle: "music-jungle",
  moon: "music-moon",
  reef: "music-reef",
  peaks: "music-peaks",
  canyon: "music-canyon",
  town: "music-town",
  railway: "music-railway",
  harbour: "music-harbour",
  garden: "music-garden",
  city: "music-city",
  castle: "music-castle",
  funfair: "music-funfair",
  airfield: "music-airfield",
  sea: "music-sea",
  party: "music-party",
  field: "music-field",
};

/**
 * Ice has no sound of its own: a lighter, higher pat does the job. Nor has
 * moon dust: a step in it is the soft sound of sand, lower.
 */
const FOOTSTEPS: Record<Surface, { sound: SfxId; rate: number }> = {
  grass: { sound: "step", rate: 1 },
  snow: { sound: "crunch", rate: 1 },
  ice: { sound: "step", rate: 1.45 },
  sand: { sound: "sand", rate: 1 },
  leaves: { sound: "rustle", rate: 1 },
  dust: { sound: "sand", rate: 0.78 },
  water: { sound: "splash", rate: 1 },
  mud: { sound: "splash", rate: 0.7 },
};

const vary = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;

/** The two pens' bells: the yellow one a little higher, so each pen can be told by ear. */
const BELLS: Record<Bell, number> = { blue: 1, yellow: 1.19 };

/** A kart's knock against something: louder the harder it hits, but always a soft bonk, never a crash. */
function knock(speed: number): Sound {
  return ["bonk", { volume: Math.min(1, 0.35 + speed / 12), rate: vary(0.08) }];
}

/** What Milo's kart sounds like as it bumps into something, is turned back by deep water, or hops off a ramp and comes down again. */
function kartSounds(event: KartEvent): Sound[] {
  switch (event.type) {
    case "bump":
      return [knock(event.speed)];
    case "splash":
      return [["splash"]];
    case "takeoff":
      return [["zoom"]];
    case "land":
      return [["thump"]];
  }
}

/** What Shimmer sounds like in the air, in Pond Laps as between the games: getting on and off has a sound of its own. */
function shimmerSounds(event: ShimmerEvent): Sound[] {
  switch (event.type) {
    case "brush":
      return [["rustle", { rate: vary(0.08) }]];
    case "edge":
      return [["swish", { rate: 0.8 }]];
    case "in":
    case "out":
    case "landing":
    case "come":
      return [];
  }
}

/** A note a little higher for every step up from the first, along the five notes that always sound well together. */
function rising(step: number): number {
  const scale = [0, 2, 4, 7, 9];
  const up = Math.max(0, Math.min(14, Math.round(step)));
  return 2 ** ((scale[up % 5] + 12 * Math.floor(up / 5)) / 12);
}

/**
 * The garden's six games: a seed patted in for each row that is counted, a
 * drip for each drop, a dab of paint, a cut through soft cake and a leaf drum,
 * which is never heard in a rest.
 */
function gardenSounds(activity: Extract<ActivityEvent, { game: GardenGameId }>): Sound[] {
  switch (activity.game) {
    case "skimming": {
      const event = activity.event;
      if (event.type === "fly") return shimmerSounds(event.event);
      if (event.type === "ready") return [["boop"]];
      if (event.type === "go") return [["boop", { rate: 2 }]];
      if (event.type === "ring") return [["swish", { rate: vary(0.06) }], ["correct"]];
      if (event.type === "miss") return [["swish", { rate: 0.85 }]];
      return event.type === "lap" || event.type === "finish" ? [["ding"]] : [];
    }
    case "planting": {
      const event = activity.event;
      if (event.type === "set") return [["pick", { rate: vary(0.05) }]];
      if (event.type === "nudge") return [["tap", { rate: 0.8 }]];
      if (event.type === "plant") return [["pat"]];
      if (event.type === "row") return [["seed", { rate: rising(event.row - 1) }]];
      if (event.type === "right") return [["correct"]];
      return event.type === "other" || event.type === "slip" ? [["tryagain"]] : [];
    }
    case "doubling": {
      const event = activity.event;
      if (event.type === "drop") return [["drip", { rate: 0.8 * rising((event.way === "left" ? event.left : event.right) - 1) }]];
      if (event.type === "nudge") return [["tap", { rate: 0.8 }]];
      if (event.type === "right") return [["glow"], ["correct"]];
      return event.type === "other" || event.type === "slip" ? [["tryagain"]] : [];
    }
    case "mirroring": {
      const event = activity.event;
      if (event.type === "move") return [["tap"]];
      if (event.type === "paint") return [["dab", { rate: event.same ? 1.12 : 0.92 }]];
      return event.type === "match" ? [["flutter"], ["correct"]] : [];
    }
    case "slicing": {
      const event = activity.event;
      if (event.type === "set") return [["pick", { rate: vary(0.05) }]];
      if (event.type === "nudge") return [["tap", { rate: 0.8 }]];
      if (event.type === "cut") return [["slice"]];
      if (event.type === "right") return [["correct"]];
      return event.type === "other" ? [["tryagain"]] : [];
    }
    case "drumming": {
      const event = activity.event;
      if (event.type === "hear") return !event.beat ? [] : event.band ? [["drum"], ["zither", { rate: rising(event.place % 5), volume: 0.7 }]] : [["drum"]];
      if (event.type === "tap") return [["drum", { rate: 1.12 }]];
      if (event.type === "move") return [["tap"]];
      if (event.type === "set") return event.beat ? [["drum", { rate: 1.12, volume: 0.7 }]] : [["pick", { rate: 0.8 }]];
      if (event.type === "nudge") return [["tap", { rate: 0.8 }]];
      if (event.type === "right") return [["correct"]];
      return event.type === "other" ? [["tryagain"]] : [];
    }
  }
}

/**
 * The horns of those who are home already, as Milo comes over the line of the
 * Canyon Cup: softly, one after another and never more than a few of them,
 * however many stand there, each kart's a little higher or lower than the last.
 */
const WELCOME = { most: 6, first: 450, every: 230, volume: 0.4, rates: [1.18, 0.88, 1.32, 1, 0.8, 1.45] } as const;
const welcome = (home: number): Sound[] => Array.from({ length: Math.min(home, WELCOME.most) }, (_, i) => ["beep", { rate: WELCOME.rates[i], volume: WELCOME.volume }, WELCOME.first + WELCOME.every * i]);

/**
 * What each thing that happens in an action game sounds like. A friend's call
 * is rung in, so a child looks up to hear it; doing it right chimes as in every
 * other game, and going the other way makes the same gentle sound as ever. In
 * the canyon a horn toots for every game finished, and the kart sounds the
 * same in a game as it does between the games. The town's games have a file
 * of their own; `game` is the game as it stands once the thing has happened.
 */
function activitySounds(activity: ActivityEvent, game?: ActivityGame): Sound[] {
  switch (activity.game) {
    case "digging":
    case "stacking":
    case "bridging":
    case "weighing":
    case "rolling":
    case "piping":
      return townSounds(activity, game, kartSounds);
    case "racing": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
        case "steady":
          return [["boop"]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "call":
          return [["callout"]];
        case "whoosh":
          return [["swish", { rate: vary(0.06) }], ["correct"]];
        case "missed":
          return [["swish", { rate: vary(0.06) }], ["tryagain", { volume: 0.7 }]];
        case "overtake":
          return [["chirp", { rate: vary(0.08) }]];
        case "finish":
          return [["ding"]];
        case "again":
          // Over the line, and a soft whoosh as they are off to the top again.
          return [["ding"], ["swish", { volume: 0.7 }, (RUNS.glide - 0.2) * 1000]];
        case "remind":
        case "wait":
        case "done":
          return [];
      }
      break;
    }
    case "flying": {
      const event = activity.event;
      switch (event.type) {
        case "takeoff":
        case "lap":
        case "home":
          return [["flap"]];
        case "call":
          return [["callout"]];
        case "through":
          return [["swish", { rate: 0.85 }], ["correct"]];
        case "missed":
          return [["swish", { rate: 0.85 }], ["tryagain", { volume: 0.7 }]];
        // A star sounds as every star does, when it is counted.
        case "star":
        case "remind":
        case "hover":
        case "landed":
          return [];
      }
      break;
    }
    case "climbing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "reach":
          return [["clack", { rate: vary(0.05) }], ["correct"]];
        case "nope":
          return [["wobble"], ["tryagain"]];
        case "top":
          return [["ding"]];
        case "down":
          return [["slide"]];
        case "done":
          return [];
      }
      break;
    }
    case "herding": {
      const event = activity.event;
      switch (event.type) {
        case "go":
          return [["baa", { rate: LAMB }]];
        case "trot":
          return [["baa", { rate: LAMB * vary(0.08), volume: 0.6 }]];
        case "in":
          return [["jingle", { rate: BELLS[event.bell] }]];
        case "wrong":
          return [["tryagain"]];
        case "all":
        case "done":
          return [];
      }
      break;
    }
    case "laps": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
        case "steady":
          return [["boop"]];
        case "go":
          return [["boop", { rate: 2 }]];
        // The big bell rings for the last lap, as it does in a real race.
        case "lap":
          return [[event.last ? "ding" : "lap"]];
        case "missed":
        case "wrongWay":
          return [["tryagain", { volume: 0.7 }]];
        // Somebody standing still has done nothing to be told of with a sound, nor has a child who waits for the others.
        case "help":
        case "gather":
          return [];
        // A place gained zooms past when it is told of, a friend named or a place in the first three; the rest of the field is
        // got past as quietly as a place is given up, so a burst of overtakes is not a stream of whooshes.
        case "place":
          return event.place < event.was && (event.passed !== null || event.place <= CUP.podium) ? [["nyoom", { rate: vary(0.06) }]] : [];
        case "nudge":
          return [knock(event.speed)];
        case "kart":
          return kartSounds(event.event);
        // His own horn; and those who are home already honk back to him, whatever his place.
        case "finish":
          return [["beep"], ...welcome(event.placing - 1)];
        case "mark":
        case "home":
        case "done":
          return [];
      }
      break;
    }
    case "gates": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "right":
          return [["nyoom", { rate: vary(0.06) }], ["correct"]];
        case "slip":
          return [["nyoom", { rate: vary(0.06) }], ["tryagain", { volume: 0.7 }]];
        case "missed":
          return [["tryagain", { volume: 0.7 }]];
        case "kart":
          return kartSounds(event.event);
        case "finish":
          return [["beep"]];
        // The right gate lights up only ever with a slip, whose own sound tells of it.
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "jumps": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        case "go":
          return [["boop", { rate: 2 }]];
        case "takeoff":
          return [["zoom"]];
        case "land":
          return [["thump"]];
        case "right":
          return [["correct"]];
        case "miss":
          return [["tryagain"]];
        case "finish":
          return [["beep"]];
        case "line":
        case "show":
        case "glow":
        case "back":
        case "done":
          return [];
      }
      break;
    }
    case "parcels": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        // The doorbell of the house the parcel is for.
        case "delivered":
          return [["dingdong"], ["correct"]];
        case "other":
          return [["tryagain"]];
        case "kart":
          return kartSounds(event.event);
        case "finish":
          return [["beep"]];
        case "glow":
        case "lead":
        case "done":
          return [];
      }
      break;
    }
    case "parking": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return [["callout"]];
        // The handbrake goes on in any bay.
        case "parked":
          return [["park"], ["correct"]];
        case "slip":
          return [["park"], ["tryagain", { volume: 0.7 }]];
        case "kart":
          return kartSounds(event.event);
        case "finish":
          return [["beep"]];
        case "glow":
        case "done":
          return [];
      }
      break;
    }
    case "skittles": {
      const event = activity.event;
      switch (event.type) {
        // Every skittle clonks a little differently as it falls.
        case "fall":
          return [["skittle", { rate: vary(0.1) }]];
        case "miss":
          return [["tryagain"]];
        case "ask":
          return [["callout"]];
        case "right":
          return [["correct"]];
        case "slip":
          return [["tryagain"]];
        case "kart":
          return kartSounds(event.event);
        case "finish":
          return [["beep"]];
        case "set":
        case "back":
        case "count":
        case "glow":
        case "spare":
        case "done":
          return [];
      }
      break;
    }
    case "steaming":
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
      return railwaySounds(activity);
    case "sailing":
    case "charting":
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return harbourSounds(activity, { kart: kartSounds, nudge: knock });
    case "skimming":
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return gardenSounds(activity);
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return citySounds(activity, game, knock);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return castleSounds(activity, rising);
    case "marbling":
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return fairSounds(activity, { kart: kartSounds, nudge: knock });
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing":
      return airfieldSounds(activity, knock);
  }
  return [];
}

/** Whether what Milo drives in the world he is in is a steam engine. */
const steams = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "engine";

/** Whether it is Domino he rides there: a friend, who neither starts up nor hums. */
const rides = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "pony";

/** Whether it is the fair's big ball, which has no engine at all. */
const rolls = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "ball";

/** Whether it is Buttercup, the airfield's little plane. */
const flies = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "plane";

/** The parts of the game's state that say whether, and how fast, Milo is driving, or flying over the sea of the last chapter. */
type AtTheWheel = Pick<ReturnType<typeof useGameStore.getState>, "phase" | "activity" | "drive" | "chapter" | "flight">;

/** The wide sea with Milo out over it: not under the balloon's veil, nor while the game is paused. */
const overTheSea = ({ phase, flight, chapter }: Pick<AtTheWheel, "phase" | "flight" | "chapter">): SeaState | null => (phase === "playing" && flight === null && chapter?.stage === "sea" ? chapter.sea : null);

/** Friendship Field with Milo in it, likewise. */
const inTheField = ({ phase, flight, chapter }: Pick<AtTheWheel, "phase" | "flight" | "chapter">): FieldState | null => (phase === "playing" && flight === null && chapter?.stage === "field" ? chapter.field : null);

/** Whether the machine Milo drives in the world he is in is the town's digger. */
const digs = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "digger";

/** Whether it is the city's hover racer. */
const hovers = (): boolean => vehicleIn(useProgressStore.getState().world)?.kind === "hover";

/** The mountain's cabin clunks; the city's letter tube draws Milo in and pops him out. */
const rideSound = (end: keyof typeof TUBE_SOUNDS): SfxId => (useProgressStore.getState().world === "city" ? TUBE_SOUNDS[end] : "clunk");

/**
 * The hum of the kart's engine while Milo is at the wheel and the game is
 * going on, or null for none: a low, soft idle at rest, rising in pitch and
 * loudness with the kart's speed, forwards or backwards. It is rounded, so it
 * changes only every so often as the kart speeds up or slows down. The
 * town's digger hums lower and softer. In Friendship Field, where nobody
 * drives, it is everybody's feet that are heard as they run after him.
 */
function engineSound(state: AtTheWheel): EngineSound | null {
  const sea = overTheSea(state);
  if (sea) return planeHum(sea.plane);
  if (inTheField(state)) return runtime.field && feetSound(runtime.field.crowd.feet);
  if (state.phase !== "playing" || !atTheWheel(state) || rides()) return null;
  const kart = kartNow(state);
  if (!kart) return null;
  if (digs()) return diggerHum(kart.speed);
  if (steams()) return steamSound(kart.speed);
  if (hovers()) return hoverHum(kart.speed);
  if (rolls()) return ballRoll(rollSpeed(kart));
  if (flies()) return planeHum(kart);
  const pace = Math.min(1, Math.abs(kart.speed) / KART.top);
  // Out on the water the hum is lower and softer: a little boat puttering along.
  const [pitch, loud] = vehicleIn(useProgressStore.getState().world)?.kind === "boat" ? [0.72, 0.65] : [1, 1];
  return { rate: Math.round((0.8 + 0.8 * pace) * pitch * 50) / 50, volume: Math.round((0.4 + 0.6 * pace) * loud * 20) / 20 };
}

/**
 * Sounds heard a moment after what brought them: a block clonks as the hook
 * lets it go, not as its button is pressed. Each waits its time out while the
 * game is being played. While the game is paused the wait stands still, as
 * the picture does, and a sound still to come is dropped when its game is
 * left.
 */
function soundsToCome() {
  interface Coming {
    play: () => void;
    /** Milliseconds still to wait, as of `from`. */
    left: number;
    from: number;
    timer: ReturnType<typeof setTimeout> | undefined;
  }
  let coming: Coming[] = [];
  let held = false;

  const start = (sound: Coming) => {
    sound.from = Date.now();
    sound.timer = setTimeout(() => {
      coming = coming.filter((other) => other !== sound);
      sound.play();
    }, sound.left);
  };

  return {
    add(play: () => void, after: number): void {
      const sound: Coming = { play, left: after, from: Date.now(), timer: undefined };
      coming.push(sound);
      if (!held) start(sound);
    },
    /** The game is paused: every wait stands still. */
    hold(): void {
      if (held) return;
      held = true;
      for (const sound of coming) {
        clearTimeout(sound.timer);
        sound.left = Math.max(0, sound.left - (Date.now() - sound.from));
      }
    },
    /** The game is played again: every wait goes on from where it stood. */
    carryOn(): void {
      if (!held) return;
      held = false;
      for (const sound of coming) start(sound);
    },
    clear(): void {
      for (const sound of coming) clearTimeout(sound.timer);
      coming = [];
    },
  };
}

/**
 * How long a line takes to say, near enough, in milliseconds: a moment to
 * start, then each letter. A number of hundreds is far longer than its three
 * or four figures: "300" is "three hundred", "470" is "four hundred and
 * seventy".
 */
export function sayingTime(line: string): number {
  const hundreds = line.match(/\d{3,}/g) ?? [];
  return 300 + 75 * hundreds.reduce((letters, n) => letters - n.length + (Number(n) % 100 === 0 ? 13 : 24), line.length);
}

/** What a line is: a quick word, what is said of the child's answer to a call, a friend's call to act on, something the child has asked to have read, the start of a round, the end of one, or a reward card's words; and out on the island what is said of a great moment, a question asked in passing, and what a friend says in a talk. */
type Turn = "aside" | "word" | "answer" | "call" | "asked" | "round" | "end" | "card" | "moment" | "passing" | "talk";

/** How much each kind of line matters: one that matters as much or more may cut another off. */
const WEIGHT: Record<Turn, number> = { aside: 0, word: 1, answer: 1, passing: 1, call: 2, asked: 3, round: 3, end: 3, card: 3, moment: 3, talk: 3 };

/** In which order they are said that are held until everything before them has been said. */
const ORDER: Partial<Record<Turn, number>> = { moment: 0, end: 0, card: 1, passing: 2 };

/** Voices differ: a line is let finish for so long after its reckoned end, in milliseconds, while the device says that it is still speaking; and so often is looked. */
const SLOWER = { most: 3000, look: 150 } as const;

interface Line {
  line: string;
  turn: Turn;
  /** Whether it is still of use when its turn has come. */
  still?: () => boolean;
}

/**
 * Who has the voice. It says one line at a time, and a new line cuts off the
 * last, so in an action game a quick "Whoosh!" must not cut off the game's
 * instructions or a friend's call. A call waits for whatever is being said,
 * even another call (only the newest waiting line is kept): the action games
 * wait for the child, so a call said a moment late costs nothing. Once the
 * child has answered a call in a way that settles it, a call still waiting is
 * old news and is never said; an answer that leaves a friend's question still
 * to be answered leaves it waiting, and is not said ahead of it. What is said
 * of an answer follows the call, or the last answer, being said, and a quick
 * word follows what is said of an answer. Any other quick word that would cut
 * off something that matters more, or go ahead of a line waiting its turn, is
 * left unsaid, and so is what is said of an answer that would go ahead of a
 * question: it is still shown on screen, and its sound still plays. At the
 * fair and at the airfield, where the next question comes without waiting for
 * anybody's words, praise takes over at once from the question it answers; at
 * the airfield also from what was said of the try before it, for there a quick
 * child would else be further ahead of the voice with every plane. A word in
 * passing is said only while nothing else is, and anything may cut it off. A
 * reward card that comes up as a round ends waits for the round's own words,
 * and a newer card's words take over from an older one's, so what is said is
 * what is shown.
 * The round's end waits in its turn for the friends' last words: whatever is
 * being said, and a line still waiting its turn unless that is a call, which
 * is old news once the round is over. Until the round's end and its card have
 * been said nothing more of the round is said, and the next round's
 * instruction takes over from them at once.
 * What a child asks to have read is read at once, whoever is talking, and
 * nobody talks over it: whatever a friend has to say meanwhile, or was
 * waiting to say, comes after it. So does what a friend was just saying is
 * to be done, once more and from its beginning: a child who cannot read
 * would never hear it otherwise.
 *
 * Out on the island nobody has to be quick, and what is said of a great moment
 * (the first star, a little one found, the last flower bed) is heard whole: it
 * waits for the welcome or for another such line, takes the place of a mere
 * question, and the card that crowns the moment waits for it. A question asked
 * in passing comes after all of these, and only if Milo is still there. A
 * friend whom he talks with has the voice at once, and nothing that was
 * waiting is said over the talk. While the game is paused, or a panel is open
 * over it, only the line that is being said comes to its end: whatever waits
 * its turn goes on waiting.
 */
function speechTurns() {
  let busyUntil = 0;
  let busyWith: Turn = "word";
  let saying = "";
  let waiting: Line | undefined;
  let waitingTimer: ReturnType<typeof setTimeout> | undefined;
  /** A round's end or a great moment, then the card that came up with it, held until everything before them has been said. */
  let held: Line[] = [];
  let heldTimer: ReturnType<typeof setTimeout> | undefined;
  /** The game stands still. */
  let resting = false;

  /** How long it is until the line being said is over, as far as anybody can tell. */
  const toWait = () => {
    const left = busyUntil - Date.now();
    if (left > 0) return left;
    return voice.talking && -left < SLOWER.most ? SLOWER.look : 0;
  };

  const cancelWaiting = () => {
    clearTimeout(waitingTimer);
    waitingTimer = undefined;
    waiting = undefined;
  };

  const cancelHeld = () => {
    clearTimeout(heldTimer);
    heldTimer = undefined;
    held = [];
  };

  const speak = (line: string, turn: Turn) => {
    voice.speak(line);
    busyUntil = Date.now() + sayingTime(line);
    busyWith = turn;
    saying = line;
    sayHeld();
  };

  /** Says the next held line once nothing is being said and no line is waiting its turn. */
  const sayHeld = () => {
    clearTimeout(heldTimer);
    heldTimer = undefined;
    if (!held.length || waiting || resting) return;
    const wait = toWait();
    if (wait > 0) {
      heldTimer = setTimeout(sayHeld, wait);
      return;
    }
    const [next, ...rest] = held;
    held = rest;
    if (next.still && !next.still()) sayHeld();
    else speak(next.line, next.turn);
  };

  /** Holds a line until everything before it has been said. */
  const hold = (next: Line) => {
    const place = held.findIndex(({ turn }) => ORDER[turn]! > ORDER[next.turn]!);
    held.splice(place < 0 ? held.length : place, 0, next);
    sayHeld();
  };

  const sayNow = (line: string, turn: Turn) => {
    cancelWaiting();
    speak(line, turn);
  };

  /** Says `line` once what is being said now is over, in place of any line already waiting. */
  const sayAfter = (line: string, turn: Turn) => {
    cancelWaiting();
    waiting = { line, turn };
    sayWaiting();
  };

  const sayWaiting = () => {
    clearTimeout(waitingTimer);
    waitingTimer = undefined;
    if (!waiting || resting) return;
    const wait = toWait();
    if (wait > 0) {
      waitingTimer = setTimeout(sayWaiting, wait);
      return;
    }
    const { line, turn } = waiting;
    waiting = undefined;
    speak(line, turn);
  };

  return {
    say(line: string, turn: Turn, still?: () => boolean): void {
      if (turn === "talk") {
        cancelHeld();
        sayNow(line, turn);
        return;
      }
      if (turn === "moment" || turn === "passing") {
        // Milo is at another place by now than the one that the last question was about.
        if (turn === "passing") held = held.filter((other) => other.turn !== "passing");
        if (WEIGHT[busyWith] < WEIGHT.call) busyUntil = 0;
        if (held.length || waiting || resting || toWait() > 0) hold({ line, turn, still });
        else sayNow(line, turn);
        return;
      }
      if (turn === "round") cancelHeld();
      else if (turn === "end") {
        if (waiting?.turn === "call") cancelWaiting();
        held = [{ line, turn }];
        sayHeld();
        return;
      } else if (held.length && turn !== "asked") {
        // The round is over: a newer card's words take over from those of a card still held, and nothing else is said.
        if (turn !== "card") return;
        held = held.filter((other) => other.turn !== "card");
        hold({ line, turn });
        return;
      }
      if (turn === "aside") {
        if (!resting && toWait() === 0) sayNow(line, turn);
        return;
      }
      if (turn === "asked") {
        const cutShort = Date.now() < busyUntil && (busyWith === "call" || busyWith === "round" || busyWith === "moment") ? { line: saying, turn: busyWith } : undefined;
        const next = waiting ?? cutShort;
        sayNow(line, turn);
        if (next) sayAfter(next.line, next.turn);
        return;
      }
      if (turn === "word" && waiting) return;
      if (turn === "answer" && waiting?.turn === "call") return;
      const waits =
        turn === "call" ||
        (busyWith === "asked" && turn !== "round") ||
        (turn === "answer" && (busyWith === "call" || busyWith === "answer")) ||
        (turn === "word" && busyWith === "answer") ||
        (turn === "card" && (busyWith === "round" || busyWith === "end" || busyWith === "moment"));
      if (toWait() === 0) sayNow(line, turn);
      else if (waits) sayAfter(line, turn);
      else if (WEIGHT[turn] >= WEIGHT[busyWith]) sayNow(line, turn);
    },
    /** Whether something is being said. A line waiting its turn follows at once when it is over. */
    busy: (): boolean => Date.now() < busyUntil,
    /** The child has settled a call: one still waiting to be said is old news, and so is what is being said, if it is one of those that give way to the praise. */
    answered(giveWay: readonly Turn[]): void {
      if (waiting?.turn === "call") cancelWaiting();
      if (giveWay.includes(busyWith)) busyUntil = 0;
    },
    /** The game stands still, or goes on: what was waiting its turn waits meanwhile. */
    rest(still: boolean): void {
      if (still === resting) return;
      resting = still;
      sayWaiting();
      sayHeld();
    },
    clear(): void {
      cancelWaiting();
      cancelHeld();
      busyUntil = 0;
      busyWith = "word";
    },
  };
}

/**
 * What the child does in answer to a friend's call: a whoosh or a wrong turn,
 * a hoop or a miss, a letter reached or another tapped, and in the canyon a
 * gate, a pad, a house, a bay or a number, the one asked for or another, and
 * a go at the skittles, whatever came of it.
 */
function answersCall(activity: ActivityEvent): boolean {
  switch (activity.game) {
    case "racing":
      return activity.event.type === "whoosh" || activity.event.type === "missed";
    case "flying":
      return activity.event.type === "through" || activity.event.type === "missed";
    case "climbing":
      return activity.event.type === "reach" || activity.event.type === "nope";
    case "herding":
    case "laps":
      return false;
    case "gates":
      return activity.event.type === "right" || activity.event.type === "slip" || activity.event.type === "missed";
    case "jumps":
      return activity.event.type === "right" || activity.event.type === "miss";
    case "parcels":
      return activity.event.type === "delivered" || activity.event.type === "other";
    case "parking":
      return activity.event.type === "parked" || activity.event.type === "slip";
    case "skittles":
      return activity.event.type === "right" || activity.event.type === "slip" || activity.event.type === "spare" || activity.event.type === "miss";
    case "digging":
    case "stacking":
    case "bridging":
    case "weighing":
    case "rolling":
    case "piping":
      return answersTownCall(activity);
    // In the race a board whistled at, or gone past without; in the rest what was asked, done or not yet.
    case "steaming":
      return activity.event.type === "clear" || activity.event.type === "ease";
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
      return activity.event.type === "right" || activity.event.type === "slip";
    case "sailing":
    case "charting":
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return answersHarbourCall(activity);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return answersCastleCall(activity);
    // Each ring and each lap leads straight to the next, so there is nothing to answer.
    case "skimming":
      return false;
    case "planting":
    case "doubling":
    case "slicing":
    case "drumming":
      return activity.event.type === "right" || activity.event.type === "other" || activity.event.type === "slip";
    case "mirroring":
      return activity.event.type === "match";
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return answersCityCall(activity);
    case "marbling":
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return answersFairCall(activity);
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing":
      return answersAirfieldCall(activity);
  }
}

/**
 * Whether an answer settles the call it answers, so that the call is old news
 * if it is still waiting to be said. On the mountain every answer does: a fork
 * or a place in the sky is behind Milo once he has passed it, either way, and
 * Gus asks again in his own kind word. In the canyon only the answer asked
 * for does: after any other the friend's question is still to be answered, so
 * it must still be heard.
 */
function settlesCall(activity: ActivityEvent): boolean {
  switch (activity.game) {
    case "gates":
    case "jumps":
    case "skittles":
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
    case "planting":
    case "doubling":
    case "slicing":
      return activity.event.type === "right";
    // The band is called for once a row has been made, so there is no need to ask for one.
    case "drumming":
      return activity.event.type === "right" || activity.event.type === "band";
    case "parcels":
      return activity.event.type === "delivered";
    case "parking":
      return activity.event.type === "parked";
    case "digging":
    case "stacking":
    case "bridging":
    case "weighing":
    case "rolling":
    case "piping":
      return settlesTownCall(activity);
    case "sailing":
    case "charting":
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return settlesHarbourCall(activity);
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return settlesCityCall(activity);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return settlesCastleCall(activity);
    case "marbling":
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return settlesFairCall(activity);
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing":
      return settlesAirfieldCall(activity);
    default:
      return answersCall(activity);
  }
}

/**
 * How an action game's words are said, if they are. A friend's call is a call,
 * and so is Gus's kind word about another letter, which asks his question
 * again; what is said of the child's answer to a call follows that call.
 * Passing a marmot comes hard on the heels of a whoosh and just before Yuki's
 * next call, so its chirp and the words on screen tell of it. In the Canyon
 * Cup the overtakes come thick and fast, so a friend named as Milo gets past
 * them is a word in passing: a lap, a place in the first three or a reminder
 * matters more. So it is in the Gallop, where Leo calls the jumps. What Hazel measures at a ditch is a call of its own: the
 * question that follows it asks for the number she counted, so it waits to be
 * heard and no quick word cuts it off. Her call to drive up to the first
 * ditch only repeats the game's instruction, so in a round that began with
 * that instruction (`told`) it is said only when nothing else is: said after
 * the instruction, it would still be going as she measures, and her measuring
 * would go unheard. A round that began with no more than its number has it.
 * So it is with Griff's call to listen to his drum, which waits for quiet: said
 * after the instruction it would only keep the first row waiting longer.
 */
function sayingTurn(activity: ActivityEvent, tone: WordsTone, told: boolean): Turn | null {
  if (activity.game === "racing" && activity.event.type === "overtake") return null;
  if (activity.game === "laps" && activity.event.type === "place" && activity.event.place > CUP.podium) return "aside";
  if (activity.game === "hovering" && activity.event.type === "place") return "aside";
  if (byTheWay(activity)) return "aside";
  if (activity.game === "climbing" && activity.event.type === "nope") return "call";
  if (activity.game === "bridging" && activity.event.type === "measure") return "call";
  if (activity.game === "bridging" && activity.event.type === "ask" && activity.event.first && told) return "aside";
  if (activity.game === "drumming" && activity.event.type === "ask" && activity.event.first && activity.event.round < 3 && told) return "aside";
  const own = fairTurn(activity, told) ?? airfieldTurn(activity);
  if (own) return own;
  if (answersCall(activity)) return "answer";
  return tone === "call" ? "call" : "word";
}

/** What gives way to praise that is to be heard at once: at the fair the question it answers and what the game is about, at the airfield also what was said of the try before; elsewhere nothing, for there the next question waits. */
function givesWay(activity: ActivityEvent): readonly Turn[] {
  if (isAirfieldGame(activity.game)) return ["call", "round", "answer"];
  return isFunfairGame(activity.game) ? ["call", "round"] : [];
}

/** A friend's animal sound has so long for itself before the first words, in milliseconds. */
export const CRY_FIRST = 450;

/** For so many seconds a fanfare is to be heard: none other begins meanwhile. */
const FANFARE_SECONDS = 2;

/** A card's words: its name, a pause, what it is for, and what else it brings. */
function cardWords(title: string, subtitle: string, stickers: readonly string[] = []): string {
  const besides = stickersLine(stickers);
  return `${title}${/[.!?]$/.test(title) ? "" : "!"} ${subtitle}${besides ? ` ${besides}` : ""}`;
}

/** What gives way to the news that everybody has been waiting for in the last chapter, a cloud that opens its eyes or a click of the camera: all there is to be said, but for what a child has asked to have read. (A remark by the way gives way to anything.) */
const OLD_NEWS: readonly Turn[] = ["answer", "call", "round"];
const EVERY_TURN: readonly Turn[] = ["aside", "word", "answer", "call", "asked", "round", "end", "card"];

/** What a friend says hello with. */
const helloOf = (id: NpcId): SfxId => GREETINGS[worldOfNpc(id).npc(id).species];

/** Milo giggles: hee, hee, hee. */
const GIGGLE: readonly Sound[] = [
  ["peep", { volume: 0.4, rate: 1.3, each: true }],
  ["peep", { volume: 0.45, rate: 1.42, each: true }, 170],
  ["peep", { volume: 0.4, rate: 1.36, each: true }, 340],
];

/** Who has the voice while the sound is connected. */
let live: ReturnType<typeof speechTurns> | null = null;

/** From the balloon's being seen to lift off with him to the change of islands it is hardly two seconds: a whoosh so many ago was that of the same flight. */
const LIFTED_LATELY = 5;

/**
 * Whether somebody is being heard to talk in an action game: what is there to
 * be listened to can wait until they have done. It is never so while nothing
 * is read aloud.
 */
export function talking(): boolean {
  return live !== null && live.busy() && voice.aloud;
}

/** Connects the event bus to sound and voice. Returns a cleanup function. */
export function connectAudio(): () => void {
  let lastSpeaker: string | null = null;
  let lastAsked: string | null = null;
  const turns = speechTurns();
  live = turns;
  const later = soundsToCome();
  /** The first words of a talk, while the friend's animal sound is heard. */
  const opening = soundsToCome();
  /** How many rounds, and how many last rounds, have ended since the page was opened: their words take turns. */
  let roundsEnded = 0;
  let gamesEnded = 0;
  /** What is said in answer to a touch on a play mat takes the place of whatever is being said. */
  const answerNow = (line: string) => {
    turns.answered(EVERY_TURN);
    turns.say(line, "answer");
  };
  /** Whether the round being played began with its game's instruction in full, not just with the round's number. */
  let toldInFull = false;
  /** Plays a sound now, or when its moment comes. */
  const sound = ([id, options, after]: Sound) => (after ? later.add(() => audio.play(id, options), after) : audio.play(id, options));
  /** Milo gets on Domino or off her: what was still to be heard of the last time is let go. */
  const hear = (heard: readonly Sound[]) => {
    later.clear();
    heard.forEach(sound);
  };
  const inActionGame = () => useGameStore.getState().activity !== null;
  /** What is said of something that happens in the last chapter. */
  const tells = (line: string, turn: ChapterTurn) => {
    if (turn === "now") turns.answered(OLD_NEWS);
    turns.say(line, turn === "now" ? "answer" : turn);
  };
  /** Whoever Milo has come to at the party or in the field, until they have said who they are. */
  let shy: string | null = null;
  /** They say so as soon as nobody else is talking, if he is still beside them. */
  const introduce = () => {
    if (shy === null || turns.busy()) return;
    const { chapter, dialog } = useGameStore.getState();
    if (dialog) return;
    const near = chapter?.stage === "party" ? chapter.party.near : chapter?.stage === "field" ? chapter.field.near : null;
    if (near === shy) tells(nameWords(shy).line, "aside");
    shy = null;
  };
  /** Something found is a great moment; during a game it is a quick word, which waits its turn behind the friends' words. */
  const cheer = (line: string) => turns.say(line, inActionGame() ? "word" : "moment");
  /** Asks once as Milo comes to a place, and not again every time he steps away and back, nor as he passes it in a game. A question that has to wait is only asked while he is `there`. */
  const ask = (place: string, line: string, there: () => boolean) => {
    if (place === lastAsked || inActionGame()) return;
    lastAsked = place;
    turns.say(line, "passing", () => {
      if (there()) return true;
      if (lastAsked === place) lastAsked = null;
      return false;
    });
  };
  /** When the big fanfare was last played, by the game's clock. */
  let fanfareAt = -Infinity;
  const fanfare = () => {
    fanfareAt = runtime.time;
    audio.play("win");
  };

  /**
   * The tune of where Milo is, and what else is heard there, for as long as sounds are still on their way. As the
   * balloon sets him down the world changes first, and then the chapter: while it is under way, it is all of where
   * it takes him.
   */
  const tune = () => {
    const { flight, chapter } = useGameStore.getState();
    const place = flight ?? whereIs(useProgressStore.getState().world, chapter);
    audio.setMusic(TUNES[place]);
    audio.setNearby(nearbySounds(place));
  };
  // Under the sea a push off the sand is a paddle like any other: a swish of bubbles, not a boing.
  const hop = () => {
    const swims = getWorld(useProgressStore.getState().world).swim !== undefined;
    audio.play(swims ? "paddle" : "jump", { rate: vary(0.05) });
  };
  // Each flight whooshes once: as the balloon is seen to lift off with him, or else as the veil closes.
  let liftedOff = -Infinity;
  const flyOff = () => {
    if (runtime.time - liftedOff > LIFTED_LATELY) audio.play("whoosh");
  };
  // Each world has its own tune, wherever a change of world comes from.
  tune();

  // The kart's engine hums for as long as Milo is at the wheel, and is told only when its hum changes.
  let engine = engineSound(useGameStore.getState());
  audio.setEngine(engine);
  // Domino's hooves are heard as she goes, the clouds snore as they breathe, and so do all who have a nap in the field.
  const hooves = new Hooves();
  const sleepers = new Sleepers();
  const naps = new Naps();

  const unsubscribe = [
    useProgressStore.subscribe((state, before) => {
      if (state.world !== before.world) tune();
    }),
    useGameStore.subscribe((state, before) => {
      if (state.chapter?.stage !== before.chapter?.stage) tune();
      // A friend left for the title screen is not heard there.
      if (state.phase === "menu" && before.phase !== "menu") {
        turns.clear();
        voice.stop();
      }
      // The storybook has the voice to itself, and only soft music with it.
      if (state.panel === "storybook" && before.panel !== "storybook") {
        turns.clear();
        shy = null;
      }
      audio.setQuiet(state.panel === "storybook");
      // Sounds still to come wait while the game is paused, and go with a game given up for the title screen.
      for (const waits of [later, opening]) {
        if (state.phase === "paused") waits.hold();
        else if (state.phase === "playing") waits.carryOn();
        else waits.clear();
      }
      turns.rest(state.phase === "paused" || state.panel !== null);
      for (const hoof of hooves.step(riddenNow(state), runtime.time)) sound(hoof);
      for (const snore of sleepers.step(overTheSea(state))) sound(snore);
      for (const breath of naps.step(inTheField(state))) sound(breath);
      introduce();
      const now = engineSound(state);
      if (now?.id === engine?.id && now?.rate === engine?.rate && now?.volume === engine?.volume) return;
      engine = now;
      audio.setEngine(now);
    }),
    // Whoever is talking is let finish: the words are on the screen all the same.
    gameEvents.on("tip", ({ line }) => {
      if (!voice.talking) turns.say(line, "aside");
    }),
    gameEvents.on("star-collected", ({ count, total }) => {
      audio.play("star", { rate: starRate(count, total) });
      const line = starLine(count, total);
      if (line) cheer(line);
      else turns.say(starCount(count), "aside");
    }),
    gameEvents.on("treasure-collected", ({ kind, count, total }) => {
      audio.play("gem");
      const line = treasureLine(kind, count, total);
      if (line) cheer(line);
    }),
    gameEvents.on("job-near", ({ id, kind }) => ask(id, jobAsk(kind), () => useGameStore.getState().nearbyJob === id)),
    gameEvents.on("job-done", ({ id, kind, count, total }) => {
      audio.play(JOB_SOUNDS[kind]);
      // A window of the castle has a word to say first, in two halves and then whole.
      const line = [joinedLine(id), jobLine(kind, count, total)].filter(Boolean).join(" ");
      if (line) cheer(line);
    }),
    // The stones only sing: nothing is said, so a child can play a tune without being talked over.
    gameEvents.on("chime", ({ note }) => audio.play("chime", { rate: chimeRate(note) })),
    // The music box asks as Milo comes up to it, like a place with a job waiting.
    gameEvents.on("music-near", ({ world, done }) => ask(`music-${world}`, musicAsk(done), () => useGameStore.getState().nearMusic && useGameStore.getState().tune === null)),
    // Once it plays it is listened to: what it says takes over from everything else.
    // Said after everything else, and only while Milo is still there and has nothing else to do.
    gameEvents.on("next-thing", ({ line }) => turns.say(line, "passing", () => {
      const { phase, minigame, activity, flight } = useGameStore.getState();
      return phase === "playing" && !minigame && !activity && !flight;
    })),
    gameEvents.on("tune-start", ({ round, again }) => turns.say(tuneStartLine(round, again), "round")),
    // The box rings the very bell of the stone it lights up.
    gameEvents.on("tune-note", ({ note }) => audio.play("chime", { rate: chimeRate(note) })),
    gameEvents.on("tune-turn", ({ world }) => turns.say(tuneTurnLine(world), "round")),
    gameEvents.on("tune-wrong", () => {
      audio.play("tryagain");
      turns.say(TUNE_OOPS, "round");
    }),
    gameEvents.on("tune-copied", ({ round }) => {
      audio.play("correct");
      const line = tuneCopiedLine(round);
      if (line) cheer(line);
    }),
    gameEvents.on("little-one-found", ({ name, kind }) => {
      const options: PlayOptions = PEEPS[kind] === 1 ? {} : { rate: PEEPS[kind] };
      audio.play("peep", options);
      cheer(littleOneLine(name));
    }),
    gameEvents.on("little-one-calls", ({ kind, volume }) => audio.play("peep", { rate: PEEPS[kind], volume })),
    gameEvents.on("rescue-complete", () => {
      fanfare();
      audio.play("peep", { rate: 1.1 });
    }),
    gameEvents.on("balloon-ride", ({ moment }) => {
      if (moment === "hops") hop();
      else if (moment === "lands") audio.play("land", { volume: 0.6, rate: vary(0.08) });
      else {
        audio.play("whoosh");
        liftedOff = runtime.time;
      }
    }),
    gameEvents.on("travel", ({ world }) => {
      // What was still to be said on the island he has left is old news: so is a card that sent him here.
      turns.clear();
      flyOff();
      turns.say(welcomeLine(world, useProgressStore.getState().progress, isTouchMode()), "round");
    }),
    // Whoever is touched answers with a voice of their own, but nothing is said: a child may touch again and again.
    gameEvents.on("touched", ({ kind, id }) => {
      if (kind === "milo") {
        if (id === "giggle") GIGGLE.forEach(sound);
        else audio.play("jump", { volume: 0.7, rate: 1.2 });
      } else if (kind === "friend") audio.play(helloOf(id as NpcId), { volume: 0.7 });
      else if (kind === "little") audio.play("peep", { volume: 0.7, rate: PEEPS[getWorld(useProgressStore.getState().world).mission.kind] });
      else if (kind === "star") audio.play("chime", { volume: 0.6, rate: 1.5 });
      else audio.play("whoosh", { volume: 0.35, rate: 1.15 });
    }),
    // Softly, from over there.
    gameEvents.on("friend-calls", ({ id }) => audio.play(helloOf(id), { volume: 0.42 })),
    gameEvents.on("friend-bumped", ({ id }) => audio.play(helloOf(id), { volume: 0.5, rate: 1.18 })),
    gameEvents.on("star-calls", () => audio.play("chime", { volume: 0.4, rate: 1.5 })),
    // The last chapter: out over the wide sea, at the party, the names on its last card, and Friendship Field. What is said is what is shown.
    gameEvents.on("chapter", ({ again }) => {
      const { chapter } = useGameStore.getState();
      later.clear();
      flyOff();
      // The welcome takes over from whatever was still to be said where he came from.
      if (chapter) turns.say(chapter.stage === "sea" ? seaWelcome(chapter.sea, again) : chapter.stage === "field" ? fieldWelcome(again) : partyWelcome(again), "round");
    }),
    gameEvents.on("sea-event", (event) => {
      const { chapter } = useGameStore.getState();
      if (chapter?.stage !== "sea") return;
      for (const heard of seaSounds(event, chapter.sea)) sound(heard);
      if (isDone(event)) turns.answered([]);
      const words = seaWords(event, chapter.sea);
      if (words) tells(words.line, seaTurn(event));
    }),
    gameEvents.on("party-event", (event) => {
      partySounds(event).forEach(sound);
      if (event.type === "hello") {
        shy = event.who;
        introduce();
        return;
      }
      const words = partyWords(event);
      // Nobody talks over a friend whom he has come to talk with.
      if (words && !useGameStore.getState().dialog) tells(words.line, partyTurn(event));
    }),
    gameEvents.on("field-event", (event) => {
      const { chapter } = useGameStore.getState();
      if (chapter?.stage !== "field") return;
      const { field } = chapter;
      fieldSounds(event, field).forEach(sound);
      if (event.type === "hello") {
        // Whoever is tapped has been asked, and says at once who they are; whoever he only stands beside waits until nobody else is talking.
        const asked = field.tapped !== null && field.tapped.who === event.who && field.tapped.at === field.now;
        shy = asked ? null : event.who;
        if (asked) turns.say(nameWords(event.who).line, "asked");
        else introduce();
        return;
      }
      const words = fieldWords(event, field);
      if (words) tells(words.line, fieldTurn(event));
    }),
    gameEvents.on("name-read", ({ who, line }) => {
      sound(voiceOf(who));
      turns.say(line, "asked");
    }),
    gameEvents.on("dialog-line", ({ speaker, text }) => {
      shy = null;
      // The friend makes their animal sound once, when the chat begins.
      opening.clear();
      if (speaker !== lastSpeaker) {
        audio.play(GREETINGS[worldOfNpc(speaker).npc(speaker).species]);
        lastSpeaker = speaker;
        // The words often say the sound again, and would be lost under it: they follow it. Nobody else is heard meanwhile.
        turns.clear();
        voice.stop();
        opening.add(() => turns.say(text, "talk"), CRY_FIRST);
      } else {
        audio.play("tap", { volume: 0.6 });
        turns.say(text, "talk");
      }
    }),
    gameEvents.on("dialog-closed", () => {
      lastSpeaker = null;
      opening.clear();
      turns.clear();
      voice.stop();
    }),
    gameEvents.on("minigame-started", ({ id, instruction }) => {
      toldInFull = instruction === MINIGAMES[id].instruction;
      audio.play("pick");
      turns.say(instruction, "round");
    }),
    gameEvents.on("minigame-select", ({ line }) => {
      audio.play("pick", { rate: vary(0.06) });
      // "Kite", "Seven": in the games where hearing the name is how a child finds the answer.
      if (line) answerNow(line);
    }),
    gameEvents.on("minigame-result", ({ result, line }) => {
      audio.play(result === "correct" ? "correct" : "tryagain");
      // The round's end, which may come with it, waits until this has been said.
      answerNow(line);
    }),
    gameEvents.on("minigame-again", ({ line, asked }) => {
      if (asked) answerNow(line);
      else turns.say(line, "aside");
    }),
    gameEvents.on("minigame-touch", ({ what, line }) => {
      audio.play("pick", { volume: what === "place" ? 0.6 : 0.4, rate: vary(0.06) });
      if (line) answerNow(line);
    }),
    gameEvents.on("minigame-left", () => {
      turns.clear();
      later.clear();
    }),
    gameEvents.on("minigame-party-over", () => {
      later.clear();
      fanfare();
    }),
    gameEvents.on("minigame-round-complete", ({ finished }) => {
      const mat = useGameStore.getState().minigame;
      const pieces = mat?.party ? mat.sort.round.items.length : 0;
      // On a mat the pieces hop first, each with its own note, and the fanfare comes as the party is over.
      for (let order = 0; order < pieces; order++) later.add(() => audio.play("chime", { rate: chimeRate(order), volume: 0.6 }), partyHop(order, pieces) * 1000);
      if (!pieces) fanfare();
      turns.say(endLine(finished, finished ? gamesEnded++ : roundsEnded++), "end");
    }),
    // The action games: their sounds, and the very words shown on screen, read aloud as they are said.
    gameEvents.on("activity-event", (activity) => {
      const game = useGameStore.getState().activity?.game;
      for (const heard of activitySounds(activity, game)) sound(heard);
      // The fair's friends, and the airfield's, ask the next thing two seconds after an answer, whoever is talking, and that would take the place of praise still waiting its turn.
      if (settlesCall(activity)) turns.answered(givesWay(activity));
      // A child who goes on has heard enough of the last turn.
      if (activity.event.type === "onward") turns.clear();
      const words = game ? activityWords(activity, game) : null;
      const turn = words ? sayingTurn(activity, words.tone, toldInFull) : null;
      if (words && turn) turns.say(words.say ?? words.line, turn);
    }),
    gameEvents.on("activity-again", ({ id }) => turns.say(againWords(id).line, "end")),
    gameEvents.on("activity-ended", () => {
      turns.clear();
      later.clear();
    }),
    // Milo's kart between the games: it starts up as he hops in, and putters to a stop as he hops out. The digger does the same, lower, the engine with steam, and the little plane with her propeller.
    // The fair's ball starts nothing: it wobbles as he steps in, and again as he steps out.
    gameEvents.on("kart-in", () => {
      if (rides()) hear(GETS_UP);
      else audio.play(rolls() ? "ballin" : steams() ? "steamUp" : hovers() ? "hoverUp" : flies() ? "propUp" : "rev", digs() ? DIGGER_STARTS : undefined);
    }),
    gameEvents.on("kart-out", () => {
      if (rides()) hear(GETS_DOWN);
      else audio.play(rolls() ? "ballout" : steams() ? "steamDown" : hovers() ? "hoverDown" : flies() ? "propDown" : "putter", digs() ? DIGGER_STARTS : undefined);
    }),
    gameEvents.on("pony-event", (event) => {
      for (const heard of ponySounds(event)) sound(heard);
    }),
    // And Esme's bubble: it closes round him, is asked down and lets him out.
    gameEvents.on("bubble-in", () => audio.play("bubbleon")),
    gameEvents.on("bubble-down", () => audio.play("bloop", { volume: 0.7 })),
    gameEvents.on("bubble-out", () => audio.play("bubbleoff")),
    gameEvents.on("engine-event", (event) => {
      for (const heard of engineSounds(event)) sound(heard);
      if (event.type === "buffers") turns.say(BUFFERS_LINE, "call");
    }),
    gameEvents.on("kart-event", (event) => {
      for (const heard of kartSounds(event)) sound(heard);
    }),
    gameEvents.on("free-dig", ({ does }) => scoopSounds(does).forEach(sound)),
    gameEvents.on("hover-event", (event) => {
      for (const heard of hoverSounds(event, knock)) sound(heard);
    }),
    // Buttercup, with Milo in her; and more softly as she comes home by herself, the further off the softer.
    gameEvents.on("plane-event", (event) => {
      const { drive } = useGameStore.getState();
      const loud = drive?.mode === "parked" ? heardFrom(Math.hypot(drive.kart.x - runtime.player.x, drive.kart.z - runtime.player.z)) : 1;
      if (loud === 0) return;
      for (const [id, options, after] of planeSounds(event, knock)) sound([id, { ...options, volume: loud * (options?.volume ?? 1) }, after]);
    }),
    gameEvents.on("plane-jump", () => JUMPS_OUT.forEach(sound)),
    gameEvents.on("chute-open", ({ lifted }) => chuteSounds(lifted).forEach(sound)),
    gameEvents.on("plane-down", () => sound(CALLED_DOWN)),
    // And Shimmer: her wings whirr up as he hops on, and fold as he hops off.
    gameEvents.on("wings-in", () => audio.play("liftwings")),
    gameEvents.on("wings-out", () => audio.play("foldwings")),
    gameEvents.on("wings-event", (event) => {
      for (const heard of shimmerSounds(event)) sound(heard);
    }),
    // And the fair's two rides: what was still to be heard of the way goes with him as he gets off.
    gameEvents.on("fair-ride", (ride) => {
      if (ride.part === "off" || ride.part === "over") later.clear();
      for (const heard of rideSounds(ride)) sound(heard);
    }),
    gameEvents.on("cable-boarded", () => audio.play(rideSound("in"))),
    gameEvents.on("cable-arrived", () => audio.play(rideSound("out"))),
    gameEvents.on("celebration", ({ kind, title, subtitle, stickers }) => {
      // One fanfare at a time: a card that crowns a moment with a fanfare of its own leaves its out, and the one for a new level waits until that has died away.
      const left = fanfareAt + FANFARE_SECONDS - runtime.time;
      if (kind !== "badge") later.add(() => audio.play("levelup"), Math.max(0, left) * 1000);
      else if (left <= 0) fanfare();
      turns.say(cardWords(title, subtitle, stickers), "card");
    }),
    gameEvents.on("jump", () => {
      hop();
      // At the party and in the field everybody who is there hops with him.
      const { chapter } = useGameStore.getState();
      const many = chapter?.stage === "party" ? howManyHere(chapter.party) : chapter?.stage === "field" ? howManyFollow(chapter.field) : 0;
      if (many > 0) sound(EVERYBODY_HOPS);
    }),
    gameEvents.on("paddle", () => audio.play("paddle", { rate: vary(0.08) })),
    gameEvents.on("land", ({ speed, wet }) => {
      if (wet) audio.play("splash", { volume: 1, rate: 0.85 * FOOTSTEPS[wet].rate * vary(0.08), each: true });
      if (speed > 3) audio.play("land", { volume: Math.min(1, speed / 12), rate: vary(0.08) });
    }),
    gameEvents.on("step", ({ surface, running }) => {
      const { sound, rate } = FOOTSTEPS[surface];
      audio.play(sound, { volume: running ? 1 : 0.75, rate: rate * vary(0.12), each: true });
    }),
    // Softly: it is no mistake to have gone so far.
    gameEvents.on("deep", () => {
      const swims = getWorld(useProgressStore.getState().world).swim !== undefined;
      audio.play(swims ? "paddle" : "splash", { volume: 0.7, rate: 0.8 * vary(0.05) });
    }),
    gameEvents.on("bump", ({ kind, note }) => {
      const { sound: id, rate, volume } = TOY_SOUNDS[kind];
      audio.play(id, { volume, rate: rate * (kind === "crystal" ? rising(note % 8) : vary(0.06)) });
    }),
    // Softer than a step in dry leaves: it is only something he brushes past.
    gameEvents.on("rustle", () => audio.play("rustle", { volume: 0.7, rate: 0.9 * vary(0.12) })),
    gameEvents.on("bounce", ({ on }) => {
      audio.play("bounce", { rate: vary(0.05) });
      if (on === LEAF_DRUM.id) audio.play("drum");
    }),
    // The five notes that sound well together, from the first up.
    gameEvents.on("hoop", ({ index, all }) => {
      audio.play("chime", { rate: rising(index) });
      if (all) audio.play("glow");
    }),
    gameEvents.on("rescued", () => audio.play("bubble")),
    gameEvents.on("ui-tap", () => audio.play("tap")),
    gameEvents.on("story-turn", () => audio.play("page")),
    gameEvents.on("story-hello", ({ who }) => sound(storyVoice(who))),
    // A game that asks once more, by itself: only when nobody else is talking.
    gameEvents.on("ask-again", ({ text }) => turns.say(text, "aside")),
    // What a child asks to have read has its turn before all others.
    gameEvents.on("say", ({ text }) => {
      opening.clear();
      turns.say(text, "asked");
    }),
  ];

  return () => {
    for (const off of unsubscribe) off();
    turns.clear();
    if (live === turns) live = null;
    later.clear();
    opening.clear();
    voice.stop();
    audio.setEngine(null);
  };
}
