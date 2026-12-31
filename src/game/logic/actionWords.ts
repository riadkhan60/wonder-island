/**
 * What the friends of the action games say as their games go. On the
 * mountain: Yuki calling left or right down the sled run, Skye asking which
 * way to fly, Gus asking for the next letter, Lola counting her lambs in. In
 * the canyon: Zola counting the laps, Ozzie and Daisy asking their sums, Roxy
 * calling for a pad to land on, Humphrey naming the house for a parcel, Arlo
 * asking about his skittles. In the town: Digby counting each scoop into his
 * trucks, Nell showing the picture to build, Hazel measuring her ditches,
 * Mabel weighing her loads, Sprout sending barrels to the cart, and Wilf
 * asking for his pipes to be joined. The friends of the railway have a file of
 * their own, `railwayWords.ts`, the harbour's friends have theirs in
 * `harbourWords.ts`, the garden's in `gardenGameWords.ts`, Lantern Fair's in
 * `fairWords.ts` and the airfield's in `airfieldWords.ts`. The same words are
 * shown on screen and read aloud, so a child who has the voice turned off
 * misses nothing.
 *
 * Nothing here ever says a child got it wrong: a miss is met with the way it
 * should have gone, or with which way to look, and a chance to try again.
 */
import type { ActionGameId } from "@/game/world/types";
import type { ClimbState } from "./abcClimb";
import { FLIGHT_COURSE, type ActivityEvent, type ActivityGame } from "./activities";
import { airfieldStands, airfieldWords } from "./airfieldWords";
import { BRIDGING } from "./bridgeBuilder";
import { CANYON_POST } from "./canyonDriving";
import { cityStands, cityWords } from "./cityWords";
import { STACKING } from "./craneStack";
import { racerName } from "./cupField";
import { DIGGING, digGlow } from "./diggerDig";
import { fairWords } from "./fairWords";
import type { SkyKind, Want } from "./eagleFlight";
import { harbourWords } from "./harbourWords";
import { SKITTLES, choiceLook, skittlesGlow } from "./kartSkittles";
import type { Bell } from "./lambRoundUp";
import { gardenWords } from "./gardenGameWords";
import { castleStands, castleWords } from "./castleWords";
import { READY_WORDS, type Help } from "./lapRace";
import { JUMP, padLabel } from "./longJump";
import { numberWord } from "./narration";
import { PARCELS, houseLook, postGuide, type Clue, type Turn } from "./parcelPost";
import { PARKING, bayLook } from "./parkIt";
import { railwayWords } from "./railwayWords";
import { MARMOTS, type Side } from "./sledRace";
import { GATES, gateLook } from "./sumGates";
import type { Sum } from "./sums";
import type { LoadShow } from "./weighbridge";

/**
 * The feel of a line: a call to act on, a start, a cheer for a thing done
 * well, a kind "not that one", a number counted, a big hooray, or a helping
 * hand held out.
 */
export type WordsTone = "call" | "go" | "good" | "oops" | "count" | "cheer" | "help";

export interface ActionWords {
  /** As it is written on the screen. */
  line: string;
  /** As it is read aloud, where that is not simply what is written: a sum written in signs is said in words. */
  say?: string;
  /** What a child who goes quiet after it is told, where that is something else. */
  again?: string;
  tone: WordsTone;
}

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Yuki's call for a fork. */
export function raceCallLine(side: Side): string {
  return `${capitalised(side)}!`;
}

/** True for the ways that go up: through the high hoop, or over. */
export function wantGoesUp(want: Want): boolean {
  return want === "high" || want === "over";
}

/** Skye's call for a place: the way she would like to go, and what she would like to go through, over or under. */
export function flightCallLine(kind: SkyKind, want: Want): string {
  if (kind === "hoops") return `Through the ${want === "high" ? "high" : "low"} hoop!`;
  return `${wantGoesUp(want) ? "Over" : "Under"} the ${kind}!`;
}

/** The letter on the hold Milo should reach for on `row`. */
function letterOf(climb: ClimbState, row: number): string {
  const { letters, answer } = climb.rows[row];
  return letters[answer];
}

/**
 * Gus's question for the row Milo is reaching for: the letter itself while
 * the alphabet is lit up to help, and later the letter it comes after.
 */
export function climbAskLine(climb: ClimbState): string {
  const letter = letterOf(climb, climb.row);
  if (climb.cue >= 2) return `Find ${letter}!`;
  if (climb.row === 0) return `Start with ${letter}!`;
  return `What comes after ${letterOf(climb, climb.row - 1)}?`;
}

const bellWord = (bell: Bell) => bell;

/**
 * What is said when a round is to be played again: a cheer for the ride, and
 * the question the two buttons under it answer ("Try again", "Stop for now").
 * Nothing about how it went: the round itself is the help, said again.
 */
const AGAIN: Record<ActionGameId, string> = {
  racing: "What a ride! Shall we race again?",
  flying: "What a flight! Shall we fly again?",
  climbing: "What a climb! Shall we climb again?",
  herding: "What fun! Shall we play again?",
  laps: "What a race! Shall we race again?",
  gates: "What a drive! Shall we drive again?",
  jumps: "What a jump! Shall we jump again?",
  parcels: "What a round! Shall we go again?",
  parking: "Neat parking! Shall we park again?",
  skittles: "What a roll! Shall we bowl again?",
  digging: "What digging! Shall we dig again?",
  stacking: "What a tower! Shall we build again?",
  bridging: "What bridges! Shall we cross again?",
  weighing: "Just the same! Shall we weigh again?",
  rolling: "What rolling! Shall we roll again?",
  piping: "What a splash! Shall we play again?",
  steaming: "What a drive! Shall we race again?",
  coupling: "What a train! Shall we play again?",
  stopping: "What stopping! Shall we drive again?",
  shunting: "What a yard! Shall we match again?",
  chiming: "What a clock! Shall we set it again?",
  routing: "What a plan! Shall we plan again?",
  sailing: "What a sail! Shall we race again?",
  charting: "What a voyage! Shall we sail again?",
  paying: "What a shop! Shall we play again?",
  sharing: "All fair! Shall we share again?",
  mooring: "All tied up! Shall we measure again?",
  tallying: "What a catch! Shall we count again?",
  skimming: "What flying! Shall we go again?",
  planting: "What a patch! Shall we plant again?",
  doubling: "It shines! Shall we double again?",
  mirroring: "Pretty wings! Shall we paint again?",
  slicing: "What a cake! Shall we bake again?",
  drumming: "What a beat! Shall we drum again?",
  hovering: "What gliding! Shall we race again?",
  coding: "What a robot! Shall we go again?",
  gearing: "Round they go! Shall we turn again?",
  wiring: "All lit up! Shall we play again?",
  beaming: "What a beam! Shall we shine again?",
  sifting: "What sorting! Shall we sort again?",
  galloping: "What a gallop! Shall we ride again?",
  reading: "What reading! Shall we read again?",
  spelling: "What spelling! Shall we hop again?",
  rhyming: "What rhymes! Shall we rhyme again?",
  telling: "What a story! Shall we weave again?",
  shelving: "All tidy! Shall we sort again?",
  marbling: "What a whoosh! Shall we race again?",
  coasting: "Over we go! Shall we build again?",
  putting: "What a putt! Shall we play again?",
  tossing: "What a toss! Shall we count again?",
  wheeling: "What a view! Shall we turn again?",
  tiling: "What a stage! Shall we tile again?",
  zooming: "What a race! Shall we fly again?",
  drawing: "What a picture! Shall we draw again?",
  posting: "All delivered! Shall we post again?",
  spotting: "What photos! Shall we look again?",
  landing: "All down! Shall we call them again?",
  balancing: "So level! Shall we load again?",
};

export function againWords(id: ActionGameId): ActionWords {
  return { line: AGAIN[id], tone: "cheer" };
}

/** The places of a race that are told of as he races: the three that stand on the podium. */
const PLACE_WORDS = ["first", "second", "third"] as const;

/** A place in a race, in short, as on a podium: 1st, 2nd, 3rd, 4th. */
export function placeWord(place: number): string {
  const ones = place % 10;
  const teen = Math.floor(place / 10) % 10 === 1;
  const end = teen ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
  return `${place}${end}`;
}

/** What Zola tells a child who gets no further round: each pedal by the word that is on it. */
const CUP_HELP: Readonly<Record<Help, string>> = {
  go: "Hold Go to drive on!",
  back: "Hold Brake to back up, then steer round!",
  arrows: "Follow the arrows round the road!",
};

/** A sum asked, as it is written and as it is read out; `then` is what to do with the answer. */
export function sumQuestion(sum: Sum, then = ""): { line: string; say: string } {
  return { line: `What is ${sum.text}?${then}`, say: `What is ${sum.say}?${then}` };
}

/** Which way to look from a number that is not the answer: at the bigger ones, or at the smaller. */
const sizeHint = (chosen: number, answer: number) => (answer > chosen ? "Try a bigger one!" : "Try a smaller one!");

/** What the pads of the Long Jump count in, as a word for so many of them. */
const LOTS: Readonly<Record<number, string>> = { 2: "twos", 5: "fives", 10: "tens" };

/** Roxy's call for a pad: its number, and where the pads count in more than ones, how many of those make it. */
export function jumpAskLine(label: number, by: number): string {
  return by === 1 ? `Land on pad ${label}!` : `Land on ${label}! How many ${LOTS[by] ?? `${by}s`}?`;
}

/** A turn on the compass, said. Half a turn comes to the same point either way round, so the way is left out. */
function turnWords(turn: Turn): string {
  if (turn.quarters === 2) return "a half turn";
  return `a ${turn.quarters === 1 ? "quarter" : "three-quarter"} turn ${turn.clockwise ? "clockwise" : "counterclockwise"}`;
}

/** Humphrey's words for a parcel: the house it is for, or in the last round the turn that leads to it. */
export function parcelAskLine(clue: Clue, first: boolean): string {
  if (clue.turn) return `Face ${clue.turn.from}, then ${turnWords(clue.turn)}!`;
  return first ? `A parcel for the ${clue.house} house!` : `Next, the ${clue.house} house!`;
}

/** Arlo's question about his skittles: one number is given (`part`, of those that fell or of those left), and the other asked for. */
export function skittleAskLine(part: number, about: "left" | "fell"): string {
  if (about === "left") return `${capitalised(numberWord(part))} fell. How many are left?`;
  if (part === 0) return "None are left. How many fell?";
  return `${capitalised(numberWord(part))} ${part === 1 ? "is" : "are"} left. How many fell?`;
}

/** Digby's words for a truck: how many scoops fill it, or, when it comes with sand in some boxes already, how many, and on to what to count. */
export function digAskLine(boxes: number, already: number): string {
  if (already === 0) return `Fill this truck with ${numberWord(boxes)} scoop${boxes === 1 ? "" : "s"}!`;
  return `${capitalised(numberWord(already))} box${already === 1 ? " has" : "es have"} sand. Count on to ${numberWord(boxes)}!`;
}

/** Hazel's question for the plank that fills a gap; once the planks have no numbers on them, their notches, one a step, are there to count. */
export function plankAskLine(gap: number, numbers: boolean): string {
  return `Which plank is ${gap} step${gap === 1 ? "" : "s"} long?${numbers ? "" : " Count the notches!"}`;
}

/** Mabel's words for a load, as it looks on her plate: bricks to count, a sack to weigh, or big blocks each as heavy as two bricks. */
export function weighAskLine(show: LoadShow, count: number): string {
  if (show === "sack") return "How heavy is this sack? Make it level!";
  if (show === "blocks") return `${capitalised(numberWord(count))} big blocks! Each weighs two bricks. Make it level!`;
  return count === 1 ? "Here is one brick. Make it level!" : `Here are ${numberWord(count)} bricks. Make it level!`;
}

/** Mabel's cheer for a load balanced: what the two sides weigh, said as her load looked. */
function levelLine(show: LoadShow, weight: number): string {
  if (show === "sack") return `Level! The sack weighs ${numberWord(weight)} bricks!`;
  if (show === "blocks") return `Level! ${capitalised(numberWord(weight / 2))} big blocks weigh ${numberWord(weight)} bricks!`;
  return `Level! ${capitalised(numberWord(weight))} and ${numberWord(weight)}, just the same!`;
}

/** What Lola's card says: how lambs are brought home and, once both pens are open, that each bell has a pen of its own colour. */
export function herdAskLine(open: readonly Bell[]): string {
  return open.length > 1 ? "Blue bells, blue pen! Yellow bells, yellow pen!" : "Walk behind the lambs!";
}

/** What is said about something that just happened in an action game, or null for things that pass quietly. */
export function activityWords(activity: ActivityEvent, game: ActivityGame): ActionWords | null {
  switch (activity.game) {
    case "racing": {
      const event = activity.event;
      switch (event.type) {
        case "ready":
          return { line: "Ready…", tone: "go" };
        case "steady":
          return { line: "Steady…", tone: "go" };
        case "go":
          return { line: "Go!", tone: "go" };
        case "call":
          return { line: raceCallLine(event.side), tone: "call" };
        case "remind":
        case "wait":
          return { line: `Steer ${event.side}!`, tone: "call" };
        case "whoosh":
          return { line: "Whoosh!", tone: "good" };
        case "missed": {
          // "Next one!" only while there is a fork still to come: past the last, the finish line is next.
          const last = game.id === "racing" && event.fork === game.state.calls.length - 1;
          return { line: last ? `Yuki said ${event.called}!` : `Yuki said ${event.called}! Next one!`, tone: "oops" };
        }
        case "overtake": {
          const marmot = MARMOTS.find((m) => m.id === event.marmot);
          return { line: `You passed ${marmot?.name ?? "a marmot"}!`, tone: "good" };
        }
        case "again":
          return { line: event.left === 1 ? "One more run!" : `${capitalised(numberWord(event.left))} more runs!`, tone: "go" };
        case "finish":
          return { line: event.placing === 1 ? "First over the line!" : "Over the line! Hooray!", tone: "cheer" };
        case "done":
          return null;
      }
      break;
    }
    case "flying": {
      const event = activity.event;
      switch (event.type) {
        case "takeoff":
          return { line: "Up we go!", tone: "go" };
        case "call":
          return { line: flightCallLine(FLIGHT_COURSE.sites[event.site].kind, event.want), tone: "call" };
        case "remind":
        case "hover":
          return { line: wantGoesUp(event.want) ? "Up, up, up!" : "Down, down, down!", tone: "call" };
        case "through":
          return { line: "Wheee!", tone: "good" };
        case "missed":
          return { line: "We'll come round to it again!", tone: "oops" };
        case "star":
          return { line: "A star!", tone: "good" };
        case "lap":
          return { line: "Round we go again!", tone: "go" };
        case "home":
          return { line: "Home to the nest!", tone: "go" };
        case "landed":
          return null;
      }
      break;
    }
    case "climbing": {
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return { line: game.id === "climbing" ? climbAskLine(game.state) : `Find ${event.letter}!`, tone: "call" };
        case "reach":
          return { line: `${event.letter}! Up you go!`, tone: "good" };
        case "nope":
          return { line: `That's ${event.letter}. Find ${event.want}!`, tone: "oops" };
        case "glow":
          return { line: "Look for the glowing letter!", tone: "help" };
        case "top":
          return { line: "Ding! You made it!", tone: "cheer" };
        case "down":
          return { line: "Wheee!", tone: "go" };
        case "done":
          return null;
      }
      break;
    }
    case "herding": {
      const event = activity.event;
      switch (event.type) {
        case "go":
          return { line: "Round them up!", say: `Round them up! ${herdAskLine(game.id === "herding" ? game.state.open : [])}`, tone: "go" };
        case "trot":
          return null;
        case "in": {
          const bothPens = game.id === "herding" && game.state.open.length > 1;
          const said = capitalised(numberWord(bothPens ? event.count : event.home));
          return { line: bothPens ? `${said} ${bellWord(event.bell)}!` : `${said}!`, tone: "count" };
        }
        case "wrong":
          return { line: `${capitalised(bellWord(event.bell))} lambs go in the ${bellWord(event.bell)} pen!`, tone: "oops" };
        case "all":
          return { line: `All ${numberWord(event.home)} home!`, tone: "cheer" };
        case "done":
          return null;
      }
      break;
    }
    case "laps": {
      if (game.id !== "laps") return null;
      const event = activity.event;
      switch (event.type) {
        case "gather":
          // Said for as long as it takes them, so it does not fade.
          return { line: "Here come all our friends!", tone: "count" };
        case "ready":
          return { line: READY_WORDS[0], tone: "go" };
        case "steady":
          return { line: READY_WORDS[1], tone: "go" };
        case "go":
          return { line: READY_WORDS[2], tone: "go" };
        case "lap":
          return { line: event.last ? "Last lap!" : `Lap ${numberWord(event.lap)} of ${numberWord(game.state.laps)}!`, tone: "count" };
        case "missed":
          // The stripe to go back for is lit up on the road.
          return { line: "Back to the glowing stripe!", tone: "oops" };
        case "wrongWay":
          return { line: "Turn round and follow the arrows!", tone: "oops" };
        case "help":
          return { line: CUP_HELP[event.how], tone: "help" };
        case "place": {
          // Only a place gained is told of: into the first three, the place; further down the field, the friend got past, when one is named.
          const named = PLACE_WORDS[event.place - 1];
          if (event.place >= event.was) return null;
          if (named) return { line: event.place === 1 ? "You're in the lead!" : `Up to ${named} place!`, tone: "good" };
          return event.passed ? { line: `You passed ${racerName(event.passed)}!`, tone: "good" } : null;
        }
        case "finish": {
          // Every place is told of, and cheered alike: a place on the podium by its name, any other as it is on the plate.
          const named = PLACE_WORDS[event.placing - 1];
          if (event.placing === 1) return { line: "First over the line!", tone: "cheer" };
          return { line: `${named ? `${capitalised(named)} place` : placeWord(event.placing)}! What a race!`, tone: "cheer" };
        }
        case "mark":
        case "nudge":
        case "kart":
        case "home":
        case "done":
          return null;
      }
      break;
    }
    case "gates": {
      if (game.id !== "gates") return null;
      const event = activity.event;
      const { state } = game;
      switch (event.type) {
        case "ask":
          return { ...sumQuestion(event.sum), tone: "call" };
        case "right":
          return { line: `Yes, ${event.answer}!`, tone: "good" };
        case "slip": {
          // Once the right gate is lit it is pointed to; until then, which way to look for it.
          const lit = gateLook(state, 0, state.shown[0].indexOf(state.sum.answer)) === "glow";
          return { line: `That was ${event.chosen}. ${lit ? "Find the glowing gate!" : sizeHint(event.chosen, state.sum.answer)}`, tone: "oops" };
        }
        case "missed":
          return { line: "Steer through a gate next time!", tone: "oops" };
        case "finish":
          return { line: "Every sum done! Hooray!", tone: "cheer" };
        // A gate that the second slip lit up is told of in the slip's own words.
        case "glow":
          return state.slips < GATES.glowAfter ? { line: "Look for the glowing gate!", tone: "help" } : null;
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "jumps": {
      if (game.id !== "jumps") return null;
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return { line: jumpAskLine(event.label, event.by), tone: "call" };
        case "go":
          return { line: "Here we go!", tone: "go" };
        case "right":
          return { line: `A perfect landing on ${event.label}!`, tone: "good" };
        case "miss": {
          // The help that comes with each miss is told of with it: the right line lit up, and then the kart put on it.
          const run = `A ${event.short ? "longer" : "shorter"} run-up for ${padLabel(game.state.round, event.target)}!`;
          const next = event.misses >= JUMP.leadAfter ? "Roxy will line you up!" : event.misses >= JUMP.glowAfter ? "Try the glowing line!" : run;
          return { line: `That's ${event.label}. ${next}`, tone: "oops" };
        }
        case "back":
          return event.led ? { line: "This is the line! Off you go!", tone: "help" } : null;
        // A line that a miss lit up is told of in the miss's own words.
        case "glow":
          return game.state.misses < JUMP.glowAfter ? { line: "Try the glowing line!", tone: "help" } : null;
        case "finish":
          return { line: "What jumping! Hooray!", tone: "cheer" };
        case "line":
        case "takeoff":
        case "land":
        case "show":
        case "done":
          return null;
      }
      break;
    }
    case "parcels": {
      if (game.id !== "parcels") return null;
      const event = activity.event;
      const { state } = game;
      switch (event.type) {
        case "ask":
          return { line: parcelAskLine(event.clue, event.first), tone: "call" };
        case "delivered":
          return { line: `Delivered to the ${event.house} house!`, tone: "good" };
        case "other": {
          // The point of the compass the kart has pulled up at, and whatever help there is by now to find the right one.
          const led = postGuide(state, CANYON_POST) !== null;
          const lit = houseLook(state, state.clue.house) === "glow";
          return { line: `This is ${event.house}. ${led ? "Follow the arrow!" : lit ? "Find the glow!" : "Keep looking!"}`, tone: "oops" };
        }
        // Help that a stop brought is told of in the stop's own words; help that only a long drive brought has words of its own.
        case "glow":
          return state.stops < PARCELS.glowAfter ? { line: "Look for the glowing house!", tone: "help" } : null;
        case "lead":
          return state.stops < PARCELS.leadAfter ? { line: "An arrow shows the way now!", tone: "help" } : null;
        case "finish":
          return { line: "Every parcel delivered! Hooray!", tone: "cheer" };
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "parking": {
      if (game.id !== "parking") return null;
      const event = activity.event;
      const { state } = game;
      switch (event.type) {
        case "ask":
          return { ...sumQuestion(event.sum, " Park in that bay!"), tone: "call" };
        case "parked":
          return { line: `Yes, ${event.answer}! ${event.neat ? "Neatly parked!" : "That's the bay!"}`, tone: "good" };
        case "slip": {
          const lit = bayLook(state, state.shown.indexOf(state.sum.answer)) === "glow";
          return { line: `That bay is ${event.chosen}. ${lit ? "Find the glowing bay!" : sizeHint(event.chosen, state.sum.answer)}`, tone: "oops" };
        }
        // As with the parcels: a bay that a stop lit up is told of in the stop's own words.
        case "glow":
          return state.slips < PARKING.glowAfter ? { line: "Look for the glowing bay!", tone: "help" } : null;
        case "finish":
          return { line: "Parked every time! Hooray!", tone: "cheer" };
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "skittles": {
      if (game.id !== "skittles") return null;
      const event = activity.event;
      const { state } = game;
      const whole = state.pins.length;
      switch (event.type) {
        case "set": {
          if (event.eased) return { line: "Here they are, right in the middle!", tone: "help" };
          const count = capitalised(numberWord(event.pins.length));
          return { line: event.frame === 1 ? `${count} skittles! Knock them down!` : `${count} new skittles! Off you go!`, tone: "go" };
        }
        case "back":
          // Back for a first go there is a set newly stood up, or a go that touched nothing, and each has words of its own.
          return event.go === 2 ? { line: "Now for the ones still standing!", tone: "go" } : null;
        case "miss":
          return { line: "All still standing! Try once more!", tone: "oops" };
        case "ask":
          return { line: skittleAskLine(whole - event.sum.answer, event.about), tone: "call" };
        case "right":
          // The whole bond, said: the number that was given, the answer, and what they make.
          return { line: `${capitalised(numberWord(whole - event.answer))} and ${numberWord(event.answer)} make ${numberWord(whole)}!`, tone: "good" };
        case "slip": {
          if (!state.sum) return null;
          const lit = choiceLook(state, state.sum.answer) === "glow";
          return { line: lit ? "Look for the glowing number!" : sizeHint(event.chosen, state.sum.answer), tone: "oops" };
        }
        case "glow":
          if (skittlesGlow(state)) return { line: "Hold Go to drive!", tone: "help" };
          return state.slips < SKITTLES.glowAfter ? { line: "Look for the glowing number!", tone: "help" } : null;
        case "spare":
          if (event.left === 0) return { line: "Every skittle down! Hooray!", tone: "good" };
          if (event.fell === 0) return { line: "Good try! On we go!", tone: "good" };
          return { line: `${capitalised(numberWord(event.fell))} more down!`, tone: "good" };
        case "finish":
          return { line: "What bowling! Hooray!", tone: "cheer" };
        // The question that follows a count tells of it.
        case "count":
        case "fall":
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "digging": {
      if (game.id !== "digging") return null;
      const event = activity.event;
      const { state } = game;
      // The light leads to the truck while the bucket is full, and otherwise to the sand pile. Digby names the arrow on his card
      // and not the light: the arrow is always in sight, and the light only with the digger turned towards it.
      const lit = digGlow(state);
      const arrowTo = `Follow the arrow to the ${lit === "truck" ? "truck" : "sand pile"}!`;
      switch (event.type) {
        case "ask":
          return { line: digAskLine(event.boxes, event.already), tone: "call" };
        case "tip":
          return { line: `${capitalised(numberWord(event.load))}!`, tone: "count" };
        case "full":
          return { line: "Full! Off it goes!", tone: "good" };
        case "nudge":
          if (event.why === "bucketFull") return { line: `The bucket is full. ${lit ? "Follow the arrow!" : "Drive to the truck!"}`, tone: "oops" };
          if (event.why === "bucketEmpty") return { line: `The bucket is empty. ${lit ? "Follow the arrow!" : "Fill it at the sand pile!"}`, tone: "oops" };
          if (lit) return { line: arrowTo, tone: "oops" };
          return { line: state.bucket === "full" ? "Drive to the truck to tip it in!" : "Drive to the sand pile to scoop!", tone: "oops" };
        // A light that the second nudge brought is told of in the nudge's own words.
        case "glow":
          return state.nudges < DIGGING.nudges ? { line: arrowTo, tone: "help" } : null;
        case "finish":
          return { line: "Every truck filled! Hooray!", tone: "cheer" };
        case "scoop":
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "stacking": {
      if (game.id !== "stacking") return null;
      const event = activity.event;
      const { state } = game;
      switch (event.type) {
        case "ask": {
          const plan = STACKING.rounds[state.round - 1];
          if ("house" in plan && plan.house) return { line: "Build the little house in the picture!", tone: "call" };
          const towers = state.plan.length;
          return { line: towers === 1 ? "Build the tower in the picture!" : `Build the ${numberWord(towers)} towers in the picture!`, tone: "call" };
        }
        case "placed":
          // A tower finished is cheered whole; on the way up, how high it has grown.
          if (state.pad[event.place].length === state.plan[event.place].length) return { line: "That tower is just like the picture!", tone: "good" };
          if (event.height === 0) return { line: "Just like the picture!", tone: "good" };
          return { line: `${capitalised(numberWord(event.height + 1))} high! Just like the picture!`, tone: "good" };
        case "slip":
          return { line: `The picture has the ${event.wanted.colour} ${event.wanted.shape} there. ${state.lit ? "Look for the glow!" : "Let's find it!"}`, tone: "oops" };
        case "nudge":
          if (event.why === "finished") return { line: "That tower is built! Try the next one!", tone: "oops" };
          if (event.why === "taken") return { line: "That spot has a block. Find an empty one!", tone: "oops" };
          // Nothing held: over an empty spot in the yard, or over the pad.
          return { line: state.hook.stop < state.yard.length ? "That spot is empty. Swing to a block!" : "Pick up a block in the yard first!", tone: "oops" };
        // A block that the second slip lit up is told of in the slip's own words.
        case "glow":
          return state.slips < STACKING.glowAfter ? { line: "Look for the glowing block!", tone: "help" } : null;
        case "finish":
          return { line: "You built it all! Hooray!", tone: "cheer" };
        case "swing":
        case "lift":
        case "back":
        case "done":
          return null;
      }
      break;
    }
    case "bridging": {
      if (game.id !== "bridging") return null;
      const event = activity.event;
      const { state } = game;
      switch (event.type) {
        case "ask":
          return { line: event.first ? "Drive up the new road to the first ditch!" : "On to the next ditch!", tone: "call" };
        case "measure":
          if (event.gap === event.width) return { line: `This ditch is ${event.width} steps wide!`, tone: "count" };
          return { line: `That leaves ${event.gap} more step${event.gap === 1 ? "" : "s"}!`, tone: "count" };
        case "choose": {
          // Before a ditch's last plank any shorter one goes down; the last must fill the gap just so.
          const { planks, numbers } = BRIDGING.rounds[state.round - 1];
          if (state.ditches[event.ditch].laid.length < planks - 1) return { line: "Lay any plank to start the bridge!", tone: "call" };
          return { line: plankAskLine(event.gap, numbers), tone: "call" };
        }
        case "laid":
          return { line: event.gap > 0 ? "Down it goes!" : "It fits! Drive across!", tone: "good" };
        case "slip": {
          const next = state.lit ? "Find the glowing plank!" : event.short ? "Try a longer one!" : "Try a shorter one!";
          return { line: `That plank is a bit ${event.short ? "short" : "long"}. ${next}`, tone: "oops" };
        }
        case "across":
          return { line: "Over the bridge we go!", tone: "good" };
        // A plank that the second slip lit up is told of in the slip's own words.
        case "glow":
          return state.slips < BRIDGING.glowAfter ? { line: "Look for the glowing plank!", tone: "help" } : null;
        case "way":
          return { line: `Follow the arrow ${event.over ? "over the bridge" : "to the ditch"}!`, tone: "help" };
        case "finish":
          return { line: "Every ditch bridged! Hooray!", tone: "cheer" };
        case "kart":
        case "done":
          return null;
      }
      break;
    }
    case "weighing": {
      if (game.id !== "weighing") return null;
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return { line: weighAskLine(event.show, event.count), tone: "call" };
        case "tip": {
          // The bricks in the truck, counted, and which way the beam went with them: the truck is the child's side.
          const count = capitalised(numberWord(event.bricks));
          if (event.side === "level") return { line: `${count}!`, tone: "count" };
          if (event.side === "right") return { line: `${count}! Your side is heavier, so it went down. Take one off!`, tone: "count" };
          if (event.bricks === 0) return { line: `${count}! The truck is empty. Add a brick!`, tone: "count" };
          return { line: `${count}! Your side is lighter, so it went up. Add a brick!`, tone: "count" };
        }
        case "balanced":
          return { line: levelLine(game.state.show, event.weight), tone: "good" };
        case "nudge":
          return { line: event.why === "empty" ? "The truck is empty. Add a brick!" : "The truck is full. Take one off!", tone: "oops" };
        case "glow":
          return { line: event.press === "up" ? "Press the glowing button to add a brick!" : "Press the glowing button to take one off!", tone: "help" };
        case "finish":
          return { line: "Every load balanced! Hooray!", tone: "cheer" };
        // The beam's tip, which comes with each, tells of them.
        case "add":
        case "take":
        case "done":
          return null;
      }
      break;
    }
    case "rolling": {
      if (game.id !== "rolling") return null;
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return { line: event.first ? "Roll the barrel into the yellow cart!" : "The cart moved! Roll the barrel in again!", tone: "call" };
        case "roll":
          return { line: "Off it rolls!", tone: "go" };
        case "stop": {
          // A barrel in the cart is cheered by the words for the hit.
          if (event.hit) return null;
          const notches = `${numberWord(event.by)} notch${event.by === 1 ? "" : "es"}`;
          return { line: event.short ? `It stopped short. Try ${notches} higher!` : `It rolled too far. Try ${notches} lower!`, tone: "oops" };
        }
        case "hit":
          return { line: "Right in the cart!", tone: "good" };
        case "nudge":
          return { line: event.why === "top" ? "That's as high as the ramp goes!" : "That's as low as the ramp goes!", tone: "oops" };
        case "glow":
          if (event.press === "go") return { line: "The ramp is just right. Let it go!", tone: "help" };
          return { line: `Set the ramp ${event.press === "up" ? "higher" : "lower"}! Try the glowing button!`, tone: "help" };
        case "finish":
          return { line: "Right in the cart every time! Hooray!", tone: "cheer" };
        case "set":
        case "done":
          return null;
      }
      break;
    }
    case "piping": {
      if (game.id !== "piping") return null;
      const event = activity.event;
      switch (event.type) {
        case "ask":
          return { line: event.first ? "Turn the pipes, and bring the water to the fountain!" : "A new yard! Bring the water to the fountain!", tone: "call" };
        case "joined":
          return { line: "Joined! Here comes the water!", tone: "good" };
        case "glow":
          return { line: "Turn the glowing pipe!", tone: "help" };
        case "finish":
          return { line: "All joined up! Hooray!", tone: "cheer" };
        // The water itself shows how far the pipes are joined.
        case "move":
        case "turn":
        case "done":
          return null;
      }
      break;
    }
    case "steaming":
    case "coupling":
    case "stopping":
    case "shunting":
    case "chiming":
    case "routing":
      return railwayWords(activity, game);
    // The harbour's friends have their words in a file of their own.
    case "sailing":
    case "charting":
    case "paying":
    case "sharing":
    case "mooring":
    case "tallying":
      return harbourWords(activity, game);
    case "skimming":
    case "planting":
    case "doubling":
    case "mirroring":
    case "slicing":
    case "drumming":
      return gardenWords(activity, game);
    case "hovering":
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting":
      return cityWords(activity, game);
    case "galloping":
    case "reading":
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving":
      return castleWords(activity, game);
    case "marbling":
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return fairWords(activity, game);
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing":
      return airfieldWords(activity, game);
  }
  return null;
}

/**
 * Whether what was said when something happened is still so, as the game
 * stands now. `then` is how it stood when that was said. A line stays on the
 * screen until something new is said, and that can be a good while: what a
 * child was told to do goes as soon as it is done, and everything else stays.
 */
export function stillTrue(activity: ActivityEvent, game: ActivityGame | null, line: string, then: ActivityGame | null): boolean {
  // "Hold Brake, and sail out backwards!" is done with as soon as the boat is clear.
  if (activity.game === "sailing" && activity.event.type === "hint" && activity.event.hint === "back" && game?.id === "sailing") return game.state.hint === "back";
  return castleStands(activity, game, line) && (!game || (cityStands(activity, game, line, then) && airfieldStands(activity, game, line, then)));
}
