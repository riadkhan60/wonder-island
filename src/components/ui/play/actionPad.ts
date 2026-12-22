/**
 * What the screen shows while an action game is on: how it is steered or
 * driven, the call to follow with an arrow while one is wanted, the letters on
 * the climb's buttons, the alphabet over the climb, the lambs counted in, the
 * task of a driving game with the answers to press, the race's laps and
 * places, what is done so far, and the choices once a round is over. Plain
 * rules, no drawing: the overlay draws them.
 */
import { angleDelta } from "@/game/core/math";
import { climbAskLine, flightCallLine, jumpAskLine, parcelAskLine, raceCallLine, skittleAskLine, wantGoesUp } from "@/game/logic/actionWords";
import { climbHint, type ClimbState } from "@/game/logic/abcClimb";
import { ACTIVITY_HOSTS, FLIGHT_COURSE, HERD_FIELD, type ActivityGame } from "@/game/logic/activities";
import { CANYON_POST } from "@/game/logic/canyonDriving";
import { flightCue, upcomingSite } from "@/game/logic/eagleFlight";
import { choiceLook, SKITTLES, skittlesResult, type SkittlesState } from "@/game/logic/kartSkittles";
import type { Bell, HerdState } from "@/game/logic/lambRoundUp";
import type { CupState } from "@/game/logic/lapRace";
import { JUMP, jumpResult, padLabel } from "@/game/logic/longJump";
import { MINIGAMES } from "@/game/logic/minigames";
import { postGuide, postResult } from "@/game/logic/parcelPost";
import { parkResult } from "@/game/logic/parkIt";
import { gatesResult } from "@/game/logic/sumGates";
import type { ActivitySession, PlayAction } from "@/game/state/gameStore";
import type { ShotRuntime } from "@/game/state/runtime";
import type { ActionGameId, NpcId } from "@/game/world/types";
import { worldOfNpc } from "@/game/world/worlds";
import { gardenAnswers, gardenPad, gardenTally, gardenTask, type GardenPad } from "./gardenPad";

/**
 * Two big arrows across the bottom, two stacked on one side, three letter
 * buttons, or the joystick as usual; in a kart, the wheel on one side and
 * the pedals on the other, and at the Long Jump, where the kart is stopped
 * for the child, the wheel to pick a start line and the go pedal alone. On
 * Shimmer's back, the joystick and two buttons to go up and down; at the
 * garden's other games, the buttons gardenPad.ts gives.
 */
export type PadKind = "steer-x" | "steer-y" | "holds" | "walk" | "drive" | "aim" | "wings" | "garden";

export function padKind(id: ActionGameId): PadKind {
  switch (id) {
    case "racing":
      return "steer-x";
    case "flying":
      return "steer-y";
    case "climbing":
      return "holds";
    case "herding":
      return "walk";
    case "laps":
    case "gates":
    case "parcels":
    case "parking":
    case "skittles":
      return "drive";
    case "jumps":
      return "aim";
    case "skimming":
      return "wings";
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return "garden";
  }
}

/** Keys, and what they do. */
export interface KeyHint {
  keys: string[];
  what: string;
}

/** A kart's keys: the go pedal, the brake, which backs the kart up once it has stopped, and the wheel. */
const DRIVING_KEYS: readonly KeyHint[] = [
  { keys: ["↑"], what: "Go" },
  { keys: ["↓"], what: "Brake, then back up" },
  { keys: ["←", "→"], what: "Steer" },
];

/** The keys Shimmer is flown with. */
const WINGS_KEYS: readonly KeyHint[] = [
  { keys: ["↑"], what: "Fly" },
  { keys: ["←", "→"], what: "Turn" },
  { keys: ["Space"], what: "Up" },
  { keys: ["↓"], what: "Down" },
];

/** The card of keys while a child flies Shimmer about between the games; with E to land while that is what E does. */
export function wingsHints(action: PlayAction | null): KeyHint[] {
  const card = WINGS_KEYS.map((hint) => ({ keys: [...hint.keys], what: hint.what }));
  return action === "wings-out" ? [...card, { keys: ["E"], what: "Land" }] : card;
}

/** The keys that steer or drive a game, on the card shown with a keyboard. Among the lambs the usual keys do. */
export function keyHints(id: ActionGameId): KeyHint[] {
  switch (id) {
    case "racing":
      return [{ keys: ["←", "→"], what: "Steer the sled" }];
    case "flying":
      return [{ keys: ["↑", "↓"], what: "Fly up and down" }];
    case "climbing":
      return [{ keys: ["←", "↑", "→"], what: "Pick a hold" }];
    case "herding":
      return [];
    case "laps":
    case "gates":
    case "parcels":
    case "parking":
    case "skittles":
      return DRIVING_KEYS.map((hint) => ({ keys: [...hint.keys], what: hint.what }));
    case "jumps":
      return [
        { keys: ["←", "→"], what: "Pick a start line" },
        { keys: ["↑"], what: "Zoom off!" },
      ];
    case "skimming":
      return wingsHints(null);
    // Their keys are on their buttons, and on a card for what has no button (see gardenPad.ts).
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return [];
  }
}

/**
 * The card of keys while Milo drives his kart about between the games: the
 * same keys as in the driving games and, while E is the way out, that too.
 * While E does something else from the seat, the prompt for that says so.
 */
export function freeDriveHints(action: PlayAction | null): KeyHint[] {
  const card = DRIVING_KEYS.map((hint) => ({ keys: [...hint.keys], what: hint.what }));
  return action === "kart-out" ? [...card, { keys: ["E"], what: "Hop out" }] : card;
}

/** A kart's pedals on screen: the go pedal, and the brake, which backs the kart up once it has stopped. */
export type Pedal = "brake" | "go";

/**
 * The pedals under the right thumb: the brake and then the go pedal, left to
 * right as a driver's feet find them, or the go pedal alone at the Long Jump.
 * The wheel under the other thumb is the two steering buttons.
 */
export function pedalsFor(kind: PadKind): Pedal[] {
  switch (kind) {
    case "drive":
      return ["brake", "go"];
    case "aim":
      return ["go"];
    default:
      return [];
  }
}

export type Arrow = "left" | "right" | "up" | "down";

/**
 * A friend's call while it is wanted: who calls, the words, the arrow for
 * the way to go (less help in later rounds; always there when the voice is
 * off, since the arrow is then the only way to know), and whether the
 * button to press glows.
 */
export interface CallCard {
  who: NpcId;
  word: string;
  arrow: Arrow | null;
  glow: boolean;
}

export function callCard(game: ActivityGame, voice: boolean): CallCard | null {
  switch (game.id) {
    case "racing": {
      const race = game.state;
      if (race.phase !== "race" || race.called <= race.next || race.next >= race.calls.length) return null;
      const side = race.calls[race.next];
      return { who: ACTIVITY_HOSTS.racing, word: raceCallLine(side), arrow: race.cue >= 1 || !voice ? side : null, glow: race.cue >= 2 };
    }
    case "flying": {
      const flight = game.state;
      if (flight.phase !== "loop") return null;
      const up = upcomingSite(flight, FLIGHT_COURSE);
      if (!up || flight.calledPass < up.pass) return null;
      const want = flight.wants[up.index];
      const cue = flightCue(flight.round, flight.misses[up.index]);
      return {
        who: ACTIVITY_HOSTS.flying,
        word: flightCallLine(FLIGHT_COURSE.sites[up.index].kind, want),
        arrow: cue >= 1 || !voice ? (wantGoesUp(want) ? "up" : "down") : null,
        glow: cue >= 2,
      };
    }
    case "climbing":
      return game.state.phase === "choose" ? { who: ACTIVITY_HOSTS.climbing, word: climbAskLine(game.state), arrow: null, glow: false } : null;
    // The driving games' friends say what to do once, and it stays up on a card of its own.
    default:
      return null;
  }
}

/**
 * What to do in a driving game, kept up on a card while it is to be done:
 * whose game it is, the sum to work out written big, and what to do in words.
 * A parcel's house is named in words and never by the letters on its roof,
 * and in the last round only the turn that leads to it is given.
 */
export interface TaskCard {
  who: NpcId;
  words: string | null;
  sum: string | null;
  /** Whether an arrow on the card points the way to go: on Humphrey's, once a parcel's house has been hard to find. */
  way: boolean;
}

export function taskCard(game: ActivityGame): TaskCard | null {
  switch (game.id) {
    case "gates":
    case "parking": {
      const { state } = game;
      return state.phase === "drive" && state.said ? { who: ACTIVITY_HOSTS[game.id], words: null, sum: `${state.sum.text} = ?`, way: false } : null;
    }
    case "jumps": {
      const { state } = game;
      if (!state.said || state.phase === "finish" || state.phase === "done") return null;
      return { who: ACTIVITY_HOSTS.jumps, words: jumpAskLine(padLabel(state.round, state.target), JUMP.by[state.round - 1]), sum: null, way: false };
    }
    case "parcels": {
      const { state } = game;
      // The arrow comes with the last of the help: after three stops at other houses, or two minutes with the parcel.
      return state.phase === "drive" && state.said ? { who: ACTIVITY_HOSTS.parcels, words: parcelAskLine(state.clue, true), sum: null, way: postGuide(state, CANYON_POST) !== null } : null;
    }
    case "skittles": {
      const { state } = game;
      if (!state.sum || (state.phase !== "ask" && state.phase !== "pause")) return null;
      const { about } = SKITTLES.rounds[state.round - 1];
      return { who: ACTIVITY_HOSTS.skittles, words: skittleAskLine(state.pins.length - state.sum.answer, about), sum: state.sum.text, way: false };
    }
    default:
      return gardenTask(game);
  }
}

/**
 * How far round the arrow on Humphrey's card turns, clockwise from pointing
 * straight up, to point along the way to go as the camera sees it: up for
 * straight on from where the camera looks, right for a way to the right, down
 * for one behind. Both are headings as a kart's are: a way to the right is at
 * a smaller heading, as a kart's wheel turned right turns it.
 */
export function wayTurn(way: number, heading: number): number {
  return angleDelta(way, heading);
}

/** Which way a camera's shot looks along the ground, as a heading. */
export function shotHeading(shot: ShotRuntime): number {
  return Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z);
}

/** The little words a long sum may break after: "9 tens and / 3 ones", "10 more than / 45", "half of / 24". */
const JOINERS: ReadonlySet<string> = new Set(["and", "than", "of"]);

/**
 * A sum as written on the task card, with its spaces made unbreakable except
 * after a little joining word, so a long one wraps between its parts and
 * never between a number and its word or away from its question mark.
 */
export function sumLine(sum: string): string {
  return sum
    .split(" ")
    .map((word, i, words) => (i === 0 ? word : `${JOINERS.has(words[i - 1]) ? " " : "\u00a0"}${word}`))
    .join("");
}

/** One of Arlo's answers on a button: lit up to help, set aside once tried, pressed once right, and whether it can be pressed. */
export interface AnswerButton {
  number: number;
  look: "plain" | "glow" | "tried";
  picked: boolean;
  ready: boolean;
}

/** The answers to Arlo's question, in the order he gives them: while he asks, and while he rests after the right one. */
export function answerButtons(skittles: SkittlesState): AnswerButton[] | null {
  const { sum, phase } = skittles;
  if (!sum || (phase !== "ask" && phase !== "pause")) return null;
  const asking = phase === "ask";
  return sum.choices.map((number) => {
    const look = choiceLook(skittles, number);
    return { number, look, picked: !asking && number === sum.answer, ready: asking && look !== "tried" };
  });
}

/** The race as it stands: the lap Milo is on of the round's laps, and his place among the karts; once he is home, the place he came in. Never how long he took. */
export interface RaceCard {
  lap: number;
  laps: number;
  place: number;
  karts: number;
  home: boolean;
}

export function raceCard(cup: CupState): RaceCard {
  return {
    // On the grid, before he first crosses the line, Milo is about to start the first lap.
    lap: Math.max(1, cup.milo.lap),
    laps: cup.laps,
    place: cup.placing ?? cup.place,
    karts: cup.rivals.length + 1,
    home: cup.placing !== null,
  };
}

/** A place in a race, in short, as on a podium: 1st, 2nd, 3rd, 4th. */
export function placeWord(place: number): string {
  const ones = place % 10;
  const teen = Math.floor(place / 10) % 10 === 1;
  const end = teen ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
  return `${place}${end}`;
}

/** The lap Milo is on, of the round's laps; once he is over the line, that he has finished, whatever his place. */
export function lapLine(race: RaceCard): string {
  return race.home ? "Finished!" : `Lap ${race.lap} of ${race.laps}`;
}

/** How much of a driving game is done: sums, pads, parcels, bays or questions, out of the number that finishes the round. */
export interface Tally {
  done: number;
  need: number;
}

export function tally(game: ActivityGame): Tally | null {
  const result = (() => {
    switch (game.id) {
      case "gates":
        return gatesResult(game.state);
      case "jumps":
        return jumpResult(game.state);
      case "parcels":
        return postResult(game.state);
      case "parking":
        return parkResult(game.state);
      case "skittles":
        return skittlesResult(game.state);
      default:
        return null;
    }
  })();
  return result ? { done: result.right, need: result.need } : gardenTally(game);
}

/** One of the climb's three buttons: its hold's letter, whether it glows to help, was picked, and can be pressed. */
export interface HoldButton {
  column: number;
  letter: string;
  hint: boolean;
  picked: boolean;
  ready: boolean;
}

/** The buttons for the row Gus asks about, left to right as on the rock: while he asks, and while Milo climbs up. */
export function holdButtons(climb: ClimbState): HoldButton[] | null {
  if (climb.phase !== "choose" && climb.phase !== "climbing") return null;
  const row = climb.rows[climb.row];
  if (!row) return null;
  const hint = climbHint(climb);
  return row.letters.map((letter, column) => ({
    column,
    letter,
    hint: hint === column,
    picked: climb.phase === "climbing" && column === row.answer,
    ready: climb.phase === "choose",
  }));
}

/** A letter of the climb in the strip over it: climbed, the one to find next, or just there. */
export interface StripLetter {
  letter: string;
  state: "done" | "next" | "plain";
}

/** The climb's letters in order: with the next one lit and the climbed ones marked in the first round, plain in the second, gone after. */
export function climbStrip(climb: ClimbState): StripLetter[] | null {
  if (climb.cue === 0 || climb.phase === "done") return null;
  const letters = climb.rows.map((row) => row.letters[row.answer]);
  if (climb.cue === 1) return letters.map((letter) => ({ letter, state: "plain" }));
  return letters.map((letter, i) => ({ letter, state: i < climb.row ? "done" : i === climb.row ? "next" : "plain" }));
}

/** A lamb as counted on screen: its bell, and whether it is home. */
export interface LambToken {
  bell: Bell;
  home: boolean;
}

/** The pens' bells in the order they are counted. */
const BELLS: readonly Bell[] = HERD_FIELD.pens.map((pen) => pen.bell);

/** One token for each lamb, bell by bell, the lambs home first, so the count fills from the left. */
export function lambTokens(herd: HerdState): LambToken[] {
  const tokens: LambToken[] = [];
  for (const bell of BELLS) {
    const mine = herd.lambs.filter((lamb) => lamb.bell === bell);
    const home = mine.filter((lamb) => lamb.mode === "penned").length;
    for (let i = 0; i < mine.length; i++) tokens.push({ bell, home: i < home });
  }
  return tokens;
}

export type RoundAction = "next" | "again" | "stop" | "back";

export interface RoundChoice {
  action: RoundAction;
  label: string;
}

/** The first name of the friend who plays a game. */
function hostName(id: ActionGameId): string {
  const host = worldOfNpc(ACTIVITY_HOSTS[id]).npcs.find((npc) => npc.id === ACTIVITY_HOSTS[id]);
  return host ? host.name.split(" ")[0] : "your friend";
}

/**
 * What a child can choose once a round is over: none while it is still going,
 * Skye's flight home included. A round finished on the way home still counts,
 * so its choices come up like any other's.
 */
export function roundChoices(session: Pick<ActivitySession, "id" | "status">): RoundChoice[] {
  switch (session.status) {
    case "playing":
      return [];
    case "round-complete":
      return [
        { action: "next", label: "Next round" },
        { action: "stop", label: "Stop for now" },
      ];
    case "again":
      return [
        { action: "again", label: "Try again" },
        { action: "stop", label: "Stop for now" },
      ];
    case "finished":
      return [{ action: "back", label: `Back to ${hostName(session.id)}` }];
  }
}

/**
 * Everything the overlay shows while an action game is on, in one piece. It
 * comes out the same, word for word, from one frame to the next while nothing
 * on screen changes, however far the sleds slide, Skye flies or the karts
 * drive, so the overlay can be redrawn only when it does.
 */
export interface ActivityView {
  id: ActionGameId;
  round: number;
  rounds: number;
  status: ActivitySession["status"];
  /** Skye is flying Milo home after the child asked to stop. */
  leaving: boolean;
  card: CallCard | null;
  holds: HoldButton[] | null;
  /** The row of the rock the letter buttons are for, so they can wear its colour. */
  holdRow: number;
  strip: StripLetter[] | null;
  lambs: LambToken[] | null;
  task: TaskCard | null;
  answers: AnswerButton[] | null;
  /** The buttons of the garden's standing games; nothing for the others. */
  pad?: GardenPad;
  race: RaceCard | null;
  tally: Tally | null;
  choices: RoundChoice[];
}

export function activityView(session: ActivitySession, voice: boolean): ActivityView {
  const { game } = session;
  return {
    id: session.id,
    round: session.round,
    rounds: MINIGAMES[session.id].rounds,
    status: session.status,
    leaving: session.leaving,
    card: callCard(game, voice),
    holds: game.id === "climbing" ? holdButtons(game.state) : null,
    holdRow: game.id === "climbing" ? game.state.row : 0,
    strip: game.id === "climbing" ? climbStrip(game.state) : null,
    lambs: game.id === "herding" ? lambTokens(game.state) : null,
    task: taskCard(game),
    answers: game.id === "skittles" ? answerButtons(game.state) : gardenAnswers(game),
    pad: gardenPad(game) ?? undefined,
    race: game.id === "laps" ? raceCard(game.state) : null,
    tally: tally(game),
    choices: roundChoices(session),
  };
}

/**
 * Whether the friend's words go down by the buttons at the foot of the
 * screen, rather than under the game's name plate, where they would hide
 * what they ask about: on the climb, the row of holds Gus asks about, in
 * the middle of the picture; at Sum Gates, the number boards over Ozzie's
 * gates, which hang a little above the chase camera and so, all the way up
 * to a row, are seen just under the plate.
 */
export function talkByButtons(id: ActionGameId): boolean {
  return id === "climbing" || id === "gates";
}

/**
 * The buttons that steer or drive the game on a touch screen right now: the
 * game's own while a round is played; none once it is over or while Skye
 * flies Milo home, and none while Arlo's answers are there to be pressed, as
 * the kart stands still while he asks.
 */
export function padNow(view: Pick<ActivityView, "id" | "status" | "leaving" | "answers">): PadKind | null {
  if (view.status !== "playing" || view.leaving || view.answers) return null;
  return padKind(view.id);
}
