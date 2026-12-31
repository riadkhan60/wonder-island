/**
 * What the screen shows while an action game is on: how it is steered or
 * driven, the call to follow with an arrow while one is wanted, the letters on
 * the climb's buttons, the alphabet over the climb, the lambs counted in, the
 * task of a driving game with the answers to press, the race's laps and
 * places, the levers of the town's machines and the planks for its ditches,
 * what is done so far, and the choices once a round is over. Plain rules, no
 * drawing: the overlay draws them.
 */
import { angleDelta } from "@/game/core/math";
import { climbAskLine, flightCallLine, herdAskLine, jumpAskLine, parcelAskLine, raceCallLine, skittleAskLine, wantGoesUp } from "@/game/logic/actionWords";
import { climbHint, type ClimbState } from "@/game/logic/abcClimb";
import { ACTIVITY_HOSTS, FLIGHT_COURSE, HERD_FIELD, roundCount, type ActivityEvent, type ActivityGame, type ActivityPress, type RoundCount } from "@/game/logic/activities";
import { BRIDGING, bridgeGuide, plankLook, type BridgeState } from "@/game/logic/bridgeBuilder";
import { CANYON_POST } from "@/game/logic/canyonDriving";
import { CITY_CUP } from "@/game/logic/cityDriving";
import { stackGlow, stopCount, type StackState } from "@/game/logic/craneStack";
import { digGlow, digGuide, scoopWould, type DigState } from "@/game/logic/diggerDig";
import type { VehicleKind } from "@/game/logic/vehicles";
import { flightCue, upcomingSite, wayShown } from "@/game/logic/eagleFlight";
import { hoverGlow } from "@/game/logic/hoverCup";
import { choiceLook, SKITTLES, skittlesGlow, type SkittlesState } from "@/game/logic/kartSkittles";
import type { Bell, HerdState } from "@/game/logic/lambRoundUp";
import { cupGlow, type CupState } from "@/game/logic/lapRace";
import { regattaGlow } from "@/game/logic/regatta";
import { forkShown } from "@/game/logic/sledRace";
import { JUMP, padLabel } from "@/game/logic/longJump";
import { MINIGAMES } from "@/game/logic/minigames";
import { postGuide } from "@/game/logic/parcelPost";
import { pipeLever, type PipeState } from "@/game/logic/pipeTunnels";
import { rollGlow, type RollState } from "@/game/logic/rampRoll";
import { TOWN_BRIDGE, TOWN_DIG } from "@/game/logic/townSite";
import { weighGlow, type WeighState } from "@/game/logic/weighbridge";
import type { ActivitySession, PlayAction } from "@/game/state/gameStore";
import type { ShotRuntime } from "@/game/state/runtime";
import type { ActionGameId, NpcId } from "@/game/world/types";
import { worldOfNpc } from "@/game/world/worlds";
import { cardPicture, type CardPicture } from "./cardPicture";
import { engineRace, leverGlow, pressPad, railwayKeys, railwayTask, type LeverKind, type PressPad } from "./railwayPad";
import { chartView, harbourTask, harbourWay, quayKeys, quayPad, regattaCard, type ChartView, type QuayPad } from "./harbourPad";
import { gardenAnswers, gardenPad, gardenTask, type GardenPad } from "./gardenPad";
import { cityPad, cityTask, cupCard, hoverKeys, type CityPad } from "./cityPad";
import { castleKeys, castleTask, castleView, gallopCard, ponyWay, type CastleView } from "./castlePad";
import { airfieldCall, airfieldGlow, airfieldKeys, airfieldPad, airfieldRace, airfieldTask, lowView, type LowView } from "./airfieldPad";
import { fairCall, fairPad, fairPedal, fairRace, fairTask, type FairPad } from "./funfairPad";

/**
 * Two big arrows across the bottom, two stacked on one side, three letter
 * buttons, or the joystick as usual; in a kart, the wheel on one side and
 * the pedals on the other, and at the Long Jump, where the kart is stopped
 * for the child, the wheel to pick a start line and the go pedal alone. In
 * the town: the digger's wheel and pedals with Scoop beside them, and the
 * levers of the crane, the scale, the ramp and the pipe yard. Bridge Builder
 * is driven like a kart. In the railway: the levers of the steam engine and,
 * beside the line, big buttons. On Shimmer's back, the joystick and two
 * buttons to go up and down; at the garden's other games, the buttons
 * gardenPad.ts gives. In the city: the hover racer's wheel, with Go, Back and
 * Hop, and at its other games the buttons cityPad.ts gives. On Domino's back,
 * the wheel, Whoa, Go and Jump; at the castle's games of words, the buttons
 * castlePad.ts gives. In the plane, the wheel, Up, Down and Loop; where she
 * is flown low over a map, the joystick and one big button; and at the fair's
 * and the airfield's games played standing, what there is to pick from (see
 * funfairPad.ts and airfieldPad.ts).
 */
export type PadKind = "steer-x" | "steer-y" | "holds" | "walk" | "drive" | "aim" | "dig" | "crane" | "scale" | "ramp" | "pipes" | "train" | "press" | "quay" | "wings" | "garden" | "hover" | "city" | "pony" | "castle" | "fair" | "plane" | "low";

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
    case "bridging":
      return "drive";
    case "jumps":
      return "aim";
    case "digging":
      return "dig";
    case "stacking":
      return "crane";
    case "weighing":
      return "scale";
    case "rolling":
      return "ramp";
    case "piping":
      return "pipes";
    case "steaming":
    case "stopping":
      return "train";
    case "coupling":
    case "shunting":
    case "chiming":
    case "routing":
      return "press";
    case "sailing":
    case "charting":
      return "drive";
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return "quay";
    case "skimming":
      return "wings";
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return "garden";
    case "hovering":
      return "hover";
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return "city";
    case "galloping":
    case "reading":
      return "pony";
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return "castle";
    case "marbling":
      return "drive";
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
    case "landing":
    case "balancing":
      return "fair";
    case "zooming":
      return "plane";
    case "drawing":
    case "posting":
    case "spotting":
      return "low";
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

/** A fresh copy of the kart's keys, so that whoever is handed the card may change it. */
const drivingKeys = (): KeyHint[] => DRIVING_KEYS.map((hint) => ({ keys: [...hint.keys], what: hint.what }));

/**
 * The keys that steer or drive a game, on the card shown with a keyboard.
 * Among the lambs the usual keys do. The town's machines are worked with the
 * arrows and Space, and each card names just the keys its game takes.
 */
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
    case "bridging":
      return drivingKeys();
    case "jumps":
      return [
        { keys: ["←", "→"], what: "Pick a start line" },
        { keys: ["↑"], what: "Zoom off!" },
      ];
    case "digging":
      return [...drivingKeys(), { keys: ["Space"], what: "Scoop" }];
    case "stacking":
      return [
        { keys: ["←", "→"], what: "Swing" },
        { keys: ["↓", "Space"], what: "Lower" },
      ];
    case "weighing":
      return [
        { keys: ["↑"], what: "Add a brick" },
        { keys: ["↓"], what: "Take one off" },
      ];
    case "rolling":
      return [
        { keys: ["↑"], what: "Higher" },
        { keys: ["↓"], what: "Lower" },
        { keys: ["Space"], what: "Let go" },
      ];
    case "piping":
      return [
        { keys: ["←", "↑", "↓", "→"], what: "Pick a pipe" },
        { keys: ["Space"], what: "Turn it" },
      ];
    case "steaming":
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
      return railwayKeys(id);
    case "marbling":
      return drivingKeys();
    case "sailing":
    case "charting":
      return DRIVING_KEYS.map((hint) => ({ keys: [...hint.keys], what: hint.what }));
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return quayKeys(id);
    case "skimming":
      return wingsHints(null);
    // Their keys are on their buttons, and on a card for what has no button (see gardenPad.ts).
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return [];
    case "hovering":
      return hoverKeys(null);
    // As in the garden (see cityPad.ts).
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return [];
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return castleKeys(id);
    // And the fair's (see funfairPad.ts).
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return [];
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing":
      return airfieldKeys(id);
  }
}

/**
 * The card of keys while Milo drives his kart about between the games: the
 * same keys as in the driving games and, while E is the way out, that too.
 * While E does something else from the seat, the prompt for that says so.
 * The digger has the keys of Digger Dig, with Scoop.
 */
export function freeDriveHints(action: PlayAction | null, vehicle?: VehicleKind): KeyHint[] {
  const card = keyHints(vehicle === "digger" ? "digging" : "laps");
  return action === "kart-out" ? [...card, { keys: ["E"], what: "Hop out" }] : card;
}

/** A kart's pedals on screen: the go pedal, and the brake, which backs the kart up once it has stopped. */
export type Pedal = "brake" | "go";

/**
 * The pedals under the right thumb: the brake and then the go pedal, left to
 * right as a driver's feet find them, or the go pedal alone at the Long Jump.
 * The wheel under the other thumb is the two steering buttons. The digger has
 * a kart's pedals; the town's other machines have levers and no pedals.
 */
export function pedalsFor(kind: PadKind): Pedal[] {
  switch (kind) {
    case "drive":
    case "dig":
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
      const shown = forkShown(race);
      return { who: ACTIVITY_HOSTS.racing, word: raceCallLine(side), arrow: race.cue >= 1 || shown || !voice ? side : null, glow: race.cue >= 2 || shown };
    }
    case "flying": {
      const flight = game.state;
      if (flight.phase !== "loop") return null;
      const up = upcomingSite(flight, FLIGHT_COURSE);
      if (!up || flight.calledPass < up.pass) return null;
      const want = flight.wants[up.index];
      // Whoever has let her hover for a while is shown the way as in the first round.
      const cue = wayShown(flight, up.pass) ? 2 : flightCue(flight.round, flight.misses[up.index]);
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
      return fairCall(game) ?? airfieldCall(game);
  }
}

/**
 * What to do in a driving game, kept up on a card while it is to be done:
 * whose game it is, the sum to work out written big, and what to do in words.
 * A parcel's house is named in words and never by the letters on its roof,
 * and in the last round only the turn that leads to it is given. In the town
 * the card keeps up what a friend's first words told, which the next thing
 * said would otherwise wipe away: the scoops a truck takes, how wide a ditch
 * was measured, the load to match, the notch the ramp is set at.
 */
export interface TaskCard {
  who: NpcId;
  words: string | null;
  sum: string | null;
  /**
   * Whether an arrow on the card points the way to go: on Humphrey's, once a
   * parcel's house has been hard to find, on Digby's while the way to the
   * sand pile or the truck is lit, and on Hazel's once the digger has been a
   * long while on its way to a ditch.
   */
  way: boolean;
}

/**
 * The way the arrow on a game's card points, as a heading over the ground,
 * or nothing while the card has no arrow. Humphrey's leads round the walls
 * to the parcel's house, and Hazel's round the fences of the new road to the
 * ditch, or over it; Digby's points straight at the sand pile or the truck
 * that is lit, which the digger may well have its back to; and in Puffin
 * Harbour it points to the next buoy, or to a square on the chart that has
 * been hard to find.
 */
export function wayGuide(game: ActivityGame): { yaw: number } | null {
  if (game.id === "parcels") return postGuide(game.state, CANYON_POST);
  if (game.id === "digging") return digGuide(game.state, TOWN_DIG);
  if (game.id === "bridging") return bridgeGuide(game.state, TOWN_BRIDGE);
  const sea = harbourWay(game) ?? ponyWay(game);
  return sea === null ? null : { yaw: sea };
}

export function taskCard(game: ActivityGame): TaskCard | null {
  switch (game.id) {
    case "herding": {
      // From the first moment of a round, while the picture shows where the lambs are.
      const { phase, open } = game.state;
      return phase === "ready" || phase === "herd" ? { who: ACTIVITY_HOSTS.herding, words: herdAskLine(open), sum: null, way: false } : null;
    }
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
      return state.phase === "drive" && state.said ? { who: ACTIVITY_HOSTS.parcels, words: parcelAskLine(state.clue, true), sum: null, way: wayGuide(game) !== null } : null;
    }
    case "skittles": {
      const { state } = game;
      if (state.phase === "go" && state.said) return { who: ACTIVITY_HOSTS.skittles, words: "Knock them down!", sum: null, way: false };
      if (!state.sum || (state.phase !== "ask" && state.phase !== "pause")) return null;
      const { about } = SKITTLES.rounds[state.round - 1];
      return { who: ACTIVITY_HOSTS.skittles, words: skittleAskLine(state.pins.length - state.sum.answer, about), sum: state.sum.text, way: false };
    }
    case "digging": {
      // The truck's number stays as the scoops go in: the boxes on the truck show how many are in. A full truck driving away has no card.
      const { state } = game;
      if (!state.said || state.phase !== "dig" || state.truck.leaving !== null) return null;
      const { boxes, already } = state.truck;
      const sum = already > 0 ? `${already} + ? = ${boxes}` : `${boxes} scoop${boxes === 1 ? "" : "s"}`;
      // While the way is lit the arrow comes too: the light is only seen with the digger turned towards it.
      return { who: ACTIVITY_HOSTS.digging, words: "Fill the truck!", sum, way: wayGuide(game) !== null };
    }
    case "stacking": {
      const { state } = game;
      return state.said && state.phase === "build" ? { who: ACTIVITY_HOSTS.stacking, words: "Build what is in the picture!", sum: null, way: false } : null;
    }
    case "bridging": {
      // What Hazel has measured: the whole ditch, or what is left of it after a first plank. On the way to a ditch there is a card only once the way is shown.
      const { state } = game;
      const ditch = state.ditches[state.at];
      const gap = ditch.laid.reduce((left, length) => left - length, ditch.width);
      if (wayGuide(game)) return { who: ACTIVITY_HOSTS.bridging, words: gap > 0 ? "Drive to the ditch!" : "Drive across the bridge!", sum: null, way: true };
      if (state.phase !== "measure" && state.phase !== "choose") return null;
      const steps = `${gap} step${gap === 1 ? "" : "s"}`;
      return { who: ACTIVITY_HOSTS.bridging, words: null, sum: ditch.laid.length === 0 ? `${steps} wide` : `${gap} more step${gap === 1 ? "" : "s"}`, way: false };
    }
    case "weighing": {
      // Mabel's load as it looks on her plate. A sack never tells its weight; a big block's is told, for the ask that told it is soon gone.
      const { state } = game;
      if (!state.said || state.phase !== "load") return null;
      const who = ACTIVITY_HOSTS.weighing;
      if (state.show === "sack") return { who, words: "Make it level!", sum: "1 sack", way: false };
      if (state.show === "blocks") return { who, words: "A big block weighs 2 bricks", sum: `${state.count} big block${state.count === 1 ? "" : "s"}`, way: false };
      return { who, words: "Make it level!", sum: `${state.count} brick${state.count === 1 ? "" : "s"}`, way: false };
    }
    case "rolling": {
      // The notch the ramp is set at is written big: the numbers on the ramp itself are small on a phone.
      const { state } = game;
      if (!state.said || state.phase === "finish" || state.phase === "done") return null;
      return { who: ACTIVITY_HOSTS.rolling, words: "Roll it into the yellow cart!", sum: `Notch ${state.notch}`, way: false };
    }
    case "piping": {
      const { state } = game;
      return state.said && state.phase === "turn" ? { who: ACTIVITY_HOSTS.piping, words: "Bring water to the fountain!", sum: null, way: false } : null;
    }
    default:
      return railwayTask(game) ?? harbourTask(game) ?? gardenTask(game) ?? cityTask(game) ?? castleTask(game) ?? fairTask(game) ?? airfieldTask(game);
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

/** The lap Milo is on, of the round's laps; once he is over the line, that he has finished, whatever his place. */
export function lapLine(race: RaceCard): string {
  return race.home ? "Finished!" : `Lap ${race.lap} of ${race.laps}`;
}

/**
 * One of the big buttons that work a town machine: what it presses in the
 * game, its name, the picture on it, whether it glows as the one to press
 * when a child needs the help, and whether a press would be taken just now.
 * A button that would do nothing rests: a lever while its machine is still
 * moving, the crane's swing at the end of its reach.
 */
export interface LeverButton {
  press: ActivityPress;
  label: string;
  icon: "left" | "right" | "up" | "down" | "go" | "scoop";
  glow: boolean;
  ready: boolean;
}

/** A machine's levers in the order they are named, with their names; the picture on each is its press. */
const LEVERS = {
  stacking: [
    ["left", "Swing left"],
    ["right", "Swing right"],
    ["down", "Lower"],
  ],
  weighing: [
    ["up", "Add a brick"],
    ["down", "Take one off"],
  ],
  rolling: [
    ["up", "Higher"],
    ["down", "Lower"],
    ["go", "Let go"],
  ],
  piping: [
    ["left", "Left"],
    ["right", "Right"],
    ["up", "Up"],
    ["down", "Down"],
    ["go", "Turn it"],
  ],
  digging: [["scoop", "Scoop"]],
} as const satisfies Record<string, readonly (readonly [ActivityPress, string])[]>;

/** Whether the crane would take a lever: not while the hook is moving, nor a swing past either end of its reach. */
function craneTakes(state: StackState, press: ActivityPress): boolean {
  if (state.phase !== "build" || state.right >= state.need || state.played < state.hook.busy) return false;
  if (press === "left") return state.hook.stop > 0;
  return press === "right" ? state.hook.stop < stopCount(state) - 1 : true;
}

/** Whether the scale would take a button: not while the beam swings, rests level or the round is over. */
const scaleTakes = (state: WeighState): boolean => state.phase === "load" && state.played >= state.busy;

/** Whether the ramp would take a button: only while the barrel waits at the top. */
const rampTakes = (state: RollState): boolean => state.phase === "set";

/** Whether the pipe yard would take a button: an arrow that stays on the yard, or a turn of a pipe that is not turning already. */
function pipesTake(state: PipeState, press: ActivityPress): boolean {
  if (state.phase !== "turn") return false;
  const { across, down, tiles } = state.board;
  const col = state.cursor % across;
  const row = Math.floor(state.cursor / across);
  switch (press) {
    case "left":
      return col > 0;
    case "right":
      return col < across - 1;
    case "up":
      return row > 0;
    case "down":
      return row < down - 1;
    default:
      return tiles[state.cursor].kind !== "blank" && state.played >= state.busy;
  }
}

/**
 * Whether the digger would take Scoop: wherever it stands, for a press away
 * from the pile and the truck is answered with where to go, and two of those
 * light the way; only not while the bucket is moving, or the round is over.
 */
const diggerTakes = (state: DigState): boolean => state.phase === "dig" && (state.bucket === "empty" || state.bucket === "full");

/**
 * The lever buttons of a town machine, or null in a game that has none. One
 * glows while the game's own light is on: the scale's and the ramp's as
 * their rules say, the crane's and the pipe yard's the one that leads to the
 * lit block or pipe, and Scoop once the digger has followed the light to
 * where a press would work.
 */
export function leverButtons(game: ActivityGame): LeverButton[] | null {
  const made = (names: readonly (readonly [ActivityPress, string])[], lit: ActivityPress | null, takes: (press: ActivityPress) => boolean): LeverButton[] =>
    names.map(([press, label]) => ({ press, label, icon: press, glow: press === lit, ready: takes(press) }));
  switch (game.id) {
    case "stacking":
      return made(LEVERS.stacking, stackGlow(game.state), (press) => craneTakes(game.state, press));
    case "weighing":
      return made(LEVERS.weighing, game.state.phase === "load" ? weighGlow(game.state) : null, () => scaleTakes(game.state));
    case "rolling":
      return made(LEVERS.rolling, rollGlow(game.state), () => rampTakes(game.state));
    case "piping":
      return made(LEVERS.piping, pipeLever(game.state), (press) => pipesTake(game.state, press));
    case "digging": {
      const lit = digGlow(game.state) !== null && scoopWould(game.state, TOWN_DIG) !== null;
      return made(LEVERS.digging, lit ? "scoop" : null, () => diggerTakes(game.state));
    }
    default:
      return null;
  }
}

/**
 * One of Hazel's planks on a button: how many steps long it is, whether its
 * length is written on it or only its notches are there to count, whether it
 * is lit up to help or set aside once tried, and whether it can be pressed.
 */
export interface PlankButton {
  length: number;
  numbered: boolean;
  look: "plain" | "glow" | "tried";
  ready: boolean;
}

/** Hazel's planks, in the order they lie, while she offers them; none while the digger drives, she measures or a plank goes down. */
export function plankButtons(bridge: BridgeState): PlankButton[] | null {
  if (bridge.phase !== "choose" || bridge.choices.length === 0) return null;
  const numbered = BRIDGING.rounds[bridge.round - 1].numbers;
  return bridge.choices.map((length) => {
    const look = plankLook(bridge, length);
    return { length, numbered, look, ready: look !== "tried" };
  });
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
      // The Ring Race leaves him in Buttercup, high over the sea: no way back to anybody, but a whole sky to fly on in.
      return [{ action: "back", label: session.id === "zooming" ? "Fly on!" : `Back to ${hostName(session.id)}` }];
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
  /** What is asked for, drawn on that card, where neither the scene nor a number shows it already. */
  picture?: CardPicture;
  answers: AnswerButton[] | null;
  /** The buttons of the garden's standing games; nothing for the others. */
  pad?: GardenPad;
  /** And those of the city's; and which of the hover racer's glows, to help. */
  city?: CityPad;
  hover?: "hop" | "go" | "back";
  /** And whether Hop has been pressed for the canal ahead, and is kept until he is there. */
  kept?: boolean;
  /** The buttons and the card of the castle's games; nothing for the others. */
  castle?: CastleView;
  /** And those of the fair's, and of the two at the airfield that are played standing. */
  fair?: FairPad;
  /** Which of the plane's buttons glows in the Ring Race, to help. */
  plane?: Arrow;
  /** The big button and the card of a game flown low over a map; nothing for the others. */
  low?: LowView;
  race: RaceCard | null;
  tally: RoundCount | null;
  /** The pedal that glows in the kart, to help. */
  pedal?: Pedal;
  /** The buttons that work a town machine, and Scoop in the digger. */
  levers: LeverButton[] | null;
  /** Hazel's planks, while she offers them. */
  planks: PlankButton[] | null;
  /** The buttons of a railway game played beside the line, and the lever that glows in the cab. */
  presses?: PressPad;
  lever?: LeverKind;
  /** The buttons of a game on Puffin Harbour's quay, and Sylvie's chart. */
  quay: QuayPad | null;
  chart: ChartView | null;
  choices: RoundChoice[];
}

/** Before the digger has been driven anywhere, Go glows: the first thing there is to press. */
const goFirst = (game: ActivityGame): Pedal | undefined =>
  game.id === "bridging" && game.state.phase === "drive" && Math.hypot(game.state.kart.x - TOWN_BRIDGE.start.x, game.state.kart.z - TOWN_BRIDGE.start.z) < 0.5 ? "go" : undefined;

export function activityView(session: ActivitySession, voice: boolean): ActivityView {
  const { game } = session;
  const task = taskCard(game);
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
    task,
    picture: (task && cardPicture(game)) ?? undefined,
    answers: game.id === "skittles" ? answerButtons(game.state) : gardenAnswers(game),
    pad: gardenPad(game) ?? undefined,
    city: cityPad(game) ?? undefined,
    hover: (game.id === "hovering" && hoverGlow(game.state, CITY_CUP)) || undefined,
    castle: castleView(game, voice) ?? undefined,
    fair: fairPad(game) ?? airfieldPad(game) ?? undefined,
    plane: airfieldGlow(game),
    low: lowView(game) ?? undefined,
    kept: (game.id === "hovering" && game.state.milo.racer.waits) || undefined,
    race:
      game.id === "laps"
        ? raceCard(game.state)
        : game.id === "sailing"
          ? regattaCard(game.state)
          : game.id === "hovering"
            ? cupCard(game.state)
            : game.id === "galloping"
              ? gallopCard(game.state)
              : (engineRace(game) ?? fairRace(game) ?? airfieldRace(game)),
    // In Photo Flight the album on the card shows how many there are.
    tally: game.id === "galloping" || game.id === "spotting" ? null : roundCount(game),
    pedal: (game.id === "laps" && cupGlow(game.state)) || (game.id === "sailing" && regattaGlow(game.state)) || (game.id === "skittles" && skittlesGlow(game.state)) || fairPedal(game) || goFirst(game),
    levers: leverButtons(game),
    planks: game.id === "bridging" ? plankButtons(game.state) : null,
    presses: pressPad(game) ?? undefined,
    lever: leverGlow(game) ?? undefined,
    quay: quayPad(game),
    chart: chartView(game),
    choices: roundChoices(session),
  };
}

/**
 * Whether the friend's words go down by the buttons at the foot of the
 * screen, rather than under the game's name plate, where they would hide
 * what they ask about: on the climb, the row of holds Gus asks about, in
 * the middle of the picture; at Sum Gates, the number boards over Ozzie's
 * gates, which hang a little above the chase camera and so, all the way up
 * to a row, are seen just under the plate; and in the harbour's boat, the
 * number over the next buoy and the squares ahead.
 */
export function talkByButtons(id: ActionGameId): boolean {
  return id === "climbing" || id === "gates" || id === "sailing" || id === "charting";
}

/** Whether what is said only says again what the friend's card shows: which buoy is next in the regatta. Where there is no room for both, the card is enough. */
export const onTheCard = ({ game, event }: ActivityEvent): boolean => game === "sailing" && (event.type === "go" || event.type === "buoy");

const BESIDE: ReadonlySet<ActionGameId> = new Set(["putting", "tossing", "wheeling", "tiling", "drawing", "posting", "spotting", "landing"] as const);

/**
 * Whether a game is seen at the right of a screen that is wider than high (see
 * `rooms.ts` of Lantern Fair), with all there is to read in a column at its
 * left, so that nothing lies over it.
 */
export function standsBeside(id: ActionGameId): boolean {
  return BESIDE.has(id);
}

/** Where something out in the world is counted, compared or measured while a friend asks: nothing may lie over any of it. The lambs are counted in, too, and run about before Milo, just where a card under the plate would be. */
const COUNTED: ReadonlySet<ActionGameId> = new Set(["herding", "skittles", "paying", "sharing", "mooring", "tallying", "planting", "doubling", "slicing", "mirroring"]);

/**
 * Whether a game keeps the friend's card and words out of the picture as the
 * benches of Cogwheel City do (see `stage.ts` there): in a column at the left
 * of a wide screen, or under the plate of a phone held upright.
 */
export function wordsAtTheSide(view: ActivityView): boolean {
  return view.city != null || COUNTED.has(view.id);
}

/**
 * The buttons that steer or drive the game on a touch screen right now: the
 * game's own while a round is played; none once it is over or while Skye
 * flies Milo home, and none while Arlo's answers or Hazel's planks are there
 * to be pressed, as the kart or the digger stands still meanwhile.
 */
export function padNow(view: Pick<ActivityView, "id" | "status" | "leaving" | "answers" | "planks">): PadKind | null {
  if (view.status !== "playing" || view.leaving || view.answers || view.planks) return null;
  return padKind(view.id);
}
